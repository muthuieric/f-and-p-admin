"use client";

import { useState, useEffect } from "react";
import { useApiClient } from "@/lib/api";
import { DashboardStats } from "@/types";
import { 
  Package, Truck, UserCheck, AlertTriangle, CheckCircle2, Hourglass, Activity, 
  MapPin, AlertCircle, Calendar, ChevronRight, ArrowUpRight
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// 1. Skeleton Loader
function StatCardSkeleton() {
  return (
    <Card className="border border-slate-100 shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <div className="h-4 w-24 bg-slate-100 rounded animate-pulse" />
        <div className="h-8 w-8 bg-slate-100 rounded-lg animate-pulse" />
      </CardHeader>
      <CardContent>
        <div className="h-8 w-16 bg-slate-100 rounded mb-2 animate-pulse" />
        <div className="h-3 w-32 bg-slate-100 rounded animate-pulse" />
      </CardContent>
    </Card>
  );
}

// 2. Enhanced Stat Card
function StatCard({ 
  title, value, icon: Icon, description, trend, color = "blue"
}: { 
  title: string, value: number, icon: React.ElementType, description: string, trend?: string, color?: "blue" | "green" | "orange" | "red" | "purple"
}) {
  
  const styles = {
    blue: { bg: "bg-blue-50", text: "text-blue-600", ring: "ring-blue-100" },
    green: { bg: "bg-emerald-50", text: "text-emerald-600", ring: "ring-emerald-100" },
    orange: { bg: "bg-orange-50", text: "text-orange-600", ring: "ring-orange-100" },
    red: { bg: "bg-rose-50", text: "text-rose-600", ring: "ring-rose-100" },
    purple: { bg: "bg-violet-50", text: "text-violet-600", ring: "ring-violet-100" },
  };

  const style = styles[color];

  return (
    <Card className="border border-slate-200/60 shadow-sm hover:shadow-md transition-all duration-300 group bg-white">
      <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
        <CardTitle className="text-sm font-medium text-slate-600">{title}</CardTitle>
        <div className={`p-2 rounded-xl ${style.bg} ${style.text} ring-1 ${style.ring} transition-colors`}>
          <Icon className="h-4 w-4" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-baseline space-x-2">
          <span className="text-2xl font-bold text-slate-900">{value.toLocaleString()}</span>
          {trend && (
            <span className="text-xs font-medium text-emerald-600 flex items-center bg-emerald-50 px-1.5 py-0.5 rounded-full">
              <ArrowUpRight className="h-3 w-3 mr-0.5" /> {trend}
            </span>
          )}
        </div>
        <p className="text-xs text-slate-500 mt-1 font-medium">{description}</p>
      </CardContent>
    </Card>
  );
}

const getStatusBadge = (status: string) => {
  const styles: Record<string, string> = {
    'Delivered': 'bg-emerald-100 text-emerald-700 border-emerald-200',
    'In Transit': 'bg-blue-100 text-blue-700 border-blue-200',
    'Pending': 'bg-amber-100 text-amber-700 border-amber-200',
    'Delayed': 'bg-rose-100 text-rose-700 border-rose-200',
  };
  return styles[status] || 'bg-slate-100 text-slate-700 border-slate-200';
};

export default function DashboardPage() {
  const api = useApiClient();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [timeRange, setTimeRange] = useState<"all" | "today" | "week" | "month">("all");
  const [currentDate, setCurrentDate] = useState("");

  useEffect(() => {
    setCurrentDate(new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }));
  }, []);

  const fetchStats = async () => {
    if (!stats) setIsLoading(true);
    try {
      // Note: Your API backend might not support ?range= yet, but I'm keeping the frontend logic as you had it
      const data = await api.get<DashboardStats>(`/dashboard/stats?range=${timeRange}`);
      setStats(data);
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchStats(); }, [timeRange]);

  useEffect(() => {
    const interval = setInterval(fetchStats, 30000);
    return () => clearInterval(interval);
  }, [timeRange]);

  const timeFilters = [
    { label: "Today", value: "today" },
    { label: "Week", value: "week" },
    { label: "Month", value: "month" },
    { label: "All", value: "all" },
  ];

  return (
    <div className="min-h-screen bg-slate-50/50 p-4 sm:p-6 lg:p-8 space-y-8">
      
      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900">Dashboard</h2>
          <div className="flex items-center gap-2 text-slate-500 mt-1 text-sm">
            <Calendar className="h-4 w-4" />
            <span>{currentDate}</span>
          </div>
        </div>

        {/* Segmented Control Filter */}
        <div className="bg-white p-1 rounded-xl border border-slate-200 shadow-sm inline-flex">
          {timeFilters.map((filter) => (
            <button
              key={filter.value}
              onClick={() => { setStats(null); setTimeRange(filter.value as any); }}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                timeRange === filter.value
                  ? "bg-slate-900 text-white shadow-md"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {/* ERROR STATE */}
      {error && (
        <div className="bg-rose-50 border border-rose-100 text-rose-600 px-4 py-3 rounded-xl flex items-center gap-2 text-sm font-medium animate-in fade-in slide-in-from-top-2">
          <AlertCircle className="h-5 w-5" />
          Connection Error: {error}. Retrying automatically...
        </div>
      )}

      {/* MAIN STATS GRID */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {isLoading && !stats ? (
          Array(4).fill(0).map((_, i) => <StatCardSkeleton key={i} />)
        ) : (
          <>
            <StatCard
              title="Total Shipments"
              value={stats?.totalShipments ?? 0}
              icon={Package}
              description="Processed in this period"
              color="blue"
            />
            <StatCard
              title="Delivered"
              value={stats?.deliveredCount ?? 0}
              icon={CheckCircle2}
              description="Successfully completed"
              trend={stats?.totalShipments ? `${Math.round(((stats.deliveredCount || 0) / stats.totalShipments) * 100)}% rate` : undefined}
              color="green"
            />
            <StatCard
              title="In Transit"
              value={stats?.inTransitCount ?? 0}
              icon={Truck}
              description="Currently on road"
              color="orange"
            />
            <StatCard
              title="Delayed"
              value={stats?.delayedCount ?? 0}
              icon={AlertTriangle}
              description="Requires attention"
              color="red"
            />
          </>
        )}
      </div>

      {/* SECONDARY CONTENT GRID */}
      <div className="grid gap-6 lg:grid-cols-3">
        
        {/* Left Column: Recent Activity (Takes up 2/3 width) */}
        <Card className="lg:col-span-2 border-0 shadow-lg shadow-slate-200/50 bg-white overflow-hidden">
          <CardHeader className="border-b border-slate-100 bg-white/50 backdrop-blur-sm sticky top-0 z-10">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <CardTitle className="text-lg font-bold text-slate-900">Recent Activity</CardTitle>
                <p className="text-sm text-slate-500">Real-time delivery feed</p>
              </div>
              {/* <Button variant="ghost" size="sm" className="text-blue-600 hover:text-blue-700 hover:bg-blue-50">
                View All <ChevronRight className="h-4 w-4 ml-1" />
              </Button> */}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading && !stats ? (
              <div className="p-8 space-y-4">
                {Array(3).fill(0).map((_, i) => (
                  <div key={i} className="flex items-center gap-4 animate-pulse">
                    <div className="h-10 w-10 bg-slate-100 rounded-full" />
                    <div className="space-y-2 flex-1">
                      <div className="h-4 w-1/3 bg-slate-100 rounded" />
                      <div className="h-3 w-1/4 bg-slate-100 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : stats?.recentShipments.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="h-12 w-12 bg-slate-100 rounded-full flex items-center justify-center mb-3">
                  <Package className="h-6 w-6 text-slate-400" />
                </div>
                <p className="text-slate-900 font-medium">No recent activity</p>
                <p className="text-sm text-slate-500">New deliveries will appear here</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-50">
                {stats?.recentShipments.map((shipment) => (
                  <div key={shipment.id} className="flex items-center justify-between p-4 hover:bg-slate-50 transition-colors group">
                    <div className="flex items-center gap-4">
                      <div className="h-10 w-10 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-all duration-300 shadow-sm">
                        <Package className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-semibold text-sm text-slate-900 font-mono">{shipment.trackingNumber}</p>
                        <div className="flex items-center gap-1 text-xs text-slate-500 mt-0.5">
                          <MapPin className="h-3 w-3" /> 
                          <span className="truncate max-w-[150px] sm:max-w-[200px]">{shipment.destination}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${getStatusBadge(shipment.status)}`}>
                        {shipment.status}
                      </span>
                      <p className="text-[10px] text-slate-400 mt-1.5 font-medium uppercase tracking-wide">
                        {new Date(shipment.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right Column: Operational Summary */}
        <div className="space-y-6">
          {/* Operational Status Card */}
          <Card className="border border-slate-200/60 shadow-sm">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-slate-500">Operations Overview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              
              {/* Active Drivers Metric */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-medium text-slate-700">
                    <UserCheck className="h-4 w-4 text-slate-400" /> Active Drivers
                  </span>
                  <span className="font-bold text-slate-900">{stats?.activeDrivers || 0}</span>
                </div>
                {/* Visual Bar */}
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-violet-500 rounded-full w-[65%]" /> 
                </div>
              </div>

              {/* Fleet Health Metric */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-medium text-slate-700">
                    <Truck className="h-4 w-4 text-slate-400" /> Fleet Ready
                  </span>
                  <span className="font-bold text-slate-900">{stats?.operationalVehicles || 0}</span>
                </div>
                 {/* Visual Bar */}
                 <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-500 rounded-full w-[80%]" /> 
                </div>
              </div>

              {/* Pending Tasks Metric */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-medium text-slate-700">
                    <Hourglass className="h-4 w-4 text-slate-400" /> Pending Pickups
                  </span>
                  <span className="font-bold text-amber-600">{stats?.pendingCount || 0}</span>
                </div>
                 {/* Visual Bar */}
                 <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-amber-500 rounded-full transition-all duration-500" 
                    style={{ width: `${Math.min((stats?.pendingCount || 0) * 5, 100)}%` }} 
                  /> 
                </div>
              </div>

            </CardContent>
          </Card>

          {/* Quick Tip / Insight Card */}
          {/* <Card className="bg-gradient-to-br from-slate-900 to-slate-800 text-white border-0 shadow-xl">
            <CardContent className="p-6 relative overflow-hidden">
              <Activity className="absolute right-[-10px] bottom-[-10px] h-24 w-24 text-white/5" />
              <div className="relative z-10">
                <h3 className="font-bold text-lg mb-1">System Status</h3>
                <p className="text-slate-300 text-sm mb-4">All systems operational. No major delays reported in the last hour.</p>
                <Button size="sm" variant="secondary" className="w-full bg-white/10 hover:bg-white/20 text-white border-0">
                  View System Health
                </Button>
              </div>
            </CardContent>
          </Card> */}
        </div>

      </div>
    </div>
  );
}