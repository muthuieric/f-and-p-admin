import { Prisma } from '@prisma/client';
import { utc } from '../lib/sql.js';

const CSV_LIMIT = 20_000;

/** A half-open period in Nairobi time: from the start of `from` to the end of `to`. */
export function period(from, to) {
  const start = new Date(`${from}T00:00:00+03:00`);
  const end = new Date(new Date(`${to}T00:00:00+03:00`).getTime() + 86_400_000);
  return { start, end };
}

export async function buildReport(prisma, { start, end }, lateHours) {
  // Failed shipments have no time of their own; the last change is the closest there is
  const finished = Prisma.sql`((s."status" = 'Delivered' AND s."deliveredAt" >= ${utc(start)} AND s."deliveredAt" < ${utc(end)})
    OR (s."status" = 'Failed' AND s."updatedAt" >= ${utc(start)} AND s."updatedAt" < ${utc(end)}))`;
  const [riders, reasons, money, unresolved, booked, goods] = await Promise.all([
    prisma.$queryRaw`
      SELECT s."driverId" AS id, d."name" AS name,
        count(*) FILTER (WHERE s."status" = 'Delivered')::int AS delivered,
        count(*) FILTER (WHERE s."status" = 'Failed')::int AS failed,
        count(*) FILTER (WHERE s."status" = 'Delivered' AND s."deliveredAt" > coalesce(s."deliverTo", s."createdAt" + ${lateHours}::int * interval '1 hour'))::int AS late,
        coalesce(sum(s."riderPay"), 0)::int AS pay,
        round(avg(s."rating"), 1)::float AS rating,
        round(avg(extract(epoch FROM s."deliveredAt" - s."acceptedAt") / 60) FILTER (WHERE s."status" = 'Delivered' AND s."acceptedAt" IS NOT NULL))::int AS "averageMinutes"
      FROM "Shipment" s LEFT JOIN "Driver" d ON d."id" = s."driverId"
      WHERE ${finished} GROUP BY 1, 2 ORDER BY delivered DESC, name`,
    prisma.$queryRaw`
      SELECT coalesce(s."failureReason", 'No reason given') AS reason, count(*)::int AS count
      FROM "Shipment" s WHERE s."status" = 'Failed' AND ${finished} GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 20`,
    prisma.payment.aggregate({ where: { status: 'Paid', completedAt: { gte: start, lt: end } }, _sum: { amountPaid: true }, _count: true }),
    prisma.payment.count({ where: { createdAt: { gte: start, lt: end }, OR: [{ status: 'Mismatch' }, { status: 'Paid', mpesaReceipt: null }, { status: 'Pending', createdAt: { lt: new Date(Date.now() - 3_600_000) } }] } }),
    prisma.shipment.count({ where: { createdAt: { gte: start, lt: end } } }),
    prisma.shipment.aggregate({ where: { goodsPaidAt: { gte: start, lt: end } }, _sum: { goodsAmount: true } }),
  ]);
  const sum = (key) => riders.reduce((n, r) => n + r[key], 0);
  return {
    booked,
    delivered: sum('delivered'),
    failed: sum('failed'),
    late: sum('late'),
    lateHours,
    // Shops' money passes through, so it is not counted as ours
    collected: Number(money._sum.amountPaid ?? 0) - (goods._sum.goodsAmount ?? 0),
    goodsCollected: goods._sum.goodsAmount ?? 0,
    riderPay: sum('pay'),
    payments: money._count,
    paymentsToCheck: unresolved,
    riders,
    reasons,
  };
}

/** Quotes every value, and stops spreadsheets from running text as a formula. */
export function csvCell(value) {
  if (value == null) return '""';
  if (typeof value === 'number') return `"${value}"`;
  const text = String(value);
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
}
const nairobi = (d) => (d ? new Date(d.getTime() + 3 * 3_600_000).toISOString().slice(0, 16).replace('T', ' ') : null);

const COLUMNS = [
  ['Tracking number', (s) => s.trackingNumber], ['Booked', (s) => nairobi(s.createdAt)], ['Status', (s) => s.status],
  ['Sender', (s) => s.senderName ?? s.sender], ['Receiver', (s) => s.receiverName], ['Destination', (s) => s.destination],
  ['Rider', (s) => s.driver?.name], ['Delivered', (s) => nairobi(s.deliveredAt)], ['Failure reason', (s) => s.failureReason],
  ['Your reference', (s) => s.reference], ['Collected for the shop KES', (s) => (s.goodsStatus === 'Paid' ? s.goodsAmount : null)], ['Rider km', (s) => s.riderKm], ['Rider pay KES', (s) => s.riderPay], ['Rating', (s) => s.rating],
  ['Payment method', (s) => s.paymentMethod], ['Payment', (s) => s.paymentStatus], ['Price KES', (s) => (s.amountDue == null ? null : Number(s.amountDue))],
  ['Paid KES', (s) => (s.amountPaid == null ? null : Number(s.amountPaid))], ['Paid on', (s) => nairobi(s.paidAt)], ['M-Pesa receipt', (s) => s.mpesaReceipt],
];

export async function shipmentsCsv(prisma, { start, end }) {
  const rows = await prisma.shipment.findMany({
    where: { createdAt: { gte: start, lt: end } },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    take: CSV_LIMIT + 1,
    include: { driver: { select: { name: true } } },
  });
  if (rows.length > CSV_LIMIT) return null;
  const lines = [COLUMNS.map(([title]) => csvCell(title)), ...rows.map((s) => COLUMNS.map(([, get]) => csvCell(get(s))))];
  return `\uFEFF${lines.map((l) => l.join(',')).join('\r\n')}\r\n`; // the mark makes Excel read UTF-8
}
