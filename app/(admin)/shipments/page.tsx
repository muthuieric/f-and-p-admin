"use client";

import { useState, useEffect, useMemo } from "react";
import { useApiClient } from "@/lib/api";
import { Shipment, Driver } from "@/types";
import { FilterBar } from "@/components/common/FilterBar";
import { 
  PlusCircle, MoreHorizontal, Loader2, Package, User, 
  MapPin, Edit2, Trash2, FileSignature 
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

export default function ShipmentsPage() {
  const api = useApiClient();
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Modal
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingShipment, setEditingShipment] = useState<Shipment | null>(null);
  const [formData, setFormData] = useState<Partial<Shipment>>({});

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [shipmentData, driverData] = await Promise.all([
        api.get<Shipment[]>("/shipments/list-all"),
        api.get<Driver[]>("/drivers/list-all")
      ]);
      setShipments(shipmentData);
      setDrivers(driverData);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const filteredShipments = useMemo(() => {
    return shipments.filter(s => {
      const matchesSearch = 
        s.trackingNumber.toLowerCase().includes(search.toLowerCase()) ||
        s.receiverName.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === "all" || s.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [shipments, search, statusFilter]);

  const handleSave = async () => {
    try {
      if (editingShipment) {
        await api.put(`/shipments/${editingShipment.id}`, formData);
      } else {
        await api.post("/shipments", formData);
      }
      setIsDialogOpen(false);
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this shipment?")) return;
    try {
      await api.delete(`/shipments/${id}`);
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const openModal = (shipment?: Shipment) => {
    setEditingShipment(shipment || null);
    setFormData(shipment || { status: 'Pending' });
    setIsDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-slate-900">Shipments</h1>
        <Button onClick={() => openModal()} className="bg-blue-600 hover:bg-blue-700">
          <PlusCircle className="mr-2 h-4 w-4" /> New Shipment
        </Button>
      </div>

      <FilterBar 
        searchValue={search} 
        onSearchChange={setSearch} 
        resultCount={filteredShipments.length}
        statusValue={statusFilter}
        onStatusChange={setStatusFilter}
        statusOptions={[
          { label: "Pending", value: "Pending" },
          { label: "In Transit", value: "In Transit" },
          { label: "Delivered", value: "Delivered" },
        ]}
        onReset={() => { setSearch(""); setStatusFilter("all"); }}
      />

      {isLoading ? (
        <div className="flex justify-center py-10"><Loader2 className="animate-spin" /></div>
      ) : (
        <div className="grid gap-4">
          {filteredShipments.map((shipment) => (
            <Card key={shipment.id} className="overflow-hidden">
              <CardContent className="p-0">
                <div className="flex items-center justify-between p-4 hover:bg-slate-50">
                  <div className="flex items-center gap-4">
                    <div className="h-10 w-10 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600">
                      <Package className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900">{shipment.trackingNumber}</p>
                      <div className="flex items-center text-sm text-slate-500 gap-2">
                        <span className="flex items-center"><User className="h-3 w-3 mr-1"/> {shipment.receiverName}</span>
                        <span className="flex items-center"><MapPin className="h-3 w-3 mr-1"/> {shipment.destination}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-bold 
                      ${shipment.status === 'Delivered' ? 'bg-green-100 text-green-700' : 
                        shipment.status === 'In Transit' ? 'bg-blue-100 text-blue-700' : 'bg-yellow-100 text-yellow-700'}`}>
                      {shipment.status}
                    </span>
                    
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openModal(shipment)}>
                          <Edit2 className="mr-2 h-4 w-4" /> Edit
                        </DropdownMenuItem>
                        {shipment.signatureUrl && (
                          <DropdownMenuItem asChild>
                            <a href={shipment.signatureUrl} target="_blank"><FileSignature className="mr-2 h-4 w-4" /> View POD</a>
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem className="text-red-600" onClick={() => handleDelete(shipment.id)}>
                          <Trash2 className="mr-2 h-4 w-4" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingShipment ? 'Edit Shipment' : 'Create Shipment'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Sender</Label>
                <Input value={formData.sender || ''} onChange={e => setFormData({...formData, sender: e.target.value})} />
              </div>
              <div>
                <Label>Receiver</Label>
                <Input value={formData.receiverName || ''} onChange={e => setFormData({...formData, receiverName: e.target.value})} />
              </div>
            </div>
            <div>
              <Label>Destination</Label>
              <Input value={formData.destination || ''} onChange={e => setFormData({...formData, destination: e.target.value})} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Status</Label>
                <Select value={formData.status} onValueChange={val => setFormData({...formData, status: val as any})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Pending">Pending</SelectItem>
                    <SelectItem value="In Transit">In Transit</SelectItem>
                    <SelectItem value="Delivered">Delivered</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Driver</Label>
                <Select value={formData.driverId || "unassigned"} onValueChange={val => setFormData({...formData, driverId: val === "unassigned" ? null : val})}>
                  <SelectTrigger><SelectValue placeholder="Select Driver" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                    {drivers.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}