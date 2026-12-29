import { Router } from 'express';
import { z } from 'zod';
import { conflict, notFound } from '../lib/errors.js';
import { pageQuery, paginate } from '../lib/pagination.js';
import * as schemas from '../schemas.js';
import { audit } from '../services/audit.js';

const text = (max) => z.string().trim().min(1, 'This field is required').max(max);
const optionalText = (max) => z.string().trim().max(max).nullish().transform((v) => v || null);
const point = { lat: z.number().min(-90).max(90).nullish(), lng: z.number().min(-180).max(180).nullish() };
const SHOP = { customer: { select: { id: true, shopName: true, phone: true } } };
const INVOICE_LINES = { trackingNumber: true, reference: true, receiverName: true, destination: true, amountDue: true, deliveredAt: true };

const CLAIM_DAYS = 30;
const newClaim = z.object({ shipmentId: text(40), type: z.enum(['Lost', 'Damaged', 'Other']), amount: z.number().int().positive().max(10_000_000), description: text(2000) });

/** Everything a shop does besides booking. Mounted under /api/portal. */
export function shopRouter({ prisma, requireRole, idempotent, customers, booking, apiKeys }) {
  const router = Router();
  const customer = requireRole('customer', 'admin');
  const signedIn = [customer, async (req, _res, next) => { req.customer = await customers.ensure(req.actor.userId); next(); }];
  const mine = (req) => ({ customerId: req.customer.id });

  router.get('/account', signedIn, async (req, res) => {
    const { shopName, phone, email, accountEnabled, accountLimit } = req.customer;
    res.json({ shopName, phone, email, accountEnabled, accountLimit, owed: accountEnabled ? await booking.owed(req.customer.id) : 0, options: booking.options(req.customer) });
  });
  router.put('/account', signedIn, async (req, res) => {
    const data = z.object({ shopName: text(120), phone: optionalText(30) }).parse(req.body);
    await prisma.customer.update({ where: { id: req.customer.id }, data });
    // Money is sent to this number, so a change has to be traceable
    await audit(prisma, req, 'customer.updated', 'customer', req.customer.id, { fields: Object.keys(data).filter((k) => data[k] !== req.customer[k]) });
    res.json({ success: true });
  });

  router.get('/addresses', signedIn, async (req, res) => {
    res.json(await prisma.savedAddress.findMany({ where: mine(req), orderBy: { name: 'asc' }, take: 500 }));
  });
  router.post('/addresses', signedIn, idempotent, async (req, res) => {
    const data = z.object({ name: text(120), phone: optionalText(30), address: text(400), ...point }).parse(req.body);
    if ((await prisma.savedAddress.count({ where: mine(req) })) >= 500) throw conflict('TOO_MANY', 'You can save 500 addresses. Delete some first.');
    res.status(201).json(await prisma.savedAddress.create({ data: { ...data, ...mine(req) } }));
  });
  router.delete('/addresses/:id', signedIn, async (req, res) => {
    await prisma.savedAddress.deleteMany({ where: { id: req.params.id, ...mine(req) } });
    res.status(204).end();
  });

  router.get('/invoices', signedIn, async (req, res) => {
    res.json(await prisma.invoice.findMany({ where: mine(req), orderBy: { createdAt: 'desc' }, take: 36 }));
  });
  router.get('/invoices/:id', signedIn, async (req, res) => {
    const invoice = await prisma.invoice.findFirst({ where: { id: req.params.id, ...mine(req) }, include: { ...SHOP, shipments: { select: INVOICE_LINES, orderBy: { deliveredAt: 'asc' } } } });
    if (!invoice) throw notFound('Invoice');
    res.json(invoice);
  });
  router.get('/payouts', signedIn, async (req, res) => {
    const waiting = await prisma.shipment.aggregate({ where: { ...mine(req), goodsStatus: 'Paid', payoutId: null }, _sum: { goodsAmount: true }, _count: true });
    res.json({
      waiting: { amount: waiting._sum.goodsAmount ?? 0, count: waiting._count },
      payouts: await prisma.payout.findMany({ where: mine(req), orderBy: { createdAt: 'desc' }, take: 50, omit: { createdBy: true }, include: { shipments: { select: { trackingNumber: true, reference: true, goodsAmount: true } } } }),
    });
  });

  router.get('/claims', signedIn, async (req, res) => {
    res.json(await prisma.claim.findMany({ where: mine(req), orderBy: { createdAt: 'desc' }, take: 100, include: { shipment: { select: { trackingNumber: true, receiverName: true } } } }));
  });
  router.post('/claims', signedIn, idempotent, async (req, res) => {
    const body = newClaim.parse(req.body);
    const s = await prisma.shipment.findFirst({ where: { id: body.shipmentId, ...mine(req) }, include: { claim: { select: { id: true } } } });
    if (!s) throw notFound('Shipment');
    if (s.claim) throw conflict('CLAIM_EXISTS', 'There is already a claim for this shipment.');
    if (s.status === 'Pending') throw conflict('NOT_COLLECTED', 'This package has not been collected yet.');
    if (Date.now() - s.updatedAt.getTime() > CLAIM_DAYS * 86_400_000) throw conflict('TOO_LATE', `Claims have to be made within ${CLAIM_DAYS} days.`);
    if (s.declaredValue != null && body.amount > s.declaredValue) throw conflict('ABOVE_VALUE', `You gave the value as KES ${s.declaredValue.toLocaleString('en-KE')} when you booked, so you can claim up to that.`);
    const claim = await prisma.claim.create({ data: { ...body, ...mine(req) } });
    await audit(prisma, req, 'claim.opened', 'claim', claim.id, { type: claim.type, amount: claim.amount });
    res.status(201).json(claim);
  });

  router.get('/api-keys', signedIn, async (req, res) => res.json(await apiKeys.list(req.customer.id)));
  router.post('/api-keys', signedIn, async (req, res) => {
    const { name } = z.object({ name: text(60) }).parse(req.body);
    res.status(201).json(await apiKeys.create(req, req.customer.id, name));
  });
  router.delete('/api-keys/:id', signedIn, async (req, res) => {
    await apiKeys.remove(req, req.customer.id, req.params.id);
    res.status(204).end();
  });
  return router;
}

