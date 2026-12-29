import { Expo } from 'expo-server-sdk';
import { logger } from '../lib/logger.js';

const OPEN = ['Pending', 'Collected', 'Warehouse', 'In Transit'];
const isOpen = (s) => OPEN.includes(s?.status);
const MAX_PHONES = 5;
// The app registers again every time it opens, so an old token is an unused phone
const TOKEN_MAX_AGE_MS = 60 * 24 * 3_600_000;

/**
 * Which riders to alert after dispatch changes a shipment. `before` is null for
 * a new shipment and `after` is null for a deleted one.
 *
 * Alerts appear on locked phones, so they hold no names, numbers or addresses.
 */
export function alertsFor(before, after) {
  const { trackingNumber, id } = after ?? before;
  const alert = (driverId, title, body, open = true) => ({ driverId, title, body, data: open ? { shipmentId: id } : {} });
  const had = isOpen(before) ? before.driverId : null;
  const has = isOpen(after) ? after.driverId : null;

  if (had !== has) {
    // A rider can no longer open a job that went to someone else
    const stillTheirs = had && after?.driverId === had;
    return [
      ...(had ? [alert(had, 'Job removed', `${trackingNumber} is no longer on your to-do list.`, stillTheirs)] : []),
      ...(has ? [alert(has, 'New job', `${trackingNumber} is ready for you. Open it to see the details.`)] : []),
    ];
  }
  if (!has) return [];
  if (['destination', 'pickupAddress', 'specialInstructions'].some((f) => before[f] !== after[f])) {
    return [alert(has, 'Job changed', `Dispatch changed the address or instructions for ${trackingNumber}. Check it before you go on.`)];
  }
  return [];
}

/** Sends through Expo. Returns the tokens of phones that no longer have the app. */
export function createExpoSender(expo = new Expo()) {
  return async function sendPush(messages) {
    const gone = [];
    for (const chunk of expo.chunkPushNotifications(messages)) {
      const tickets = await expo.sendPushNotificationsAsync(chunk);
      tickets.forEach((ticket, i) => {
        if (ticket.status !== 'error') return;
        if (ticket.details?.error === 'DeviceNotRegistered') gone.push(chunk[i].to);
        else logger.warn('push refused', { reason: ticket.details?.error ?? 'unknown' });
      });
    }
    return gone;
  };
}

export function createJobAlerts({ prisma, sendPush }) {
  async function deliver(alerts) {
    for (const { driverId, title, body, data } of alerts) {
      const phones = await prisma.pushToken.findMany({
        where: { driverId, updatedAt: { gte: new Date(Date.now() - TOKEN_MAX_AGE_MS) }, driver: { status: { not: 'Inactive' } } },
        orderBy: { updatedAt: 'desc' },
        take: MAX_PHONES,
      });
      if (!phones.length) continue;
      const gone = await sendPush(phones.map(({ token }) => ({ to: token, title, body, data, sound: 'default', priority: 'high', channelId: 'default' })));
      if (gone.length) await prisma.pushToken.deleteMany({ where: { token: { in: gone } } });
    }
  }

  return {
    /** Never throws and is not awaited: a failed alert must not undo a dispatch change. */
    shipmentChanged(before, after) {
      const alerts = alertsFor(before, after);
      if (alerts.length) deliver(alerts).catch((error) => logger.error('job alert failed', { error }));
    },

    /** The receiver has just shown exactly where they are. */
    pinned(s) {
      if (isOpen(s) && s.driverId) deliver([{ driverId: s.driverId, title: 'Exact location added', body: `The receiver of ${s.trackingNumber} pinned where they are.`, data: { shipmentId: s.id } }]).catch((error) => logger.error('job alert failed', { error }));
    },

    /** One phone belongs to one rider: signing in on a shared phone moves it. */
    async register(driverId, token) {
      await prisma.pushToken.upsert({ where: { token }, update: { driverId }, create: { token, driverId } });
    },

    async unregister(driverId, token) {
      await prisma.pushToken.deleteMany({ where: { token, driverId } });
    },
  };
}
