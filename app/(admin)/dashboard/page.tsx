"use client";

import { useState, useEffect } from "react";
import { useApiClient } from "@/lib/api";
import { DashboardStats } from "@/types";
import { 
  Package, Truck, UserCheck, AlertTriangle, CheckCircle2, Hourglass, MapPin 
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function DashboardPage() {
  const api = useApiClient();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const data = await api.get<DashboardStats>("/dashboard/stats");
        setStats(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStats();
    const interval = setInterval(fetchStats, 30000);
    return () => clearInterval(interval);
  }, []);

  const StatCard = ({ title, value, icon: Icon, color }: any) => (
    <Card className="border-l-4" style={{ borderLeftColor: color }}>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-slate-600">{title}</CardTitle>
        <Icon className="h-4 w-4 text-slate-400" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{isLoading ? "-" : value}</div>
      </CardContent>
    </Card>
  );

  if (error) return <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>;

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      <h2 className="text-3xl font-bold tracking-tight text-slate-900">Overview</h2>
      
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total Shipments" value={stats?.totalShipments} icon={Package} color="#3b82f6" />
        <StatCard title="Delivered" value={stats?.deliveredCount} icon={CheckCircle2} color="#22c55e" />
        <StatCard title="In Transit" value={stats?.inTransitCount} icon={Truck} color="#f59e0b" />
        <StatCard title="Delayed" value={stats?.delayedCount} icon={AlertTriangle} color="#ef4444" />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Recent Activity</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-4">
              {stats?.recentShipments.map((shipment) => (
                <div key={shipment.id} className="flex justify-between items-center border-b pb-2 last:border-0">
                  <div>
                    <p className="font-medium text-sm">{shipment.trackingNumber}</p>
                    <div className="flex items-center text-xs text-slate-500">
                      <MapPin className="w-3 h-3 mr-1" /> {shipment.destination}
                    </div>
                  </div>
                  <span className="text-xs font-bold px-2 py-1 rounded bg-slate-100">{shipment.status}</span>
                </div>
              ))}
              {(!stats?.recentShipments?.length && !isLoading) && <p className="text-sm text-slate-500">No recent activity.</p>}
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader><CardTitle>Operational Status</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2"><UserCheck className="w-4 h-4 text-slate-500"/> Active Drivers</div>
              <span className="font-bold">{stats?.activeDrivers}</span>
            </div>
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2"><Truck className="w-4 h-4 text-slate-500"/> Ready Vehicles</div>
              <span className="font-bold">{stats?.operationalVehicles}</span>
            </div>
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2"><Hourglass className="w-4 h-4 text-slate-500"/> Pending Pickups</div>
              <span className="font-bold text-amber-600">{stats?.pendingCount}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}