import { badRequest, conflict } from '../lib/errors.js';
import { logger } from '../lib/logger.js';
import { normalizeKenyanPhone } from '../lib/phone.js';
import { audit } from './audit.js';
import { parseMpesaDate } from './mpesaService.js';

const FIRST_CHECK_MS = 90_000; // the callback normally arrives well before this
const MAX_CHECKS = 10; // spread over about 17 hours
/** Waits 1, 2, 4... minutes between checks of the same payment. */
export const checkDue = (p, now = Date.now()) => now - (p.checkedAt ?? p.createdAt).getTime() >= (p.checks ? 2 ** (p.checks - 1) * 60_000 : FIRST_CHECK_MS);

const PROMPT_WINDOW_MS = 60_000; // an STK prompt expires on the phone after about a minute

export function createPaymentService({ prisma, config, mpesa, realtime, cache }) {
  function amountFor(shipment) {
    const amount = Number(shipment.amountDue ?? config.DEFAULT_SHIPMENT_AMOUNT ?? (config.MPESA_ENV === 'sandbox' ? 1 : 0));
    if (!amount) throw conflict('PRICE_NOT_SET', 'The price for this shipment has not been set yet. Dispatch will confirm it shortly.');
    return Math.ceil(amount);
  }

  /** Sends an M-Pesa prompt. The amount always comes from the server, never the client. */
  async function requestPayment(ctx, shipment, phoneInput) {
    if (shipment.paymentStatus === 'Paid') throw conflict('ALREADY_PAID', 'This shipment is already paid.');
    const phoneNumber = normalizeKenyanPhone(phoneInput);
    if (!phoneNumber) throw badRequest('INVALID_PHONE', 'Enter a valid Safaricom number, for example 0712345678.');
    const amount = amountFor(shipment);

    // Atomic claim: of several simultaneous requests, only one sends a prompt
    const cutoff = new Date(Date.now() - PROMPT_WINDOW_MS);
    const claim = await prisma.shipment.updateMany({
      where: { id: shipment.id, paymentStatus: { not: 'Paid' }, OR: [{ paymentPromptAt: null }, { paymentPromptAt: { lt: cutoff } }] },
      data: { paymentPromptAt: new Date() },
    });
    if (!claim.count) {
      const pending = await prisma.payment.findFirst({
        where: { shipmentId: shipment.id, status: 'Pending', phoneNumber, createdAt: { gte: cutoff } },
        orderBy: { createdAt: 'desc' },
      });
      if (pending) return { checkoutRequestId: pending.checkoutRequestId, amount: Number(pending.amount), reused: true };
      throw conflict('PAYMENT_IN_PROGRESS', 'A payment prompt was just sent. Wait a minute before trying again.');
    }

    let stk;
    try {
      stk = await mpesa.stkPush({ phoneNumber, amount, reference: shipment.trackingNumber });
    } catch (error) {
      await prisma.shipment.update({ where: { id: shipment.id }, data: { paymentPromptAt: null, paymentStatus: 'Failed' } });
      throw error;
    }

    await prisma.$transaction([
      prisma.payment.create({
        data: {
          shipmentId: shipment.id,
          trackingNumber: shipment.trackingNumber,
          checkoutRequestId: stk.CheckoutRequestID,
          amount,
          phoneNumber,
          initiatedBy: ctx.actor?.userId,
        },
      }),
      prisma.shipment.update({
        where: { id: shipment.id },
        data: { checkoutRequestId: stk.CheckoutRequestID, paymentStatus: 'Pending', mpesaPhoneNumber: phoneNumber },
      }),
      audit(prisma, ctx, 'payment.requested', 'shipment', shipment.id, { amount }),
    ]);
    return { checkoutRequestId: stk.CheckoutRequestID, amount, reused: false };
  }

  /** Applies a Daraja callback exactly once, however many times it is delivered. */
  async function applyCallback(ctx, callback, { confirmed = false } = {}) {
    const { CheckoutRequestID: checkoutRequestId, ResultCode: resultCode, ResultDesc: resultDesc } = callback;
    const item = (name) => callback.CallbackMetadata?.Item?.find((i) => i.Name === name)?.Value;

    const payment = await prisma.payment.findUnique({ where: { checkoutRequestId } });
    if (!payment) {
      logger.warn('mpesa callback matches no payment', { correlationId: ctx.correlationId, checkoutRequestId });
      if (resultCode === 0) {
        // Money may have moved, so leave a trace that finance can reconcile
        await audit(prisma, ctx, 'payment.unmatched_callback', 'payment', checkoutRequestId, {
          amount: item('Amount') ?? null,
          receipt: item('MpesaReceiptNumber') ?? null,
        });
      }
      return 'unmatched';
    }

    const paid = resultCode === 0;
    // M-Pesa's answer to a query has no amount or receipt. The customer can't
    // change the amount of a prompt, so a success means it was paid in full.
    const amountPaid = !paid ? null : confirmed ? Number(payment.amount) : Number(item('Amount'));
    const receipt = paid && !confirmed ? String(item('MpesaReceiptNumber') ?? '') : null;
    const matches = paid && (confirmed || (amountPaid >= Number(payment.amount) && Boolean(receipt)));
    const status = !paid ? 'Failed' : matches ? 'Paid' : 'Mismatch';
    const completedAt = paid ? parseMpesaDate(item('TransactionDate')) : new Date();

    const applied = await prisma.$transaction(async (tx) => {
      // The status filter is what makes replays harmless. A success may still
      // replace an earlier failure, so a payment is never lost.
      const claim = await tx.payment.updateMany({
        where: { id: payment.id, status: { in: paid ? ['Pending', 'Failed'] : ['Pending'] } },
        data: { status, resultCode, resultDesc, mpesaReceipt: receipt, amountPaid: Number.isFinite(amountPaid) ? amountPaid : null, completedAt },
      });
      if (!claim.count) {
        // Confirmed by a query earlier; the callback now brings the receipt
        if (matches && receipt) {
          const late = await tx.payment.updateMany({ where: { id: payment.id, status: 'Paid', mpesaReceipt: null }, data: { mpesaReceipt: receipt, completedAt } });
          if (late.count && payment.shipmentId) await tx.shipment.updateMany({ where: { id: payment.shipmentId, mpesaReceipt: null }, data: { mpesaReceipt: receipt, paidAt: completedAt } });
        }
        return false;
      }

      if (payment.shipmentId) {
        if (matches) {
          await tx.shipment.update({
            where: { id: payment.shipmentId },
            data: {
              paymentStatus: 'Paid',
              mpesaReceipt: receipt,
              amountPaid,
              paidAt: completedAt,
              mpesaPhoneNumber: String(item('PhoneNumber') ?? payment.phoneNumber),
              paymentPromptAt: null,
            },
          });
        } else {
          // Only the latest attempt may mark the shipment as failed
          await tx.shipment.updateMany({
            where: { id: payment.shipmentId, checkoutRequestId, paymentStatus: { not: 'Paid' } },
            data: { paymentStatus: 'Failed', paymentPromptAt: null },
          });
        }
      }
      await audit(tx, ctx, `payment.${status.toLowerCase()}`, 'shipment', payment.shipmentId ?? payment.id, { resultCode, ...(confirmed && { source: 'query' }) });
      return true;
    });
    if (!applied) return 'duplicate';

    cache.invalidate('dashboard:');
    realtime.paymentUpdated(payment, matches
      ? { checkoutRequestId, status: 'success', receipt, amount: amountPaid }
      : { checkoutRequestId, status: 'failed', reason: paid ? 'The amount received does not match the amount due.' : resultDesc });
    return status;
  }

  /** Asks M-Pesa about prompts whose callback never came. */
  async function checkUnanswered() {
    const waiting = await prisma.payment.findMany({
      where: { status: 'Pending', checks: { lt: MAX_CHECKS }, createdAt: { gte: new Date(Date.now() - 2 * 86_400_000), lt: new Date(Date.now() - FIRST_CHECK_MS) } },
      orderBy: [{ checks: 'asc' }, { createdAt: 'asc' }],
      take: 200,
    });
    for (const payment of waiting.filter((p) => checkDue(p)).slice(0, 20)) {
      await prisma.payment.update({ where: { id: payment.id }, data: { checks: { increment: 1 }, checkedAt: new Date() } });
      const answer = await mpesa.stkQuery(payment.checkoutRequestId);
      if (!answer) continue;
      const outcome = await applyCallback({ correlationId: null }, { CheckoutRequestID: payment.checkoutRequestId, ResultCode: answer.resultCode, ResultDesc: answer.resultDesc }, { confirmed: true });
      logger.info('unanswered payment settled', { outcome });
    }
  }

  return { requestPayment, applyCallback, checkUnanswered };
}
