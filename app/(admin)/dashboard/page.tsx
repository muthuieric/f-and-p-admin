"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Package, Truck, UserCheck, AlertTriangle, Loader2, CheckCircle2, Clock, Hourglass } from "lucide-react";

// This should point to your backend server
const API_URL = "http://localhost:4000/api";

type DashboardStats = {
  totalShipments: number;
  inTransitCount: number;
  activeDrivers: number;
  operationalVehicles: number;
  deliveredCount: number;
  delayedCount: number;
  pendingCount: number;
};

// Component for individual stat cards
function StatCard({ title, value, icon: Icon, description, isLoading }: { title: string, value: number, icon: React.ElementType, description: string, isLoading: boolean }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center items-center py-4">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : (
          <>
            <div className="text-2xl font-bold">{value}</div>
            <p className="text-xs text-muted-foreground">{description}</p>
          </>
        )}
      </CardContent>
    </Card>
  );
}


export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchStats = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await fetch(`${API_URL}/dashboard/stats`);
        if (!response.ok) {
          throw new Error("Failed to fetch dashboard stats.");
        }
        const data = await response.json();
        setStats(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStats();
  }, []);


  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Dashboard</h2>
        <p className="text-gray-500">
          An overview of your courier operations.
        </p>
      </div>

       {error && <div className="text-red-600 text-center py-8">{error}</div>}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Shipments"
          value={stats?.totalShipments ?? 0}
          icon={Package}
          description="All packages in the system."
          isLoading={isLoading}
        />
        <StatCard
          title="Delivered"
          value={stats?.deliveredCount ?? 0}
          icon={CheckCircle2}
          description="Successfully completed deliveries."
          isLoading={isLoading}
        />
        <StatCard
          title="In Transit"
          value={stats?.inTransitCount ?? 0}
          icon={Truck}
          description="Shipments currently on the road."
          isLoading={isLoading}
        />
        <StatCard
          title="Pending"
          value={stats?.pendingCount ?? 0}
          icon={Hourglass}
          description="Shipments awaiting pickup."
          isLoading={isLoading}
        />
         <StatCard
          title="Delayed"
          value={stats?.delayedCount ?? 0}
          icon={Clock}
          description="Shipments marked as delayed."
          isLoading={isLoading}
        />
        <StatCard
          title="Active Drivers"
          value={stats?.activeDrivers ?? 0}
          icon={UserCheck}
          description="Drivers currently available for tasks."
          isLoading={isLoading}
        />
        <StatCard
          title="Operational Vehicles"
          value={stats?.operationalVehicles ?? 0}
          icon={AlertTriangle}
          description="Vehicles ready for deployment."
          isLoading={isLoading}
        />
      </div>

       <div className="pt-8">
         <h3 className="text-2xl font-bold tracking-tight">Recent Activity</h3>
         <p className="text-gray-500">
            This section will show recent shipment updates. (Coming soon)
         </p>
       </div>
    </div>
  );
}