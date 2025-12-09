"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useUser } from "@clerk/nextjs";
import { 
  Loader2, Package, MapPin, CheckCircle2, Clock, Hourglass, Box, Warehouse, FileSignature, AlertTriangle, CreditCard 
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useApiClient } from "@/lib/api";
import { FilterBar } from "@/components/common/FilterBar";
import { Shipment } from "@/types";

// Helper to get shipment status colors
const getStatusColor = (status: string) => {
  switch (status) {
    case "Delivered": return "bg-green-100 text-green-700 border-green-200";
    case "In Transit": return "bg-blue-100 text-blue-700 border-blue-200";
    case "Collected": return "bg-indigo-100 text-indigo-700 border-indigo-200";
    case "Warehouse": return "bg-purple-100 text-purple-700 border-purple-200";
    case "Pending": return "bg-yellow-100 text-yellow-700 border-yellow-200";
    case "Failed": return "bg-red-100 text-red-700 border-red-200";
    default: return "bg-gray-100 text-gray-700 border-gray-200";
  }
}

// Helper for Payment Status Colors (NEW)
const getPaymentStatusColor = (status: string) => {
  switch (status) {
    case "Paid": return "bg-emerald-100 text-emerald-700 border-emerald-200";
    case "Failed": return "bg-red-100 text-red-700 border-red-200";
    case "Pending": return "bg-amber-100 text-amber-700 border-amber-200";
    default: return "bg-slate-100 text-slate-700 border-slate-200";
  }
};

export default function CustomerDashboard() {
  const { user } = useUser();
  const api = useApiClient();
  const [shipments, setShipments] = useState<Shipment[]>([]);
  
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({ search: "", status: "all", dateRange: "all" });

  const fetchCustomerShipments = useCallback(async (isBackground = false) => {
    if (!isBackground) setIsLoading(true);
    else setIsRefreshing(true);
    
    setError(null);
    try {
      const data = await api.get<Shipment[]>("/portal/my-shipments");
      setShipments(data);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to load shipments");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [api]);

  useEffect(() => {
    fetchCustomerShipments();
  }, []); 

  const filteredShipments = useMemo(() => {
    return shipments.filter((shipment) => {
      const searchLower = filters.search.toLowerCase();
      const matchesSearch = !filters.search || 
        shipment.trackingNumber.toLowerCase().includes(searchLower) ||
        shipment.receiverName.toLowerCase().includes(searchLower) ||
        shipment.destination.toLowerCase().includes(searchLower);
      const matchesStatus = filters.status === "all" || shipment.status === filters.status;
      return matchesSearch && matchesStatus;
    });
  }, [shipments, filters]);

  const formatDate = (dateString: string) => new Date(dateString).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

  const getStatusIcon = (status: string) => {
    if (status === 'Delivered') return <CheckCircle2 className="h-6 w-6 text-green-600" />;
    if (status === 'Pending') return <Hourglass className="h-6 w-6 text-yellow-600" />;
    if (status === 'Collected') return <Box className="h-6 w-6 text-indigo-600" />;
    if (status === 'Warehouse') return <Warehouse className="h-6 w-6 text-purple-600" />;
    if (status === 'Failed') return <AlertTriangle className="h-6 w-6 text-red-600" />;
    return <Package className="h-6 w-6 text-blue-600" />;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-7xl">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="p-2 sm:p-3 bg-blue-600 rounded-xl shadow-lg">
              <Package className="h-6 w-6 sm:h-7 sm:w-7 text-white" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
                Welcome, {user?.firstName || "Customer"}!
              </h1>
              <p className="text-sm text-slate-600">Track and manage your deliveries</p>
            </div>
          </div>
        </div>

        <FilterBar
            searchValue={filters.search}
            onSearchChange={(val) => setFilters(prev => ({ ...prev, search: val }))}
            statusValue={filters.status}
            onStatusChange={(val) => setFilters(prev => ({ ...prev, status: val }))}
            statusOptions={[
              { label: "Pending", value: "Pending" },
              { label: "Collected", value: "Collected" },
              { label: "In Transit", value: "In Transit" },
              { label: "Delivered", value: "Delivered" },
              { label: "Failed", value: "Failed" },
            ]}
            resultCount={filteredShipments.length}
            onReset={() => setFilters({ search: "", status: "all", dateRange: "all" })}
        />

        {isLoading && shipments.length === 0 ? (
          <div className="flex flex-col justify-center items-center py-20">
            <Loader2 className="animate-spin h-12 w-12 text-blue-600 mb-4" />
            <p className="text-slate-500">Loading your shipments...</p>
          </div>
        ) : filteredShipments.length === 0 ? (
          <div className="text-center py-20 text-slate-500">No shipments found matching your filters.</div>
        ) : (
          <div className="grid gap-4 opacity-100 transition-opacity">
            {filteredShipments.map((shipment) => (
              <Card key={shipment.id} className="border-0 shadow-sm hover:shadow-md transition-all">
                <CardContent className="p-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    
                    {/* Left: Status & Tracking */}
                    <div className="flex items-start gap-4">
                      <div className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 border shadow-sm ${shipment.status === 'Failed' ? 'bg-red-50 border-red-100' : 'bg-white border-slate-100'}`}>
                        {getStatusIcon(shipment.status)}
                      </div>
                      
                      <div>
                        {shipment.status === 'Pending' ? (
                          <div className="px-3 py-1 bg-slate-100 text-slate-500 rounded text-sm font-bold tracking-wide mb-1 inline-block">
                            WAITING FOR PICKUP
                          </div>
                        ) : (
                          <h3 className="font-bold text-lg text-slate-900 font-mono tracking-wide">
                            {shipment.trackingNumber}
                          </h3>
                        )}
                        
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-sm text-slate-500">
                          {/* Shipment Status Badge */}
                          <span className={`inline-flex px-2 py-0.5 rounded text-xs font-semibold border ${getStatusColor(shipment.status)}`}>
                            {shipment.status}
                          </span>

                          {/* NEW: Payment Status Badge */}
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold border ${getPaymentStatusColor(shipment.paymentStatus || 'Pending')}`}>
                            <CreditCard className="h-3 w-3" />
                            {shipment.paymentStatus || 'Pending'}
                          </span>
                          
                          {shipment.status === 'Failed' && shipment.failureReason && (
                             <span className="flex items-center gap-1 text-red-600 font-medium text-xs bg-red-50 px-2 py-0.5 rounded border border-red-100">
                                <AlertTriangle className="h-3 w-3" /> {shipment.failureReason}
                             </span>
                          )}

                          <span className="hidden sm:inline text-slate-300">•</span>
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" /> 
                            Created: {formatDate(shipment.createdAt)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Info & Actions */}
                    <div className="flex flex-col sm:items-end gap-2 pl-16 sm:pl-0">
                      <div className="text-sm">
                        <span className="text-slate-500 mr-1">To:</span>
                        <span className="font-medium text-slate-900">{shipment.receiverName}</span>
                      </div>
                      <div className="flex items-center gap-1 text-sm text-slate-500">
                        <MapPin className="h-3.5 w-3.5" />
                        {shipment.destination}
                      </div>
                      
                      {shipment.signatureUrl && (
                        <div className="mt-2">
                          <Button variant="outline" size="sm" className="h-8 gap-2 text-blue-600 border-blue-200 hover:bg-blue-50" asChild>
                            <a href={shipment.signatureUrl} target="_blank" rel="noopener noreferrer">
                              <FileSignature className="h-3.5 w-3.5" /> View Proof of Delivery
                            </a>
                          </Button>
                        </div>
                      )}
                    </div>

                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}