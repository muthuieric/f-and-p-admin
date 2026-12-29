import { ChartColumn, ClipboardList, CreditCard, FileText, Gauge, HandCoins, Map, MapPinned, Package, ShieldQuestion, Store, Tag, Truck, Users, UserRound } from "lucide-react";

/** `key` is the second key of the "g" shortcut, e.g. "g s" opens Shipments. */
export const ADMIN_SECTIONS = [
  { name: "Dashboard", href: "/dashboard", icon: Gauge, key: "d" },
  { name: "Shipments", href: "/shipments", icon: Package, key: "s" },
  { name: "Live map", href: "/live-map", icon: Map, key: "m" },
  { name: "Drivers", href: "/drivers", icon: UserRound, key: "r" },
  { name: "Vehicles", href: "/vehicles", icon: Truck, key: "v" },
  { name: "Zones", href: "/routes", icon: MapPinned, key: "z" },
  { name: "Customers", href: "/customers", icon: Store, key: "k" },
  { name: "Payments", href: "/payments", icon: CreditCard, key: "p" },
  { name: "Shop payouts", href: "/payouts", icon: HandCoins, key: "o" },
  { name: "Invoices", href: "/invoices", icon: FileText, key: "i" },
  { name: "Claims", href: "/claims", icon: ShieldQuestion, key: "l" },
  { name: "Prices", href: "/pricing", icon: Tag, key: "c" },
  { name: "Reports", href: "/reports", icon: ChartColumn, key: "t" },
  { name: "Audit log", href: "/audit", icon: ClipboardList, key: "a" },
  { name: "Users", href: "/user-management", icon: Users, key: "u" },
] as const;
