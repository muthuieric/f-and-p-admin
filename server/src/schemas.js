import { z } from 'zod';
import { slotChoice } from './lib/slots.js';
import { STATUSES } from './services/shipments.js';

const text = (max) => z.string().trim().max(max);
const required = (max) => text(max).min(1, 'This field is required');
// Forms send '' for blank fields and null for cleared ones; both mean "no value"
const optional = (max) => text(max).nullish().transform((v) => (v === undefined ? undefined : v || null));
const lat = z.number().min(-90).max(90).nullish();
const lng = z.number().min(-180).max(180).nullish();

// Unknown keys are dropped, so clients can never write paymentStatus, driver ids, etc.
const shipmentDetails = {
  senderName: optional(120),
  senderPhone: optional(30),
  senderEmail: z.union([z.literal(''), z.email()]).nullish().transform((v) => (v === undefined ? undefined : v || null)),
  pickupAddress: optional(400),
  pickupLat: lat,
  pickupLng: lng,
  receiverPhone: optional(30),
  destLat: lat,
  destLng: lng,
  packageType: optional(40),
  weight: optional(40),
  specialInstructions: optional(1000),
};
const adminOnly = {
  driverId: z.string().max(40).nullish(),
  amountDue: z.number().int('Use whole shillings').positive().max(250_000).nullish(),
};
const paymentMethod = z.enum(['Prepaid', 'COD', 'Account', 'Deduct']);
const shillings = z.number().int('Use whole shillings').positive();

export const adminCreateShipment = z.object({
  ...shipmentDetails,
  ...adminOnly,
  sender: optional(120),
  receiverName: required(120),
  destination: required(400),
  status: z.enum(STATUSES).default('Pending'),
  paymentMethod: paymentMethod.default('Prepaid'),
});
export const adminUpdateShipment = z.object({
  ...shipmentDetails,
  ...adminOnly,
  sender: required(120).optional(),
  receiverName: required(120).optional(),
  destination: required(400).optional(),
  status: z.enum(STATUSES).optional(),
  paymentMethod: paymentMethod.optional(),
  failureReason: optional(300),
  pinChecked: z.literal(true).optional(),
});
export const customerCreateShipment = z.object({
  ...shipmentDetails,
  sender: optional(120),
  receiverName: required(120),
  destination: required(400),
  paymentMethod: paymentMethod.default('Prepaid'),
  mpesaNumber: optional(20),
  pickupSlot: slotChoice.nullish(),
  deliverSlot: slotChoice.nullish(),
  // What the receiver pays for the goods, which we pass on to the shop
  goodsAmount: shillings.max(200_000).nullish(),
  declaredValue: shillings.max(10_000_000).nullish(),
  reference: optional(60),
  // The price the customer saw, so they are never charged a different one
  quotedAmount: z.number().int().nullish(),
});
const receiverLink = { key: z.string().max(40) };
export const receiverPin = z.object({ ...receiverLink, lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });
export const receiverRetry = z.object({ ...receiverLink, when: slotChoice });
export const receiverRating = z.object({ ...receiverLink, stars: z.number().int().min(1).max(5), comment: optional(500) });
export const quoteRequest = z.object({ pickupLat: lat, pickupLng: lng, destLat: lat, destLng: lng, weight: optional(40), pickupAddress: optional(400), destination: optional(400) });
export const bulkAssign = z.object({ shipmentIds: z.array(z.string().max(40)).min(1).max(100), driverId: z.string().min(1).max(40) });
// When the rider did it, if the phone had no signal at the time
const occurredAt = z.iso.datetime().transform((v) => new Date(v)).optional().catch(undefined);
export const riderUpdateShipment = z.object({ status: z.enum(STATUSES), failureReason: optional(300), occurredAt });
export const acceptShipment = z.object({ occurredAt });
/** Checks the file itself: the "image/png" in front of it is only what the sender says. */
const startsWith = (...bytes) => (dataUrl) => {
  const start = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1, dataUrl.indexOf(',') + 17), 'base64');
  return bytes.every((b, i) => start[i] === b);
};
export const signatureUpload = z.object({
  signature: z.string().max(2_800_000).regex(/^data:image\/png;base64,[A-Za-z0-9+/\r\n]+={0,2}\s*$/, 'Must be a PNG image').refine(startsWith(0x89, 0x50, 0x4e, 0x47), 'Must be a PNG image'),
  occurredAt,
});
export const photoUpload = z.object({
  photo: z.string().max(2_800_000).regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/\r\n]+={0,2}\s*$/, 'Must be a JPEG image').refine(startsWith(0xff, 0xd8, 0xff), 'Must be a JPEG image'),
  receivedBy: required(120),
  occurredAt,
});
export const paymentRequest = z.object({ shipmentId: z.string().min(1).max(40), phoneNumber: z.string().min(1).max(20) });

const driverFields = {
  name: required(120),
  phone: required(30),
  email: z.email().transform((v) => v.toLowerCase()),
  status: z.enum(['Active', 'On Leave', 'Inactive']),
};
export const pushToken = z.object({ token: z.string().max(200).regex(/^Expo(nent)?PushToken\[[^\]\s]+\]$/, 'Must be an Expo push token') });
export const createDriver = z.object({ ...driverFields, status: driverFields.status.default('Active') });
export const updateDriver = z.object(driverFields).partial();

const vehicleFields = {
  licensePlate: required(20).transform((v) => v.toUpperCase()),
  type: required(40),
  status: z.enum(['Operational', 'Maintenance', 'Decommissioned']),
  driverId: z.string().max(40).nullish().transform((v) => (v === undefined ? undefined : v && v !== 'unassigned' ? v : null)),
};
export const createVehicle = z.object({ ...vehicleFields, status: vehicleFields.status.default('Operational') });
export const updateVehicle = z.object(vehicleFields).partial();

export const routeBody = z.object({ name: required(120), description: required(400) });

export const search = text(100).optional();
export const anyOr = (schema) => schema.or(z.literal('all')).optional().transform((v) => (v === 'all' ? undefined : v));
