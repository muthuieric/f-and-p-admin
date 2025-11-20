export type Role = 'admin' | 'driver' | 'customer';

export interface Shipment {
  id: string;
  trackingNumber: string;
  status: 'Pending' | 'In Transit' | 'Delivered' | 'Delayed';
  sender: string;
  senderEmail?: string;
  receiverName: string;
  receiverPhone?: string;
  destination: string;
  signatureUrl?: string | null;
  driverId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Driver {
  id: string;
  name: string;
  email: string;
  phone: string;
  status: 'Active' | 'Inactive' | 'On Leave';
  vehicleId?: string | null;
}

export interface Vehicle {
  id: string;
  licensePlate: string;
  type: 'Van' | 'Bike' | 'TukTuk';
  status: 'Operational' | 'Maintenance' | 'Decommissioned';
  driverId?: string | null;
}

export interface DashboardStats {
  totalShipments: number;
  inTransitCount: number;
  activeDrivers: number;
  operationalVehicles: number;
  deliveredCount: number;
  delayedCount: number;
  pendingCount: number;
  recentShipments: Shipment[];
}