const like = (q) => ({ contains: q, mode: 'insensitive' });
const list = (status) => pageQuery.extend({ q: schemas.search, ...(status && { status: schemas.anyOr(z.enum(status)) }) });

/** Shops and money, for dispatch. Mounted under /api. */
export function financeRouter({ prisma, requireRole, idempotent, finance }) {
  const router = Router();
  const admin = requireRole('admin');

  router.get('/customers', admin, async (req, res) => {
    const { q, ...page } = list().parse(req.query);
    res.json(await paginate(prisma.customer, {
      page,
      where: q ? { OR: [{ shopName: like(q) }, { email: like(q) }, { phone: like(q) }] } : {},
      select: { id: true, shopName: true, email: true, phone: true, accountEnabled: true, accountLimit: true, createdAt: true, _count: { select: { shipments: true } } },
    }));
  });
  router.put('/customers/:id', admin, async (req, res) => {
    const data = z.object({ accountEnabled: z.boolean(), accountLimit: z.number().int().min(0).max(100_000_000).nullable() }).parse(req.body);
    const { id } = await prisma.customer.update({ where: { id: req.params.id }, data });
    await audit(prisma, req, 'customer.account_changed', 'customer', id, data);
    res.json({ success: true });
  });

  router.get('/payouts/due', admin, async (_req, res) => res.json(await finance.due()));
  router.get('/payouts', admin, async (req, res) => {
    const { q, ...page } = list().parse(req.query);
    res.json(await paginate(prisma.payout, { page, where: q ? { OR: [{ reference: like(q) }, { customer: { shopName: like(q) } }] } : {}, include: SHOP }));
  });
  router.post('/payouts', admin, idempotent, async (req, res) => {
    const body = z.object({ customerId: text(40), shipmentIds: z.array(z.string().max(40)).min(1).max(500), reference: text(60) }).parse(req.body);
    res.status(201).json(await finance.recordPayout(req, body));
  });

  router.get('/invoices', admin, async (req, res) => {
    const { q, status, ...page } = list(['Unpaid', 'Paid']).parse(req.query);
    res.json(await paginate(prisma.invoice, { page, where: { ...(status && { status }), ...(q && { OR: [{ number: like(q) }, { customer: { shopName: like(q) } }] }) }, include: SHOP }));
  });
  router.post('/invoices', admin, async (req, res) => {
    const { month } = z.object({ month: z.string().regex(/^20\d\d-(0[1-9]|1[0-2])$/, 'Choose a month') }).parse(req.body);
    res.json(await finance.runInvoices(req, month));
  });
  router.get('/invoices/:id', admin, async (req, res) => {
    const invoice = await prisma.invoice.findUnique({ where: { id: req.params.id }, include: { ...SHOP, shipments: { select: INVOICE_LINES, orderBy: { deliveredAt: 'asc' } } } });
    if (!invoice) throw notFound('Invoice');
    res.json(invoice);
  });
  router.put('/invoices/:id/paid', admin, async (req, res) => {
    const { reference } = z.object({ reference: text(60) }).parse(req.body);
    res.json(await finance.markInvoicePaid(req, req.params.id, reference));
  });

  router.get('/claims', admin, async (req, res) => {
    const { q, status, ...page } = list(['Open', 'Approved', 'Rejected']).parse(req.query);
    res.json(await paginate(prisma.claim, {
      page,
      where: { ...(status && { status }), ...(q && { OR: [{ shipment: { trackingNumber: like(q) } }, { customer: { shopName: like(q) } }] }) },
      include: { ...SHOP, shipment: { select: { trackingNumber: true, declaredValue: true, status: true, packageType: true } } },
    }));
  });
  router.put('/claims/:id', admin, async (req, res) => {
    const body = z.object({ status: z.enum(['Approved', 'Rejected']), approvedAmount: z.number().int().positive().max(10_000_000).nullish(), reply: text(1000) })
      .refine((v) => v.status === 'Rejected' || v.approvedAmount, { path: ['approvedAmount'], message: 'Enter the amount you will pay' }).parse(req.body);
    const { count } = await prisma.claim.updateMany({
      where: { id: req.params.id, status: 'Open' },
      data: { ...body, approvedAmount: body.status === 'Approved' ? body.approvedAmount : null, resolvedAt: new Date() },
    });
    if (!count) throw conflict('CLAIM_CLOSED', 'This claim was already answered.');
    await audit(prisma, req, `claim.${body.status.toLowerCase()}`, 'claim', req.params.id, { approvedAmount: body.approvedAmount ?? null });
    res.json({ success: true });
  });
  return router;
}

