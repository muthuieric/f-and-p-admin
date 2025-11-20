"use client";

import { useState, useEffect, useMemo } from "react";
import { useApiClient } from "@/lib/api";
import { Shipment, Driver } from "@/types";
import { FilterBar } from "@/components/common/FilterBar";
import { 
  PlusCircle, MoreHorizontal, Loader2, ExternalLink, Package, User, 
  MapPin, Edit2, Trash2, AlertCircle, Truck, Search, FileSignature, CheckCircle2 
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

const getStatusColor = (status: string) => {
  switch (status) {
    case "Delivered": return "bg-green-100 text-green-700 border-green-200";
    case "In Transit": return "bg-blue-100 text-blue-700 border-blue-200";
    case "Pending": return "bg-yellow-100 text-yellow-700 border-yellow-200";
    case "Delayed": return "bg-red-100 text-red-700 border-red-200";
    default: return "bg-gray-100 text-gray-700 border-gray-200";
  }
}

export default function ShipmentsPage() {
  const api = useApiClient();
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [shipmentsLoading, setShipmentsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [filters, setFilters] = useState({
    search: "",
    status: "all",
    dateRange: "all",
    driverId: "all",
  });

  const [formData, setFormData] = useState({ 
    sender: '', senderEmail: '', receiverName: '', receiverPhone: '', 
    destination: '', status: 'Pending', driverId: 'unassigned', signatureUrl: '' 
  });
  
  const [editingShipment, setEditingShipment] = useState<Shipment | null>(null);
  const [isFormDialogOpen, setIsFormDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [shipmentToDelete, setShipmentToDelete] = useState<Shipment | null>(null);

  const fetchData = async () => {
    setShipmentsLoading(true);
    setError(null);
    try {
      const [shipmentsData, driversData] = await Promise.all([
        api.get<Shipment[]>('/shipments/list-all'),
        api.get<Driver[]>('/drivers/list-all')
      ]);
      setShipments(shipmentsData);
      setDrivers(driversData);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setShipmentsLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const filteredShipments = useMemo(() => {
    return shipments.filter((shipment) => {
      const searchLower = filters.search.toLowerCase();
      const matchesSearch = 
        !filters.search || 
        shipment.trackingNumber.toLowerCase().includes(searchLower) ||
        shipment.sender.toLowerCase().includes(searchLower) ||
        shipment.receiverName.toLowerCase().includes(searchLower) ||
        shipment.destination.toLowerCase().includes(searchLower);

      const matchesStatus = filters.status === "all" || shipment.status === filters.status;

      const matchesDriver = filters.driverId === "all" || 
        (filters.driverId === "unassigned" && !shipment.driverId) ||
        shipment.driverId === filters.driverId;

      let matchesDate = true;
      if (filters.dateRange !== "all") {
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

      return matchesSearch && matchesStatus && matchesDriver && matchesDate;
    });
  }, [shipments, filters]);

  useEffect(() => {
    if (editingShipment) {
      setFormData({
        sender: editingShipment.sender,
        senderEmail: editingShipment.senderEmail || '',
        receiverName: editingShipment.receiverName,
        receiverPhone: editingShipment.receiverPhone || '',
        destination: editingShipment.destination,
        status: editingShipment.status,
        driverId: editingShipment.driverId || 'unassigned',
        signatureUrl: editingShipment.signatureUrl || ''
      });
    } else {
      setFormData({ 
        sender: '', senderEmail: '', receiverName: '', receiverPhone: '', 
        destination: '', status: 'Pending', driverId: 'unassigned', signatureUrl: ''
      });
    }
  }, [editingShipment, isFormDialogOpen]);

  const handleSubmit = async () => {
    if (!formData.sender || !formData.receiverName || !formData.destination) {
      alert("Please fill out required fields.");
      return;
    }
    const payload = {
      ...formData,
      driverId: formData.driverId === 'unassigned' ? null : formData.driverId,
    };

    try {
      if (editingShipment) {
        await api.put(`/shipments/${editingShipment.id}`, payload);
      } else {
        await api.post('/shipments', payload);
      }
      setIsFormDialogOpen(false);
      setEditingShipment(null);
      fetchData();
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };

  const confirmDelete = async () => {
    if (!shipmentToDelete) return;
    try {
      await api.delete(`/shipments/${shipmentToDelete.id}`);
      setIsDeleteDialogOpen(false);
      setShipmentToDelete(null);
      fetchData();
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };

  const getDriverName = (driverId: string | null) => {
      const driver = drivers.find(d => d.id === driverId);
      return driver ? driver.name : 'Unassigned';
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString(undefined, {
      year: 'numeric', month: 'short', day: 'numeric'
    });
  };

  return (
    <>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-7xl">
          
          <div className="mb-8">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-3 sm:gap-4">
                <div className="p-3 bg-blue-600 rounded-xl shadow-lg shadow-blue-200">
                  <Package className="h-7 w-7 text-white" />
                </div>
                <div>
                  <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Shipments</h1>
                  <p className="text-slate-500 mt-1 font-medium">
                    Manage and track your deliveries
                  </p>
                </div>
              </div>
              <Button 
                onClick={() => { setEditingShipment(null); setIsFormDialogOpen(true); }} 
                size="lg"
                className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 shadow-lg hover:shadow-xl transition-all"
              >
                <PlusCircle className="mr-2 h-5 w-5" /> 
                New Shipment
              </Button>
            </div>
          </div>

          <FilterBar
            searchValue={filters.search}
            onSearchChange={(val) => setFilters(prev => ({ ...prev, search: val }))}
            searchPlaceholder="Search tracking, sender, receiver..."
            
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
            
            onReset={() => setFilters({ search: "", status: "all", dateRange: "all", driverId: "all" })}
          >
            <Select 
              value={filters.driverId} 
              onValueChange={(val) => setFilters(prev => ({ ...prev, driverId: val }))}
            >
              <SelectTrigger className="w-full sm:w-[160px] h-10 bg-slate-50 border-slate-200">
                <Truck className="mr-2 h-4 w-4 text-slate-500" />
                <SelectValue placeholder="Driver" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Drivers</SelectItem>
                <SelectItem value="unassigned">Unassigned Only</SelectItem>
                {drivers.map(d => (
                  <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FilterBar>

          {shipmentsLoading ? (
            <Card className="border-0 shadow-xl">
              <CardContent className="flex flex-col justify-center items-center py-20">
                <Loader2 className="h-12 w-12 animate-spin text-blue-600 mb-4" />
                <p className="text-slate-600 text-lg font-medium">Loading data...</p>
              </CardContent>
            </Card>
          ) : error ? (
            <Card className="border-0 shadow-xl border-red-200">
              <CardContent className="flex flex-col items-center py-20 px-4">
                <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mb-4">
                  <AlertCircle className="h-10 w-10 text-red-600" />
                </div>
                <h3 className="text-xl font-bold text-red-900 mb-2">System Error</h3>
                <p className="text-red-700 text-center mb-6">{error}</p>
                <Button onClick={fetchData} variant="outline" className="border-red-300 text-red-700">
                  Retry Connection
                </Button>
              </CardContent>
            </Card>
          ) : filteredShipments.length === 0 ? (
            <Card className="border-dashed border-2 border-slate-300 shadow-none bg-slate-50/50">
              <CardContent className="flex flex-col items-center py-20 px-4">
                <div className="w-16 h-16 bg-slate-200 rounded-full flex items-center justify-center mb-4">
                  <Search className="h-8 w-8 text-slate-400" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">No matching shipments</h3>
                <p className="text-slate-500 text-center mb-6 max-w-md">
                  Try adjusting your filters or search terms to find what you're looking for.
                </p>
                {shipments.length === 0 && (
                  <Button onClick={() => setIsFormDialogOpen(true)}>
                    Create New Shipment
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Mobile Cards View */}
              <div className="lg:hidden space-y-4">
                {filteredShipments.map((shipment) => (
                  <Card key={shipment.id} className="border-0 shadow-sm hover:shadow-md transition-all">
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <div className="flex items-center gap-2 mb-2">
                            <Package className="h-5 w-5 text-blue-600" />
                            <h3 className="font-bold text-slate-900 font-mono">{shipment.trackingNumber}</h3>
                          </div>
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${getStatusColor(shipment.status)}`}>
                            {shipment.status}
                          </span>
                        </div>
                      </div>
                      
                      <div className="space-y-3 mb-4 text-sm">
                        <div className="grid grid-cols-[24px_1fr] items-center">
                          <User className="h-4 w-4 text-slate-400" />
                          <span className="truncate font-medium text-slate-700">{shipment.receiverName}</span>
                        </div>
                        <div className="grid grid-cols-[24px_1fr] items-start">
                          <MapPin className="h-4 w-4 text-slate-400 mt-0.5" />
                          <span className="text-slate-600 line-clamp-2">{shipment.destination}</span>
                        </div>
                        <div className="grid grid-cols-[24px_1fr] items-center">
                          <Truck className="h-4 w-4 text-slate-400" />
                          <span className="text-slate-600">{getDriverName(shipment.driverId)}</span>
                        </div>
                        {shipment.status === "Delivered" && (
                          <div className="grid grid-cols-[24px_1fr] items-center text-green-700">
                            <CheckCircle2 className="h-4 w-4 text-green-600" />
                            <span className="font-medium">Delivered: {formatDate(shipment.updatedAt)}</span>
                          </div>
                        )}
                         {shipment.signatureUrl && (
                          <div className="grid grid-cols-[24px_1fr] items-center pt-1">
                            <FileSignature className="h-4 w-4 text-blue-600" />
                            <a href={shipment.signatureUrl} target="_blank" rel="noreferrer" className="text-blue-600 underline text-xs">
                              View Proof of Delivery
                            </a>
                          </div>
                        )}
                      </div>

                      <div className="flex gap-2 pt-3 border-t mt-4">
                        <Button 
                          variant="outline" size="sm" className="flex-1"
                          onClick={() => { setEditingShipment(shipment); setIsFormDialogOpen(true); }}
                        >
                          <Edit2 className="h-4 w-4 mr-1.5" /> Edit
                        </Button>
                        <Button 
                          variant="outline" size="sm" className="flex-1 text-red-600 hover:bg-red-50 border-red-200"
                          onClick={() => { setShipmentToDelete(shipment); setIsDeleteDialogOpen(true); }}
                        >
                          <Trash2 className="h-4 w-4 mr-1.5" /> Delete
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Desktop Table View */}
              <Card className="hidden lg:block border-0 shadow-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        <th className="px-6 py-4">Tracking</th>
                        <th className="px-6 py-4">Status</th>
                        <th className="px-6 py-4">Details</th>
                        <th className="px-6 py-4">Destination</th>
                        <th className="px-6 py-4">Driver</th>
                        <th className="px-6 py-4">Dates</th>
                        <th className="px-6 py-4">POD</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {filteredShipments.map((shipment) => (
                        <tr key={shipment.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-6 py-4">
                            <div className="font-mono font-medium text-slate-900">{shipment.trackingNumber}</div>
                          </td>
                          <td className="px-6 py-4">
                            <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${getStatusColor(shipment.status)}`}>
                              {shipment.status}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex flex-col max-w-[180px]">
                              <span className="text-sm font-medium text-slate-900 truncate" title={shipment.receiverName}>
                                {shipment.receiverName}
                              </span>
                              <span className="text-xs text-slate-500">
                                From: {shipment.sender}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span className="text-sm text-slate-600 line-clamp-1" title={shipment.destination}>
                              {shipment.destination}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2">
                              {shipment.driverId ? (
                                <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center text-blue-700 text-xs font-bold">
                                  {getDriverName(shipment.driverId).charAt(0)}
                                </div>
                              ) : (
                                <div className="w-6 h-6 bg-slate-100 rounded-full flex items-center justify-center text-slate-400">
                                  <User className="h-3 w-3" />
                                </div>
                              )}
                              <span className="text-sm text-slate-700">{getDriverName(shipment.driverId)}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex flex-col gap-1">
                             <span className="text-xs text-slate-500">
                                Created: {formatDate(shipment.createdAt)}
                             </span>
                             {shipment.status === 'Delivered' && (
                               <span className="text-xs font-medium text-green-600">
                                  Delivered: {formatDate(shipment.updatedAt)}
                               </span>
                             )}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            {shipment.signatureUrl ? (
                              <Button variant="outline" size="sm" className="h-7 text-xs gap-1" asChild>
                                <a href={shipment.signatureUrl} target="_blank" rel="noreferrer">
                                  <FileSignature className="h-3 w-3" /> View
                                </a>
                              </Button>
                            ) : (
                              <span className="text-slate-300 text-xs">-</span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                <DropdownMenuItem onClick={() => { setEditingShipment(shipment); setIsFormDialogOpen(true); }}>
                                  <Edit2 className="mr-2 h-4 w-4" /> Edit
                                </DropdownMenuItem>
                                {shipment.signatureUrl && (
                                  <DropdownMenuItem asChild>
                                    <a href={shipment.signatureUrl} target="_blank" rel="noreferrer">
                                      <ExternalLink className="mr-2 h-4 w-4" /> View Proof
                                    </a>
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem 
                                  onClick={() => { setShipmentToDelete(shipment); setIsDeleteDialogOpen(true); }}
                                  className="text-red-600 focus:text-red-600"
                                >
                                  <Trash2 className="mr-2 h-4 w-4" /> Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          )}
        </div>
      </div>

      <Dialog open={isFormDialogOpen} onOpenChange={setIsFormDialogOpen}>
        <DialogContent className="sm:max-w-[550px] rounded-2xl">
          <DialogHeader>
            <DialogTitle>{editingShipment ? 'Edit Shipment' : 'New Shipment'}</DialogTitle>
            <DialogDescription>
              Enter the delivery details below.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="sender">Sender Name</Label>
                <Input id="sender" value={formData.sender} onChange={(e) => setFormData({...formData, sender: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="senderEmail">Sender Email</Label>
                <Input id="senderEmail" type="email" value={formData.senderEmail} onChange={(e) => setFormData({...formData, senderEmail: e.target.value})} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="receiverName">Receiver Name</Label>
                <Input id="receiverName" value={formData.receiverName} onChange={(e) => setFormData({...formData, receiverName: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="receiverPhone">Receiver Phone</Label>
                <Input id="receiverPhone" value={formData.receiverPhone} onChange={(e) => setFormData({...formData, receiverPhone: e.target.value})} />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="destination">Destination Address</Label>
              <Input id="destination" value={formData.destination} onChange={(e) => setFormData({...formData, destination: e.target.value})} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={formData.status} onValueChange={(val) => setFormData({...formData, status: val as any})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Pending">Pending</SelectItem>
                    <SelectItem value="In Transit">In Transit</SelectItem>
                    <SelectItem value="Delivered">Delivered</SelectItem>
                    <SelectItem value="Delayed">Delayed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Assign Driver</Label>
                <Select value={formData.driverId || "unassigned"} onValueChange={(val) => setFormData({...formData, driverId: val})}>
                  <SelectTrigger><SelectValue placeholder="Select driver" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                    {drivers.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            {/* POD Input Field */}
            <div className="space-y-2">
              <Label htmlFor="signatureUrl" className="flex items-center gap-2">
                 <FileSignature className="h-4 w-4 text-slate-500" />
                 Proof of Delivery URL (POD)
              </Label>
              <Input 
                id="signatureUrl" 
                value={formData.signatureUrl || ''} 
                onChange={(e) => setFormData({...formData, signatureUrl: e.target.value})} 
                placeholder="https://..."
              />
            </div>

          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsFormDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} className="bg-blue-600 hover:bg-blue-700">Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Shipment?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove tracking number {shipmentToDelete?.trackingNumber}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-red-600 hover:bg-red-700">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}