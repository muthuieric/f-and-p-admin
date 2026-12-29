export type Role = "admin" | "driver" | "customer";
export type ShipmentStatus = "Pending" | "Collected" | "Warehouse" | "In Transit" | "Delivered" | "Failed";
export type PaymentStatus = "Pending" | "Paid" | "Failed";
export type DriverStatus = "Active" | "On Leave" | "Inactive";
export type VehicleStatus = "Operational" | "Maintenance" | "Decommissioned";

export interface PageInfo {
  total: number;
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
  prevCursor: string | null;
}
export interface Page<T> {
  data: T[];
  pageInfo: PageInfo;
}

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Driver {
  id: string;
  name: string;
  phone: string;
  email: string;
  status: DriverStatus;
  /** False until the driver signs in to the app for the first time */
  linked: boolean;
  /** True once a phone is set up to get job alerts. Missing until the API with it is deployed */
  alertsOn?: boolean;
  vehicle: { id: string; licensePlate: string } | null;
  lastLocationAt?: string | null;
}
export interface DriverOption {
  id: string;
  name: string;
  status: DriverStatus;
}

export interface SuggestedDriver {
  id: string;
  name: string;
  openJobs: number;
  /** Seen in the last 30 minutes */
  recent: boolean;
  distanceKm: number | null;
}

export interface PricingRules {
  enabled: boolean;
  base: number;
  includedKm: number;
  perKm: number;
  includedKg: number;
  perKg: number;
  minimum: number;
  roundTo: number;
}
export interface Quote {
  /** Null when prices are off, or an address isn't pinned on the map */
  amount: number | null;
  distanceKm: number | null;
}

export interface Report {
  booked: number;
  delivered: number;
  failed: number;
  late: number;
  lateHours: number;
  collected: number;
  payments: number;
  paymentsToCheck: number;
  riders: { id: string | null; name: string | null; delivered: number; failed: number; late: number; averageMinutes: number | null }[];
  reasons: { reason: string; count: number }[];
}

export interface Vehicle {
  id: string;
  licensePlate: string;
  type: string;
  status: VehicleStatus;
  driverId: string | null;
  driver: { id: string; name: string } | null;
}

export interface DeliveryRoute {
  id: string;
  name: string;
  description: string;
}

export interface Shipment {
  id: string;
  trackingNumber: string;
  status: ShipmentStatus;
  sender: string;
  senderName?: string | null;
  senderPhone?: string | null;
  senderEmail?: string | null;
  pickupAddress?: string | null;
  pickupLat?: number | null;
  pickupLng?: number | null;
  receiverName: string;
  receiverPhone?: string | null;
  destination: string;
  destLat?: number | null;
  destLng?: number | null;
  packageType?: string | null;
  weight?: string | null;
  specialInstructions?: string | null;
  paymentMethod?: "Prepaid" | "COD" | null;
  paymentStatus: PaymentStatus;
  amountDue?: string | null;
  amountPaid?: string | null;
  mpesaReceipt?: string | null;
  failureReason?: string | null;
  driverId?: string | null;
  driver?: { id: string; name: string } | null;
  acceptedAt?: string | null;
  arrivedAt?: string | null;
  deliveredAt?: string | null;
  podMethod?: "signature" | "otp" | "photo" | null;
  signatureUrl?: string | null;
  photoUrl?: string | null;
  /** Who took the package, when it was left with somebody */
  receivedBy?: string | null;
  /** Shown to the customer and dispatch while in transit; never sent to riders */
  deliveryCode?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  shipmentId: string | null;
  trackingNumber: string;
  amount: string;
  amountPaid: string | null;
  phoneNumber: string | null;
  status: PaymentStatus | "Mismatch";
  mpesaReceipt: string | null;
  resultDesc: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface AuditEntry {
  id: string;
  actorId: string | null;
  actorRole: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown> | null;
  correlationId: string | null;
  createdAt: string;
}

export interface DailyCount {
  /** Nairobi calendar day, YYYY-MM-DD */
  date: string;
  booked: number;
  delivered: number;
}

export interface DashboardStats {
  totalShipments: number;
  pendingCount: number;
  inTransitCount: number;
  deliveredCount: number;
  failedCount: number;
  unassignedCount: number;
  activeDrivers: number;
  totalDrivers: number;
  operationalVehicles: number;
  totalVehicles: number;
  /** Missing until the API with these fields is deployed */
  byStatus?: Partial<Record<ShipmentStatus, number>>;
  daily?: DailyCount[];
  recentShipments: Pick<Shipment, "id" | "trackingNumber" | "destination" | "updatedAt" | "status">[];
}

export interface RoutePlan {
  distanceM: number;
  durationS: number;
  path: [number, number][];
  /** True when no road route was available and this is a straight-line guess */
  estimated: boolean;
}
export interface RiderPosition extends LatLng {
  heading: number | null;
  recordedAt: string;
}
export interface FleetRider extends RiderPosition {
  id: string;
  name: string;
}
export interface FleetStop extends LatLng {
  id: string;
  trackingNumber: string;
  status: ShipmentStatus;
  destination: string;
  driverId: string | null;
  arrivedAt: string | null;
}