const API_FIELDS = {
  trackingNumber: true, reference: true, status: true, receiverName: true, receiverPhone: true, destination: true, packageType: true, weight: true,
  paymentMethod: true, paymentStatus: true, amountDue: true, goodsAmount: true, goodsStatus: true, failureReason: true, deliverFrom: true, deliverTo: true, pinIssue: true, pinIssueKm: true,
  deliveredAt: true, createdAt: true, updatedAt: true,
};

/** For shops' own websites, signed in with a key. Mounted under /api/v1. */
export function publicApiRouter({ prisma, config, limiters, idempotent, apiKeys, booking, pricing }) {
  const router = Router();
  router.use(limiters.apiKey, apiKeys.authenticate, limiters.api);
  const present = (s) => ({ ...s, trackingUrl: config.WEB_URL ? `${config.WEB_URL}/track?number=${s.trackingNumber}` : null });

  router.post('/quote', limiters.maps, async (req, res) => {
    res.json(await pricing.customerQuote(schemas.quoteRequest.parse(req.body)));
  });
  router.post('/shipments', limiters.maps, idempotent, async (req, res) => {
    const { mpesaNumber: _unused, ...body } = schemas.customerCreateShipment.parse(req.body);
    const { trackingNumber } = await booking.book(req, req.customer, body);
    res.status(201).json(present(await prisma.shipment.findUnique({ where: { trackingNumber }, select: API_FIELDS })));
  });
  router.get('/shipments', async (req, res) => {
    const { reference, ...page } = pageQuery.extend({ reference: z.string().max(60).optional() }).parse(req.query);
    const result = await paginate(prisma.shipment, { page, where: { customerId: req.customer.id, ...(reference && { reference }) }, select: { id: true, ...API_FIELDS } });
    res.json({ ...result, data: result.data.map(({ id: _id, ...s }) => present(s)) });
  });
  router.get('/shipments/:trackingNumber', async (req, res) => {
    const s = await prisma.shipment.findFirst({ where: { trackingNumber: req.params.trackingNumber.toUpperCase(), customerId: req.customer.id }, select: API_FIELDS });
    if (!s) throw notFound('Shipment');
    res.json(present(s));
  });
  return router;
}
