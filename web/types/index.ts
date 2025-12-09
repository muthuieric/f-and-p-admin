// Common shared types

// Enforce specific roles and statuses for type safety
export type Role = 'admin' | 'driver' | 'customer';

export type ShipmentStatus = 'Pending' | 'Collected' | 'Warehouse' | 'In Transit' | 'Delivered' | 'Failed';

export type PaymentStatus = 'Pending' | 'Paid' | 'Failed';

export interface User {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
  role: Role;
  clerkId: string;
}

export interface Driver {
  id: string;
  name: string;
  phone: string;
  email: string;
  status: "Active" | "Inactive" | "On Leave";
  vehicle?: Vehicle;
  currentLocation?: { lat: number; lng: number };
}

export interface Vehicle {
  id: string;
  licensePlate: string;
  type: string; // e.g., "Van", "Bike"
  status: "Operational" | "Maintenance";
  driverId?: string | null; // <--- Added this line to fix the build error
}

export interface Shipment {
  id: string;
  trackingNumber: string;
  status: ShipmentStatus;
  
  // Sender
  sender: string; // Shop Name
  senderName?: string | null;
  senderPhone?: string | null;
  senderEmail?: string | null;
  pickupAddress?: string | null;

  // Receiver
  receiverName: string;
  receiverPhone: string | null;
  destination: string;

  // Package Details
  packageType?: string | null;
  weight?: string | null;
  specialInstructions?: string | null;

  // --- PAYMENT FIELDS (REQUIRED FOR M-PESA) ---
  paymentMethod?: 'Prepaid' | 'COD' | string | null; 
  paymentStatus?: PaymentStatus | string | null; 
  mpesaReceipt?: string | null;
  amountPaid?: string | number | null;
  
  // Logistics
  failureReason?: string | null;
  driverId?: string | null;
  driver?: Driver;
  
  // System
  createdAt: string;
  updatedAt: string;
  signatureUrl?: string | null;
}

export interface DashboardStats {
  totalShipments: number;
  activeDrivers: number;
  pendingCount: number;
  deliveredCount: number;
  inTransitCount: number;
  delayedCount: number;
  operationalVehicles: number;
  recentShipments: Shipment[];
}