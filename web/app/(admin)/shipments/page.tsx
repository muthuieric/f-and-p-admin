"use client";

import { useState, useEffect, useMemo } from "react";
import { useApiClient } from "@/lib/api";
import { Shipment, Driver } from "@/types";
import { FilterBar } from "@/components/common/FilterBar";
import { printShippingLabel } from "@/lib/print-label";
import { 
  PlusCircle, MoreHorizontal, Loader2, Package, User, 
  MapPin, Edit2, Trash2, Truck, Eye, CreditCard, Info, Printer, 
  FileSignature, Search, Phone, AlertTriangle, Map as MapIcon,
  Box, Weight, FileText, CheckCircle2, Calendar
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
    case "Failed": return "bg-red-100 text-red-700 border-red-200";
    default: return "bg-gray-100 text-gray-700 border-gray-200";
  }
};

const getPaymentStatusColor = (status: string) => {
  switch (status) {
    case "Paid": return "bg-emerald-100 text-emerald-700 border-emerald-200";
    case "Failed": return "bg-red-100 text-red-700 border-red-200";
    case "Pending": return "bg-amber-100 text-amber-700 border-amber-200";
    default: return "bg-slate-100 text-slate-700 border-slate-200";
  }
};

const ShipmentsPage = () => {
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
        if (filters.dateRange === "today") matchesDate = date >= startOfToday;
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
            { label: "Failed", value: "Failed" }
          ]}
          enableDateFilter={true}
          dateRangeValue={filters.dateRange}
          onDateRangeChange={(val) => setFilters(prev => ({ ...prev, dateRange: val }))}
          resultCount={filteredShipments.length}
          onReset={() => setFilters({ search: "", status: "all", dateRange: "all", driverId: "all" })}
        >
          <Select value={filters.driverId} onValueChange={(val) => setFilters(prev => ({ ...prev, driverId: val }))}>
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
                          <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${getStatusColor(s.status)}`}>{s.status}</span>
                          {/* Mobile View: Failure Reason */}
                          {s.status === 'Failed' && s.failureReason && (
                            <div className="text-xs text-red-600 mt-1 flex items-center gap-1 font-medium">
                                <AlertTriangle className="h-3 w-3" /> {s.failureReason}
                            </div>
                          )}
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
                      <div className="flex gap-2"><User className="h-4 w-4 text-slate-400 shrink-0" /><span className="truncate text-slate-700">From: {s.senderName || s.sender}</span></div>
                      <div className="flex gap-2"><MapPin className="h-4 w-4 text-slate-400 shrink-0" /><span className="truncate text-slate-700">To: {s.destination}</span></div>
                      <div className="flex gap-2 justify-between">
                        <div className="flex gap-2 items-center"><Truck className="h-4 w-4 text-slate-400 shrink-0" /><span className="text-slate-700">{getDriverName(s.driverId)}</span></div>
                        <span className={`text-xs px-2 py-0.5 rounded border ${getPaymentStatusColor(s.paymentStatus || 'Pending')}`}>
                          {s.paymentStatus || 'Pending'}
                        </span>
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
                    {/* Replaced Dates with Payment */}
                    <th className="px-6 py-4">Payment</th>
                    <th className="px-6 py-4">POD</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y bg-white">
                  {filteredShipments.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="px-6 py-4 font-mono font-bold text-slate-900">{s.trackingNumber}</td>
                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${getStatusColor(s.status)}`}>{s.status}</span>
                        {s.status === 'Failed' && s.failureReason && (
                            <div className="text-[10px] text-red-600 mt-1 font-medium flex items-center gap-1 max-w-[120px] leading-tight">
                                <AlertTriangle className="h-3 w-3 shrink-0" /> {s.failureReason}
                            </div>
                        )}
                      </td>
                      <td className="px-6 py-4"><div className="text-sm font-medium">{s.senderName || s.sender}</div><div className="text-xs text-slate-500 w-24 truncate">{s.senderPhone}</div></td>
                      <td className="px-6 py-4"><div className="text-sm font-medium">{s.receiverName}</div><div className="text-xs text-slate-500 w-24 truncate">{s.destination}</div></td>
                      <td className="px-6 py-4 text-sm text-slate-600">{getDriverName(s.driverId)}</td>
                      
                      {/* Payment Column */}
                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${getPaymentStatusColor(s.paymentStatus || 'Pending')}`}>
                          {s.paymentStatus || 'Pending'}
                        </span>
                      </td>

                      <td className="px-6 py-4">{s.signatureUrl ? <a href={s.signatureUrl} target="_blank" className="text-blue-600 hover:underline flex items-center gap-1 text-xs"><FileSignature className="h-3 w-3" /> View</a> : <span className="text-slate-300">-</span>}</td>
                      <td className="px-6 py-4 text-right"><div className="flex justify-end gap-1"><Button variant="ghost" size="icon" onClick={() => openViewModal(s)}><Eye className="h-4 w-4 text-blue-600" /></Button><DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4"/></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onClick={() => openEditModal(s)}><Edit2 className="mr-2 h-4 w-4"/> Edit</DropdownMenuItem><DropdownMenuItem className="text-red-600" onClick={() => { setShipmentToDelete(s); setIsDeleteDialogOpen(true); }}><Trash2 className="mr-2 h-4 w-4"/> Delete</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div></td>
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
              <span className={`text-sm px-3 py-1 rounded-full border ${getStatusColor(viewingShipment?.status || '')}`}>{viewingShipment?.status}</span>
            </DialogTitle>
          </DialogHeader>
          {viewingShipment && (
            <div className="space-y-6 py-2">
              {viewingShipment.status === 'Failed' && viewingShipment.failureReason && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex gap-3 items-start animate-in fade-in zoom-in-95 duration-200">
                    <div className="bg-red-100 p-2 rounded-full">
                        <AlertTriangle className="h-5 w-5 text-red-600" />
                    </div>
                    <div>
                        <h4 className="text-sm font-bold text-red-900">Delivery Failed</h4>
                        <p className="text-sm text-red-700 mt-0.5">{viewingShipment.failureReason}</p>
                    </div>
                </div>
              )}

              <div className="flex flex-col items-center justify-center p-4 bg-white border-2 border-dashed border-slate-200 rounded-xl">
                <div style={{ height: "auto", margin: "0 auto", maxWidth: 128, width: "100%" }}>
                  <QRCode size={256} style={{ height: "auto", maxWidth: "100%", width: "100%" }} value={viewingShipment.trackingNumber} viewBox={`0 0 256 256`} />
                </div>
                <p className="mt-2 text-xs font-mono text-slate-500 font-bold tracking-widest">{viewingShipment.trackingNumber}</p>
                <div className="flex items-center gap-1 mt-1 text-[10px] text-slate-400">
                  <Calendar className="h-3 w-3" />
                  <span>Created: {new Date(viewingShipment.createdAt).toLocaleString()}</span>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-6 relative">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-blue-600 font-semibold"><User className="h-4 w-4" /> Sender</div>
                  <div className="text-sm space-y-1"><p className="font-medium text-slate-900">{viewingShipment.senderName || viewingShipment.sender}</p><p className="text-slate-500">{viewingShipment.senderPhone || "No Phone"}</p><p className="text-slate-700 bg-slate-50 p-2 rounded">{viewingShipment.pickupAddress || "No Address"}</p></div>
                </div>
                <div className="space-y-3 pl-4 border-l">
                  <div className="flex items-center gap-2 text-green-600 font-semibold"><MapPin className="h-4 w-4" /> Receiver</div>
                  <div className="text-sm space-y-1"><p className="font-medium text-slate-900">{viewingShipment.receiverName}</p><p className="text-slate-500">{viewingShipment.receiverPhone || "No Phone"}</p><p className="text-slate-700 bg-slate-50 p-2 rounded">{viewingShipment.destination}</p></div>
                </div>
              </div>

                <div className="bg-slate-50 p-4 rounded-lg border border-slate-100">
                <div className="flex items-center gap-2 text-purple-600 font-semibold mb-3">
                  <Package className="h-4 w-4" /> Package & Payment
                </div>
                <div className="grid grid-cols-2 gap-y-4 gap-x-6 text-sm">
                  <div>
                    <span className="flex items-center gap-1 text-slate-500 text-xs mb-0.5"><Box className="h-3 w-3" /> Type</span>
                    <span className="font-medium text-slate-900">{viewingShipment.packageType || 'Standard'}</span>
                  </div>
                  <div>
                    <span className="flex items-center gap-1 text-slate-500 text-xs mb-0.5"><Weight className="h-3 w-3" /> Weight</span>
                    <span className="font-medium text-slate-900">{viewingShipment.weight || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="flex items-center gap-1 text-slate-500 text-xs mb-0.5"><CreditCard className="h-3 w-3" /> Method</span>
                    <span className="font-medium text-slate-900">{viewingShipment.paymentMethod}</span>
                  </div>
                  <div>
                    <span className="flex items-center gap-1 text-slate-500 text-xs mb-0.5"><CheckCircle2 className="h-3 w-3" /> Payment</span>
                    <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold border ${getPaymentStatusColor(viewingShipment.paymentStatus || 'Pending')}`}>
                      {viewingShipment.paymentStatus || 'Pending'}
                    </span>
                  </div>
                  {viewingShipment.specialInstructions && (
                    <div className="col-span-2 pt-2 border-t border-slate-200 mt-1">
                      <span className="flex items-center gap-1 text-slate-500 text-xs mb-1"><FileText className="h-3 w-3" /> Instructions</span>
                      <p className="text-slate-700 italic bg-white p-2 rounded border border-slate-200 text-xs">
                        "{viewingShipment.specialInstructions}"
                      </p>
                    </div>
                  )}
                </div>
              </div>
              
              <div className="pt-2 border-t flex justify-between items-center">
                 <div className="text-sm"><span className="text-slate-500">Assigned Driver: </span><span className="font-medium text-slate-900">{drivers.find(d => d.id === viewingShipment.driverId)?.name || 'Unassigned'}</span></div>
                 <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => printShippingLabel(viewingShipment)}><Printer className="h-4 w-4 mr-2" /> Print Label</Button>
                    {viewingShipment.signatureUrl && <Button variant="outline" size="sm" asChild><a href={viewingShipment.signatureUrl} target="_blank">View POD</a></Button>}
                 </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={isFormDialogOpen} onOpenChange={setIsFormDialogOpen}>
        <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto rounded-2xl">
          <DialogHeader className="space-y-3 pb-4 border-b">
            <div className="mx-auto p-3 bg-blue-100 rounded-full w-fit"><Package className="h-6 w-6 text-blue-600" /></div>
            <DialogTitle className="text-xl sm:text-2xl text-center">{editingShipment ? 'Edit Shipment' : 'New Shipment'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-6 py-4">
             <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2"><Label>Sender Name</Label><Input value={formData.senderName || ''} onChange={e => setFormData({...formData, senderName: e.target.value})} /></div>
                <div className="space-y-2"><Label>Sender Phone</Label><Input value={formData.senderPhone || ''} onChange={e => setFormData({...formData, senderPhone: e.target.value})} /></div>
             </div>
             <div className="space-y-2"><Label>Pickup Address</Label><Input value={formData.pickupAddress || ''} onChange={e => setFormData({...formData, pickupAddress: e.target.value})} /></div>
             
             <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2 pt-2 border-t">
                <div className="space-y-2"><Label>Receiver Name</Label><Input value={formData.receiverName || ''} onChange={e => setFormData({...formData, receiverName: e.target.value})} /></div>
                <div className="space-y-2"><Label>Receiver Phone</Label><Input value={formData.receiverPhone || ''} onChange={e => setFormData({...formData, receiverPhone: e.target.value})} /></div>
             </div>
             <div className="space-y-2"><Label>Destination</Label><Input value={formData.destination || ''} onChange={e => setFormData({...formData, destination: e.target.value})} /></div>

             <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2 pt-2 border-t bg-slate-50 p-3 rounded">
                <div className="space-y-2"><Label>Driver</Label><Select value={formData.driverId || "unassigned"} onValueChange={v => setFormData({...formData, driverId: v === 'unassigned' ? null : v})}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="unassigned">Unassigned</SelectItem>{drivers.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent></Select></div>
                <div className="space-y-2"><Label>Status</Label><Select value={formData.status} onValueChange={v => setFormData({...formData, status: v as any})}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="Pending">Pending</SelectItem><SelectItem value="Collected">Collected</SelectItem><SelectItem value="In Transit">In Transit</SelectItem><SelectItem value="Delivered">Delivered</SelectItem></SelectContent></Select></div>
                {/* FIX: Ensure paymentMethod uses '?? undefined' to handle nulls */}
                <div className="space-y-2"><Label>Payment</Label><Select value={formData.paymentMethod ?? undefined} onValueChange={v => setFormData({...formData, paymentMethod: v as any})}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="Prepaid">Prepaid</SelectItem><SelectItem value="COD">Cash on Delivery</SelectItem></SelectContent></Select></div>
             </div>
          </div>
          <DialogFooter><Button onClick={handleSubmit}>Save Changes</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete Shipment?</AlertDialogTitle></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={confirmDelete} className="bg-red-600">Delete</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default ShipmentsPage;