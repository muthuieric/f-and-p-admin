import { badRequest, conflict, notFound } from '../lib/errors.js';
import { audit } from './audit.js';

const net = (s) => s.goodsAmount - (s.paymentMethod === 'Deduct' ? Number(s.amountDue) : 0);
const fee = (s) => (s.paymentMethod === 'Deduct' ? Number(s.amountDue) : 0);

/** Delivered, paid for by the receiver, and not yet passed on to the shop. */
const OWED = {
  status: 'Delivered', goodsStatus: 'Paid', payoutId: null, customerId: { not: null },
  OR: [{ paymentMethod: { not: 'Deduct' } }, { amountDue: { not: null } }],
};
const OWED_FIELDS = { id: true, trackingNumber: true, reference: true, goodsAmount: true, amountDue: true, paymentMethod: true, deliveredAt: true };

/** The first moment after a month ends in Nairobi. */
export const monthEnd = (month) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 1) - 3 * 3_600_000);
};

export function createFinanceService({ prisma }) {
  return {
    /** What we hold for each shop. */
    async due() {
      const customers = await prisma.customer.findMany({
        where: { shipments: { some: OWED } },
        select: { id: true, shopName: true, phone: true, shipments: { where: OWED, orderBy: { deliveredAt: 'asc' }, take: 500, select: OWED_FIELDS } },
      });
      return customers
        .map(({ shipments, ...c }) => ({ ...c, amount: shipments.reduce((n, s) => n + net(s), 0), shipments: shipments.map((s) => ({ id: s.id, trackingNumber: s.trackingNumber, reference: s.reference, deliveredAt: s.deliveredAt, amount: net(s) })) }))
        .sort((a, b) => b.amount - a.amount);
    },

    /**
     * Records money already sent to a shop. The exact shipments are named, so a
     * delivery that finishes meanwhile is never marked as paid out by mistake.
     */
    async recordPayout(ctx, { customerId, shipmentIds, reference }) {
      const ids = [...new Set(shipmentIds)];
      return prisma.$transaction(async (tx) => {
        const rows = await tx.shipment.findMany({ where: { ...OWED, customerId, id: { in: ids } }, select: OWED_FIELDS });
        const changed = () => conflict('PAYOUT_CHANGED', 'Some of these shipments were already paid out or changed. Refresh and check before you record it.');
        if (rows.length !== ids.length) throw changed();
        const payout = await tx.payout.create({
          data: { customerId, reference, count: rows.length, amount: rows.reduce((n, s) => n + net(s), 0), fees: rows.reduce((n, s) => n + fee(s), 0), createdBy: ctx.actor.userId },
        });
        const { count } = await tx.shipment.updateMany({ where: { id: { in: ids }, payoutId: null }, data: { payoutId: payout.id } });
        if (count !== ids.length) throw changed();
        await audit(tx, ctx, 'payout.recorded', 'payout', payout.id, { amount: payout.amount, count });
        return payout;
      });
    },

    /** One invoice per shop with a monthly account, for everything delivered by the end of the month. */
    async runInvoices(ctx, month) {
      const end = monthEnd(month);
      if (end > new Date()) throw badRequest('MONTH_NOT_OVER', 'Wait until the month has ended.');
      const open = { paymentMethod: 'Account', status: 'Delivered', invoiceId: null, paymentStatus: { not: 'Paid' }, deliveredAt: { lt: end } };
      const customers = await prisma.customer.findMany({ where: { shipments: { some: { ...open, amountDue: { not: null } } }, invoices: { none: { month } } }, select: { id: true } });
      let created = 0;
      for (const { id: customerId } of customers) {
        await prisma.$transaction(async (tx) => {
          const rows = await tx.shipment.findMany({ where: { ...open, customerId, amountDue: { not: null } }, select: { id: true, amountDue: true } });
          const number = `INV-${month.replace('-', '')}-${String((await tx.invoice.count({ where: { month } })) + 1).padStart(4, '0')}`;
          const invoice = await tx.invoice.create({ data: { number, customerId, month, count: rows.length, total: Math.round(rows.reduce((n, s) => n + Number(s.amountDue), 0)) } });
          const { count } = await tx.shipment.updateMany({ where: { id: { in: rows.map((r) => r.id) }, invoiceId: null }, data: { invoiceId: invoice.id } });
          if (count !== rows.length) throw conflict('INVOICES_RUNNING', 'Invoices are already being made. Refresh in a moment.');
          await audit(tx, ctx, 'invoice.created', 'invoice', invoice.id, { number, total: invoice.total });
        });
        created++;
      }
      // Left out, because nobody has set their price
      const unpriced = await prisma.shipment.count({ where: { ...open, amountDue: null } });
      return { created, unpriced };
    },

    async markInvoicePaid(ctx, id, reference) {
      return prisma.$transaction(async (tx) => {
        const { count } = await tx.invoice.updateMany({ where: { id, status: 'Unpaid' }, data: { status: 'Paid', reference, paidAt: new Date() } });
        const invoice = await tx.invoice.findUnique({ where: { id } });
        if (!invoice) throw notFound('Invoice');
        if (!count) throw conflict('ALREADY_PAID', 'This invoice is already marked as paid.');
        await tx.shipment.updateMany({ where: { invoiceId: id }, data: { paymentStatus: 'Paid', paidAt: invoice.paidAt } });
        await audit(tx, ctx, 'invoice.paid', 'invoice', id, { number: invoice.number });
        return invoice;
      });
    },
  };
}
