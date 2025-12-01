"use client";

import { useState, useEffect, useMemo } from "react";
import { useApiClient } from "@/lib/api";
import { Shipment, Driver } from "@/types";
import { FilterBar } from "@/components/common/FilterBar";
import { printShippingLabel } from "@/lib/print-label"; // Import the generator
import { 
  PlusCircle, MoreHorizontal, Loader2, Package, User, 
  MapPin, Edit2, Trash2, Truck, Eye, CreditCard, Info, Printer 
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import QRCode from "react-qr-code";

const getStatusColor = (status: string) => {
  switch (status) {
    case "Delivered": return "bg-green-100 text-green-700 border-green-200";
    case "In Transit": return "bg-blue-100 text-blue-700 border-blue-200";
    case "Collected": return "bg-indigo-100 text-indigo-700 border-indigo-200";
    case "Warehouse": return "bg-purple-100 text-purple-700 border-purple-200";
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

  const [formData, setFormData] = useState<Partial<Shipment>>({});
  
  const [editingShipment, setEditingShipment] = useState<Shipment | null>(null);
  const [viewingShipment, setViewingShipment] = useState<Shipment | null>(null);
  
  const [isFormDialogOpen, setIsFormDialogOpen] = useState(false);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [shipmentToDelete, setShipmentToDelete] = useState<Shipment | null>(null);

  const fetchData = async () => {
    setShipmentsLoading(true);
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
        (shipment.senderName || "").toLowerCase().includes(searchLower) ||
        (shipment.senderPhone || "").includes(searchLower) ||
        shipment.receiverName.toLowerCase().includes(searchLower);

      const matchesStatus = filters.status === "all" || shipment.status === filters.status;
      const matchesDriver = filters.driverId === "all" || 
        (filters.driverId === "unassigned" && !shipment.driverId) ||
        shipment.driverId === filters.driverId;

      let matchesDate = true;
      if (filters.dateRange !== "all") {
        const date = new Date(shipment.createdAt);
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        
        if (filters.dateRange === "today") {
          matchesDate = date >= startOfToday;
        }
      }

      return matchesSearch && matchesStatus && matchesDriver && matchesDate;
    });
  }, [shipments, filters]);

  const openEditModal = (shipment?: Shipment) => {
    setEditingShipment(shipment || null);
    setFormData(shipment ? {
      ...shipment,
      senderName: shipment.senderName || shipment.sender,
      paymentMethod: shipment.paymentMethod || 'Prepaid'
    } : { 
      status: 'Pending', 
      paymentMethod: 'Prepaid',
      packageType: 'Parcel' 
    });
    setIsFormDialogOpen(true);
  };

  const openViewModal = (shipment: Shipment) => {
    setViewingShipment(shipment);
    setIsViewDialogOpen(true);
  };

  const handleSubmit = async () => {
    try {
      if (editingShipment) {
        await api.put(`/shipments/${editingShipment.id}`, formData);
      } else {
        await api.post('/shipments', formData);
      }
      setIsFormDialogOpen(false);
      fetchData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const confirmDelete = async () => {
    if (!shipmentToDelete) return;
    try {
      await api.delete(`/shipments/${shipmentToDelete.id}`);
      setIsDeleteDialogOpen(false);
      fetchData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const formatDate = (date: string) => new Date(date).toLocaleDateString() + ' ' + new Date(date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});

  const getDriverName = (id?: string | null) => drivers.find(d => d.id === id)?.name || "Unassigned";

  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="p-2 sm:p-3 bg-blue-600 rounded-xl shadow-lg">
              <Package className="h-6 w-6 sm:h-7 sm:w-7 text-white" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Shipments</h1>
              <p className="text-sm sm:text-base text-slate-600">Manage your orders</p>
            </div>
          </div>
          <Button onClick={() => openEditModal()} className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 shadow-lg transition-all">
            <PlusCircle className="mr-2 h-5 w-5" /> New Shipment
          </Button>
        </div>

        <FilterBar
          searchValue={filters.search}
          onSearchChange={(val) => setFilters(prev => ({ ...prev, search: val }))}
          searchPlaceholder="Search tracking, sender..."
          statusValue={filters.status}
          onStatusChange={(val) => setFilters(prev => ({ ...prev, status: val }))}
          statusOptions={[
            { label: "Pending", value: "Pending" },
            { label: "Collected", value: "Collected" },
            { label: "Warehouse", value: "Warehouse" },
            { label: "In Transit", value: "In Transit" },
            { label: "Delivered", value: "Delivered" },
            { label: "Delayed", value: "Delayed" }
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
              <SelectItem value="unassigned">Unassigned</SelectItem>
              {drivers.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </FilterBar>

        {shipmentsLoading ? (
          <div className="flex justify-center py-20"><Loader2 className="animate-spin h-10 w-10 text-blue-600" /></div>
        ) : (
          <>
            <div className="lg:hidden space-y-4">
              {filteredShipments.map((s) => (
                <Card key={s.id} className="border-0 shadow-md">
                  <CardContent className="p-5">
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex items-center gap-3">
                        <div className="bg-blue-100 p-2 rounded-full text-blue-600">
                          <Package className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="font-bold text-slate-900">{s.trackingNumber}</div>
                          <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${getStatusColor(s.status)}`}>
                            {s.status}
                          </span>
                        </div>
                      </div>
                      
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 -mr-2"><MoreHorizontal className="h-5 w-5 text-slate-400"/></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openViewModal(s)}><Eye className="mr-2 h-4 w-4"/> View Details</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openEditModal(s)}><Edit2 className="mr-2 h-4 w-4"/> Edit</DropdownMenuItem>
                          <DropdownMenuItem className="text-red-600" onClick={() => { setShipmentToDelete(s); setIsDeleteDialogOpen(true); }}><Trash2 className="mr-2 h-4 w-4"/> Delete</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    <div className="space-y-2 text-sm">
                      <div className="flex gap-2">
                        <User className="h-4 w-4 text-slate-400 shrink-0" />
                        <span className="truncate text-slate-700">From: {s.senderName || s.sender}</span>
                      </div>
                      <div className="flex gap-2">
                        <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                        <span className="truncate text-slate-700">To: {s.destination}</span>
                      </div>
                      <div className="flex gap-2">
                        <Truck className="h-4 w-4 text-slate-400 shrink-0" />
                        <span className="text-slate-700">{getDriverName(s.driverId)}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card className="border-0 shadow-xl overflow-hidden hidden lg:block">
              <table className="w-full">
                <thead className="bg-slate-50 border-b text-left text-xs font-bold text-slate-500 uppercase">
                  <tr>
                    <th className="px-6 py-4">Tracking</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Sender</th>
                    <th className="px-6 py-4">Receiver</th>
                    <th className="px-6 py-4">Driver</th>
                    <th className="px-6 py-4">Dates</th>
                    <th className="px-6 py-4">POD</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y bg-white">
                  {filteredShipments.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="px-6 py-4 font-mono font-bold text-slate-900">{s.trackingNumber}</td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-1 rounded text-xs font-bold border ${getStatusColor(s.status)}`}>{s.status}</span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm font-medium">{s.senderName || s.sender}</div>
                        <div className="text-xs text-slate-500 w-24 truncate">{s.senderPhone}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm font-medium">{s.receiverName}</div>
                        <div className="text-xs text-slate-500 w-24 truncate">{s.destination}</div>
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600">
                        {getDriverName(s.driverId)}
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-500">
                        <div><span className="font-bold">C:</span> {new Date(s.createdAt).toLocaleDateString()}</div>
                        <div><span className="font-bold">U:</span> {new Date(s.updatedAt).toLocaleDateString()}</div>
                      </td>
                      <td className="px-6 py-4">
                        {s.signatureUrl ? (
                          <a href={s.signatureUrl} target="_blank" className="text-blue-600 hover:underline flex items-center gap-1 text-xs">
                            <FileSignature className="h-3 w-3" /> View
                          </a>
                        ) : <span className="text-slate-300">-</span>}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon" title="View Details" onClick={() => openViewModal(s)}>
                            <Eye className="h-4 w-4 text-blue-600" />
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4"/></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => openEditModal(s)}><Edit2 className="mr-2 h-4 w-4"/> Edit</DropdownMenuItem>
                              <DropdownMenuItem className="text-red-600" onClick={() => { setShipmentToDelete(s); setIsDeleteDialogOpen(true); }}><Trash2 className="mr-2 h-4 w-4"/> Delete</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </>
        )}
      </div>

      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex justify-between items-center pr-8">
              <span>Shipment Details</span>
              <span className={`text-sm px-3 py-1 rounded-full border ${getStatusColor(viewingShipment?.status || '')}`}>
                {viewingShipment?.status}
              </span>
            </DialogTitle>
          </DialogHeader>
          {viewingShipment && (
            <div className="space-y-6 py-2">
              
              {/* QR Code Section */}
              <div className="flex flex-col items-center justify-center p-4 bg-white border-2 border-dashed border-slate-200 rounded-xl">
                <div style={{ height: "auto", margin: "0 auto", maxWidth: 128, width: "100%" }}>
                  <QRCode
                    size={256}
                    style={{ height: "auto", maxWidth: "100%", width: "100%" }}
                    value={viewingShipment.trackingNumber}
                    viewBox={`0 0 256 256`}
                  />
                </div>
                <p className="mt-2 text-xs font-mono text-slate-500 font-bold tracking-widest">{viewingShipment.trackingNumber}</p>
                <p className="text-[10px] text-slate-400">Scan to update status</p>
              </div>

              <div className="bg-slate-100 p-4 rounded-lg flex justify-between items-center">
                <div>
                  <div className="text-xs text-slate-500 uppercase font-bold">Tracking Number</div>
                  <div className="text-xl font-mono font-bold text-slate-900">{viewingShipment.trackingNumber}</div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-500 uppercase font-bold">Date Created</div>
                  <div className="text-sm font-medium">{formatDate(viewingShipment.createdAt)}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6 relative">
                <div className="absolute left-1/2 top-0 bottom-0 w-px bg-slate-200"></div>
                
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-blue-600 font-semibold">
                    <User className="h-4 w-4" /> Sender
                  </div>
                  <div className="text-sm space-y-1">
                    <p className="font-medium text-slate-900">{viewingShipment.senderName || viewingShipment.sender}</p>
                    <p className="text-slate-500">{viewingShipment.senderPhone || "No Phone"}</p>
                    <p className="text-slate-700 bg-slate-50 p-2 rounded">{viewingShipment.pickupAddress || "No Address"}</p>
                  </div>
                </div>

                <div className="space-y-3 pl-4">
                  <div className="flex items-center gap-2 text-green-600 font-semibold">
                    <MapPin className="h-4 w-4" /> Receiver
                  </div>
                  <div className="text-sm space-y-1">
                    <p className="font-medium text-slate-900">{viewingShipment.receiverName}</p>
                    <p className="text-slate-500">{viewingShipment.receiverPhone || "No Phone"}</p>
                    <p className="text-slate-700 bg-slate-50 p-2 rounded">{viewingShipment.destination}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-4 border-t">
                <div>
                  <div className="text-xs text-slate-500 uppercase font-bold mb-1 flex items-center gap-1"><Package className="h-3 w-3"/> Package</div>
                  <p className="text-sm font-medium">{viewingShipment.packageType || "N/A"} {viewingShipment.weight ? `(${viewingShipment.weight})` : ''}</p>
                </div>
                <div>
                  <div className="text-xs text-slate-500 uppercase font-bold mb-1 flex items-center gap-1"><CreditCard className="h-3 w-3"/> Payment</div>
                  <p className="text-sm font-medium">{viewingShipment.paymentMethod || "Prepaid"}</p>
                </div>
              </div>

              {viewingShipment.specialInstructions && (
                <div className="bg-yellow-50 p-3 rounded-lg border border-yellow-100">
                  <div className="text-xs text-yellow-700 font-bold mb-1 flex items-center gap-1"><Info className="h-3 w-3"/> Instructions</div>
                  <p className="text-sm text-yellow-800">{viewingShipment.specialInstructions}</p>
                </div>
              )}

              {/* Driver Info */}
              <div className="pt-2 border-t flex justify-between items-center">
                <div className="text-sm">
                  <span className="text-slate-500">Assigned Driver: </span>
                  <span className="font-medium text-slate-900">{drivers.find(d => d.id === viewingShipment.driverId)?.name || 'Unassigned'}</span>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => printShippingLabel(viewingShipment)}>
                    <Printer className="h-4 w-4 mr-2" /> Print Label
                  </Button>
                  {viewingShipment.signatureUrl && (
                    <Button variant="outline" size="sm" asChild>
                      <a href={viewingShipment.signatureUrl} target="_blank">View POD</a>
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* EDIT / CREATE DIALOG */}
      <Dialog open={isFormDialogOpen} onOpenChange={setIsFormDialogOpen}>
        <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto rounded-2xl">
          <DialogHeader className="space-y-3 pb-4 border-b">
            <div className="mx-auto p-3 bg-blue-100 rounded-full w-fit">
              <Package className="h-6 w-6 text-blue-600" />
            </div>
            <DialogTitle className="text-xl sm:text-2xl text-center">
              {editingShipment ? 'Edit Shipment' : 'New Shipment'}
            </DialogTitle>
            <DialogDescription className="text-center text-sm sm:text-base">
              {editingShipment ? 'Update delivery details.' : 'Create a new shipment order.'}
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid gap-6 py-4">
            
            {/* Sender Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="col-span-1 md:col-span-2 flex items-center gap-2 text-blue-600 font-semibold border-b pb-2">
                <User className="h-4 w-4" /> Sender Details
              </div>
              <div className="space-y-2">
                <Label>Sender Name</Label>
                <Input value={formData.senderName || ''} onChange={e => setFormData({...formData, senderName: e.target.value})} className="h-10" />
              </div>
              <div className="space-y-2">
                <Label>Sender Phone</Label>
                <Input value={formData.senderPhone || ''} onChange={e => setFormData({...formData, senderPhone: e.target.value})} className="h-10" />
              </div>
              <div className="col-span-1 md:col-span-2 space-y-2">
                <Label>Pickup Address</Label>
                <Input value={formData.pickupAddress || ''} onChange={e => setFormData({...formData, pickupAddress: e.target.value})} className="h-10" />
              </div>
            </div>

            {/* Receiver Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="col-span-1 md:col-span-2 flex items-center gap-2 text-green-600 font-semibold border-b pb-2">
                <MapPin className="h-4 w-4" /> Receiver Details
              </div>
              <div className="space-y-2">
                <Label>Receiver Name</Label>
                <Input value={formData.receiverName || ''} onChange={e => setFormData({...formData, receiverName: e.target.value})} className="h-10" />
              </div>
              <div className="space-y-2">
                <Label>Receiver Phone</Label>
                <Input value={formData.receiverPhone || ''} onChange={e => setFormData({...formData, receiverPhone: e.target.value})} className="h-10" />
              </div>
              <div className="col-span-1 md:col-span-2 space-y-2">
                <Label>Destination</Label>
                <Input value={formData.destination || ''} onChange={e => setFormData({...formData, destination: e.target.value})} className="h-10" />
              </div>
            </div>

            {/* Logistics Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-100">
              <div className="col-span-1 md:col-span-2 flex items-center gap-2 text-purple-600 font-semibold border-b pb-2 mb-2">
                <Truck className="h-4 w-4" /> Logistics & Payment
              </div>
              <div className="space-y-2">
                <Label>Assign Driver</Label>
                <Select value={formData.driverId || "unassigned"} onValueChange={v => setFormData({...formData, driverId: v === 'unassigned' ? null : v})}>
                  <SelectTrigger className="h-10 bg-white"><SelectValue placeholder="Select Driver"/></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                    {drivers.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={formData.status} onValueChange={v => setFormData({...formData, status: v as any})}>
                  <SelectTrigger className="h-10 bg-white"><SelectValue/></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Pending">Pending</SelectItem>
                    <SelectItem value="Collected">Collected</SelectItem>
                    <SelectItem value="Warehouse">Warehouse</SelectItem>
                    <SelectItem value="In Transit">In Transit</SelectItem>
                    <SelectItem value="Delivered">Delivered</SelectItem>
                    <SelectItem value="Delayed">Delayed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Payment Method</Label>
                <Select value={formData.paymentMethod} onValueChange={v => setFormData({...formData, paymentMethod: v as any})}>
                  <SelectTrigger className="h-10 bg-white"><SelectValue/></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Prepaid">Prepaid</SelectItem>
                    <SelectItem value="COD">Cash on Delivery</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Package Type</Label>
                <Input value={formData.packageType || ''} onChange={e => setFormData({...formData, packageType: e.target.value})} className="h-10 bg-white" />
              </div>
              <div className="col-span-1 md:col-span-2 space-y-2">
                <Label>Instructions</Label>
                <Textarea value={formData.specialInstructions || ''} onChange={e => setFormData({...formData, specialInstructions: e.target.value})} className="bg-white min-h-[80px]" />
              </div>
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setIsFormDialogOpen(false)} className="w-full sm:w-auto h-11">Cancel</Button>
            <Button onClick={handleSubmit} className="w-full sm:w-auto h-11 bg-blue-600 hover:bg-blue-700">Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete Shipment?</AlertDialogTitle></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-red-600">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}