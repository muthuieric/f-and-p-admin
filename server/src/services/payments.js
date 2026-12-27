import { badRequest, conflict } from '../lib/errors.js';
import { logger } from '../lib/logger.js';
import { normalizeKenyanPhone } from '../lib/phone.js';
import { audit } from './audit.js';
import { parseMpesaDate } from './mpesaService.js';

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
  async function applyCallback(ctx, callback) {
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
    const amountPaid = paid ? Number(item('Amount')) : null;
    const receipt = paid ? String(item('MpesaReceiptNumber') ?? '') : null;
    const matches = paid && amountPaid >= Number(payment.amount) && Boolean(receipt);
    const status = !paid ? 'Failed' : matches ? 'Paid' : 'Mismatch';
    const completedAt = paid ? parseMpesaDate(item('TransactionDate')) : new Date();

    const applied = await prisma.$transaction(async (tx) => {
      // The status filter is what makes replays harmless. A success may still
      // replace an earlier failure, so a payment is never lost.
      const claim = await tx.payment.updateMany({
        where: { id: payment.id, status: { in: paid ? ['Pending', 'Failed'] : ['Pending'] } },
        data: { status, resultCode, resultDesc, mpesaReceipt: receipt, amountPaid: Number.isFinite(amountPaid) ? amountPaid : null, completedAt },
      });
      if (!claim.count) return false;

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
      await audit(tx, ctx, `payment.${status.toLowerCase()}`, 'shipment', payment.shipmentId ?? payment.id, { resultCode });
      return true;
    });
    if (!applied) return 'duplicate';

    cache.invalidate('dashboard:');
    realtime.paymentUpdated(payment, matches
      ? { checkoutRequestId, status: 'success', receipt, amount: amountPaid }
      : { checkoutRequestId, status: 'failed', reason: paid ? 'The amount received does not match the amount due.' : resultDesc });
    return status;
  }

  return { requestPayment, applyCallback };
}
