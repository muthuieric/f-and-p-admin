import { Server } from 'socket.io';
import { z } from 'zod';
import { logger } from './lib/logger.js';

export const TRACKING_NUMBER = /^FP[A-Z0-9]{4,20}$/;
export const locationPoint = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  heading: z.number().min(0).max(360).nullish().catch(null),
  speed: z.number().min(0).nullish().catch(null),
  accuracy: z.number().min(0).nullish().catch(null),
  recordedAt: z.coerce.date().optional(),
});

const ADMIN = 'admin';
const user = (id) => `user:${id}`;
const driver = (id) => `driver:${id}`;
const shipment = (trackingNumber) => `shipment:${trackingNumber}`;

/** Emits to rooms. Before a server is attached, events are simply dropped. */
export function createRealtime() {
  let io = null;
  const emit = (rooms, event, payload) => io?.to(rooms).emit(event, payload);

  return {
    paymentUpdated(payment, payload) {
      emit([ADMIN, ...(payment.initiatedBy ? [user(payment.initiatedBy)] : [])], 'payment_update', payload);
    },
    shipmentUpdated(s) {
      emit([ADMIN, shipment(s.trackingNumber)], 'shipment_update', { trackingNumber: s.trackingNumber, status: s.status, updatedAt: s.updatedAt });
      if (s.driverId) emit(driver(s.driverId), 'tasks_changed', { shipmentId: s.id });
    },
    driverTasksChanged(driverId) {
      emit(driver(driverId), 'tasks_changed', {});
    },
    driverMoved(driverRow, point, trackingNumbers) {
      emit(ADMIN, 'newLocation', { driverId: driverRow.id, name: driverRow.name, ...point });
      if (trackingNumbers.length) emit(trackingNumbers.map(shipment), 'newLocation', point);
    },
    disconnectUser(userId) {
      io?.in(user(userId)).disconnectSockets(true);
    },

    attach(httpServer, { config, authenticateToken, locations, drivers }) {
      io = new Server(httpServer, { cors: { origin: config.CORS_ORIGINS }, maxHttpBufferSize: 100_000 });

      // Anonymous visitors may connect (public tracking) but only join shipment rooms.
      // A token that is present but invalid is refused, so the client reconnects with a new one.
      io.use(async (socket, next) => {
        try {
          const token = socket.handshake.auth?.token;
          const actor = await authenticateToken(token);
          if (token && !actor) return next(new Error('UNAUTHENTICATED'));
          socket.data.actor = actor;
          next();
        } catch {
          next(new Error('UNAVAILABLE'));
        }
      });

      io.on('connection', async (socket) => {
        const { actor } = socket.data;
        let joined = 0;
        let lastLocation = 0;

        socket.on('joinShipmentRoom', (trackingNumber) => {
          const id = String(trackingNumber ?? '').trim().toUpperCase();
          if (TRACKING_NUMBER.test(id) && ++joined <= 20) socket.join(shipment(id));
        });

        if (actor) socket.join(user(actor.userId));
        if (actor?.role === 'admin') socket.join(ADMIN);

        // Identity comes from the verified token; any driverId in the payload is ignored
        socket.on('driverLocationUpdate', async (payload) => {
          if (actor?.role !== 'driver' || Date.now() - lastLocation < 2000) return;
          lastLocation = Date.now();
          const point = locationPoint.safeParse(payload);
          if (!point.success) return;
          try {
            const me = await drivers.current(actor);
            await locations.record({ actor, correlationId: socket.id }, me, [point.data]);
          } catch (error) {
            logger.error('socket location failed', { error });
          }
        });

        if (actor?.role === 'driver') {
          try {
            socket.join(driver((await drivers.current(actor)).id));
          } catch (error) {
            logger.error('driver room join failed', { error });
          }
        }
      });
      return io;
    },
  };
}
