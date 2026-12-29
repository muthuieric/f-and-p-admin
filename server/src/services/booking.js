import { badRequest, conflict } from '../lib/errors.js';

/** Bookings by customers: one at a time, in bulk, or from a shop's own website. */
export function createBookingService({ prisma, config, shipments, pricing }) {
  async function owed(customerId, db = prisma) {
    const { _sum } = await db.shipment.aggregate({ where: { customerId, paymentMethod: 'Account', paymentStatus: { not: 'Paid' }, status: { not: 'Failed' } }, _sum: { amountDue: true } });
    return Number(_sum.amountDue ?? 0);
  }

  return {
    options: (me) => ({ account: me.accountEnabled, goods: config.COLLECT_GOODS }),
    owed,

    async book(ctx, me, { quotedAmount, pickupSlot, deliverSlot, ...body }) {
      if (body.goodsAmount && !config.COLLECT_GOODS) throw conflict('GOODS_OFF', 'Collecting money for your goods is not available yet.');
      if (body.paymentMethod === 'Deduct' && !body.goodsAmount) throw badRequest('GOODS_REQUIRED', 'Enter how much the rider should collect, so our price can be taken from it.');
      if (pickupSlot && deliverSlot && deliverSlot.to <= pickupSlot.from) throw badRequest('SLOTS_REVERSED', 'The delivery must be after the pickup.');
      const quote = await pricing.customerQuote(body);
      pricing.assertQuoted(quote, quotedAmount);
      const price = quote.amount;
      if (body.paymentMethod === 'Deduct' && price != null && price >= body.goodsAmount) throw badRequest('GOODS_TOO_LOW', `Our price is KES ${price}, which is more than the rider would collect.`);
      if (body.paymentMethod === 'Account') {
        if (!me.accountEnabled) throw conflict('NO_ACCOUNT', 'You do not have a monthly account. Choose another way to pay.');
      }
      const underLimit = body.paymentMethod === 'Account' && (async (tx) => {
        // Locks this customer, so bookings made at the same moment are checked one by one
        const [{ accountLimit }] = await tx.$queryRaw`SELECT "accountLimit" FROM "Customer" WHERE "id" = ${me.id} FOR UPDATE`;
        if (accountLimit != null && (await owed(me.id, tx)) + (price ?? 0) > accountLimit) throw conflict('ACCOUNT_LIMIT', 'This would go over the limit of your monthly account. Pay an invoice first, or choose another way to pay.');
      });
      return shipments.create(ctx, {
        ...body,
        amountDue: price,
        pinIssue: quote.pin.issue,
        pinIssueKm: quote.pin.km,
        customerId: me.id,
        sender: body.sender || me.shopName,
        senderName: body.senderName || me.shopName,
        senderEmail: body.senderEmail || me.email,
        pickupFrom: pickupSlot?.from, pickupTo: pickupSlot?.to,
        deliverFrom: deliverSlot?.from, deliverTo: deliverSlot?.to,
      }, underLimit || undefined);
    },
  };
}
