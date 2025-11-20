"use client";

import { useState, useEffect, useMemo } from "react";
import { useUser, useAuth } from "@clerk/nextjs";
import { 
  Loader2, ExternalLink, Package, User, MapPin, AlertCircle, 
  Search, CheckCircle2, Clock
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useApiClient } from "@/lib/api";
import { FilterBar } from "@/components/common/FilterBar";
import { Shipment } from "@/types";

const getStatusColor = (status: string) => {
  switch (status) {
    case "Delivered": return "bg-green-100 text-green-700 border-green-200";
    case "In Transit": return "bg-blue-100 text-blue-700 border-blue-200";
    case "Pending": return "bg-yellow-100 text-yellow-700 border-yellow-200";
    case "Delayed": return "bg-red-100 text-red-700 border-red-200";
    default: return "bg-gray-100 text-gray-700 border-gray-200";
  }
}

export default function CustomerDashboard() {
  const { user } = useUser();
  const api = useApiClient();

  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter States
  const [filters, setFilters] = useState({
    search: "",
    status: "all",
    dateRange: "all",
  });

  // Fetch Data
  useEffect(() => {
    const fetchCustomerShipments = async () => {
      setIsLoading(true);
      setError(null);
      
      try {
        const data = await api.get<Shipment[]>("/portal/my-shipments");
        setShipments(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };

    fetchCustomerShipments();
  }, []);

  // Filtering Logic (Restored from your original code)
  const filteredShipments = useMemo(() => {
    return shipments.filter((shipment) => {
      // 1. Search Filter
      const searchLower = filters.search.toLowerCase();
      const matchesSearch = 
        !filters.search || 
        shipment.trackingNumber.toLowerCase().includes(searchLower) ||
        shipment.sender.toLowerCase().includes(searchLower) ||
        shipment.receiverName.toLowerCase().includes(searchLower) ||
        shipment.destination.toLowerCase().includes(searchLower);

      // 2. Status Filter
      const matchesStatus = filters.status === "all" || shipment.status === filters.status;

      // 3. Date Filter
      let matchesDate = true;
      if (filters.dateRange !== "all" && shipment.createdAt) {
        const shipDate = new Date(shipment.createdAt);
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        
        if (filters.dateRange === "today") {
          matchesDate = shipDate >= startOfToday;
        } else if (filters.dateRange === "week") {
          const firstDayOfWeek = new Date(now);
          firstDayOfWeek.setDate(now.getDate() - now.getDay());
          firstDayOfWeek.setHours(0, 0, 0, 0);
          matchesDate = shipDate >= firstDayOfWeek;
        } else if (filters.dateRange === "month") {
          const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
          matchesDate = shipDate >= firstDayOfMonth;
        }
      }

      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [shipments, filters]);

  // Helper to format date
  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric', month: 'short', day: 'numeric'
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-7xl">
        {/* Header Section */}
        <div className="mb-6 sm:mb-8">
          <div className="flex items-center gap-3 sm:gap-4 mb-4">
            <div className="p-2 sm:p-3 bg-blue-600 rounded-xl shadow-lg">
              <Package className="h-6 w-6 sm:h-7 sm:w-7 text-white" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900">
                Welcome, {user?.firstName || "Customer"}!
              </h1>
              <p className="text-sm sm:text-base text-slate-600 mt-0.5 sm:mt-1">
                Track and manage your deliveries
              </p>
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <FilterBar
            searchValue={filters.search}
            onSearchChange={(val) => setFilters(prev => ({ ...prev, search: val }))}
            searchPlaceholder="Search tracking, receiver, dest..."
            
            statusValue={filters.status}
            onStatusChange={(val) => setFilters(prev => ({ ...prev, status: val }))}
            statusOptions={[
              { label: "Pending", value: "Pending" },
              { label: "In Transit", value: "In Transit" },
              { label: "Delivered", value: "Delivered" },
              { label: "Delayed", value: "Delayed" },
            ]}
            
            enableDateFilter={true}
            dateRangeValue={filters.dateRange}
            onDateRangeChange={(val) => setFilters(prev => ({ ...prev, dateRange: val }))}

            resultCount={filteredShipments.length}
            onReset={() => setFilters({ search: "", status: "all", dateRange: "all" })}
          />

        {/* Main Content */}
        {isLoading ? (
          <Card className="border-0 shadow-xl">
            <CardContent className="flex flex-col justify-center items-center py-16 sm:py-20">
              <Loader2 className="h-12 w-12 sm:h-16 sm:w-16 animate-spin text-blue-600 mb-4" />
              <p className="text-slate-600 text-base sm:text-lg font-medium">Loading your shipments...</p>
            </CardContent>
          </Card>
        ) : error ? (
          <Card className="border-0 shadow-xl border-red-200">
            <CardContent className="flex flex-col items-center py-16 sm:py-20 px-4">
              <div className="w-16 h-16 sm:w-20 sm:h-20 bg-red-100 rounded-full flex items-center justify-center mb-4">
                <AlertCircle className="h-8 w-8 sm:h-10 sm:w-10 text-red-600" />
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-red-900 mb-2">Error Loading Shipments</h3>
              <p className="text-red-700 text-center mb-6 text-sm sm:text-base">{error}</p>
            </CardContent>
          </Card>
        ) : filteredShipments.length === 0 ? (
          <Card className="border-dashed border-2 border-slate-300 shadow-none bg-slate-50/50">
            <CardContent className="flex flex-col items-center py-16 sm:py-20 px-4">
              <div className="w-16 h-16 sm:w-20 sm:h-20 bg-slate-200 rounded-full flex items-center justify-center mb-4">
                <Search className="h-8 w-8 sm:h-10 sm:w-10 text-slate-400" />
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 mb-2">No shipments found</h3>
              <p className="text-slate-600 text-center text-sm sm:text-base max-w-md">
                {shipments.length === 0 
                  ? "You haven't created any shipments yet." 
                  : "Try adjusting your filters or search terms to find what you're looking for."}
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Mobile Cards View */}
            <div className="lg:hidden space-y-4">
              {filteredShipments.map((shipment) => (
                <Card key={shipment.id} className="border-0 shadow-lg hover:shadow-xl transition-all duration-300">
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                          <Package className="h-5 w-5 text-blue-600 shrink-0" />
                          <h3 className="font-bold text-base text-slate-900 font-mono">{shipment.trackingNumber}</h3>
                        </div>
                        <div className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold border ${getStatusColor(shipment.status)}`}>
                          {shipment.status}
                        </div>
                      </div>
                    </div>
                    
                    <div className="space-y-3">
                      <div>
                        <p className="text-xs text-slate-500 font-semibold mb-1">FROM</p>
                        <div className="flex items-center gap-2 text-sm">
                          <User className="h-4 w-4 text-slate-400 shrink-0" />
                          <span className="text-slate-700 font-medium">{shipment.sender}</span>
                        </div>
                      </div>
                      
                      <div>
                        <p className="text-xs text-slate-500 font-semibold mb-1">TO</p>
                        <div className="flex items-center gap-2 text-sm">
                          <User className="h-4 w-4 text-slate-400 shrink-0" />
                          <span className="text-slate-700 font-medium">{shipment.receiverName}</span>
                        </div>
                      </div>
                      
                      <div>
                        <p className="text-xs text-slate-500 font-semibold mb-1">DESTINATION</p>
                        <div className="flex items-start gap-2 text-sm">
                          <MapPin className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                          <span className="text-slate-700">{shipment.destination}</span>
                        </div>
                      </div>

                      {/* Dates Section Mobile */}
                      <div className="grid grid-cols-2 gap-4 pt-2">
                         <div>
                            <p className="text-xs text-slate-500 font-semibold mb-1">CREATED</p>
                            <div className="flex items-center gap-2 text-xs text-slate-700">
                              <Clock className="h-3 w-3 text-slate-400" />
                              {formatDate(shipment.createdAt)}
                            </div>
                         </div>
                         {shipment.status === 'Delivered' && (
                           <div>
                              <p className="text-xs text-slate-500 font-semibold mb-1">DELIVERED</p>
                              <div className="flex items-center gap-2 text-xs text-green-700 font-medium">
                                <CheckCircle2 className="h-3 w-3 text-green-600" />
                                {formatDate(shipment.updatedAt)}
                              </div>
                           </div>
                         )}
                      </div>

                      {shipment.signatureUrl && (
                        <div className="pt-3 border-t">
                          <p className="text-xs text-slate-500 font-semibold mb-2">PROOF OF DELIVERY</p>
                          <a 
                            href={shipment.signatureUrl} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700 font-medium"
                          >
                            View Signature
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Desktop Table View */}
            <Card className="hidden lg:block border-0 shadow-xl overflow-hidden">
              <CardHeader className="border-b bg-slate-50/50">
                <CardTitle className="text-lg sm:text-xl">My Shipments</CardTitle>
                <CardDescription className="text-sm">
                  A history of all your created shipments
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-gradient-to-r from-slate-100 to-slate-50 border-b-2 border-slate-200">
                        <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">Tracking #</th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">Status</th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">Details</th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">Dates</th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">POD</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-slate-100">
                      {filteredShipments.map((shipment) => (
                        <tr key={shipment.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-6 py-4 align-top">
                            <span className="font-mono font-semibold text-sm text-slate-900">{shipment.trackingNumber}</span>
                          </td>
                          <td className="px-6 py-4 align-top">
                            <div className={`inline-flex px-3 py-1.5 rounded-full text-xs font-semibold border ${getStatusColor(shipment.status)}`}>
                              {shipment.status}
                            </div>
                          </td>
                          <td className="px-6 py-4 align-top">
                            <div className="flex flex-col gap-1 max-w-[200px]">
                                <div className="text-sm text-slate-900">
                                    <span className="text-xs text-slate-500 uppercase tracking-wide">To: </span>
                                    <span className="font-medium">{shipment.receiverName}</span>
                                </div>
                                <div className="text-xs text-slate-500 truncate" title={shipment.destination}>
                                    <MapPin className="inline h-3 w-3 mr-1 -mt-0.5" />
                                    {shipment.destination}
                                </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 align-top">
                            <div className="flex flex-col gap-1">
                                <div className="text-xs text-slate-600">
                                    <span className="text-slate-400">Created:</span> {formatDate(shipment.createdAt)}
                                </div>
                                {shipment.status === 'Delivered' && (
                                    <div className="text-xs text-green-700 font-medium">
                                        <span className="text-green-600">Delivered:</span> {formatDate(shipment.updatedAt)}
                                    </div>
                                )}
                            </div>
                          </td>
                          <td className="px-6 py-4 align-top">
                            {shipment.signatureUrl ? (
                              <a 
                                href={shipment.signatureUrl} 
                                target="_blank" 
                                rel="noopener noreferrer" 
                                className="flex items-center gap-1 text-blue-600 hover:text-blue-700 text-sm font-medium"
                              >
                                View
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            ) : (
                              <span className="text-slate-400 text-sm italic">N/A</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}