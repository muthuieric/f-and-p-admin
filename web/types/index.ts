export type Role = 'admin' | 'driver' | 'customer';

export type ShipmentStatus = 'Pending' | 'Collected' | 'Warehouse' | 'In Transit' | 'Delivered' | 'Failed';

export interface Shipment {
  id: string;
  trackingNumber: string;
  status: ShipmentStatus;
  
  // Sender Details
  sender: string;           // Account Name
  senderName: string;       // Contact Name
  senderEmail?: string;
  senderPhone?: string;
  pickupAddress: string;

  // Receiver Details
  receiverName: string;
  receiverPhone?: string;
  destination: string;

  // Package Details
  packageType: string;
  weight?: string;
  specialInstructions?: string; 

  // Payment
  paymentMethod: 'Prepaid' | 'COD';
  
  // System
  failureReason?: string | null; // <--- Added this field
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


