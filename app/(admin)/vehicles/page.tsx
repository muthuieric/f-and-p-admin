"use client";

import { useState, useEffect } from "react";
import { useApiClient } from "@/lib/api";
import { Vehicle, Driver } from "@/types";
import { PlusCircle, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";

export default function VehiclesPage() {
  const api = useApiClient();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState<Partial<Vehicle>>({ type: 'Van', status: 'Operational' });

  const fetchData = async () => {
    const [vData, dData] = await Promise.all([
      api.get<Vehicle[]>("/vehicles"),
      api.get<Driver[]>("/drivers/list-all")
    ]);
    setVehicles(vData);
    setDrivers(dData);
  };

  useEffect(() => { fetchData(); }, []);

  const handleSave = async () => {
    try {
      await api.post("/vehicles", formData);
      setIsDialogOpen(false);
      fetchData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const getDriverName = (id?: string | null) => drivers.find(d => d.id === id)?.name || "Unassigned";

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-slate-900">Fleet</h1>
        <Button onClick={() => setIsDialogOpen(true)} className="bg-blue-600">
          <PlusCircle className="mr-2 h-4 w-4" /> Add Vehicle
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {vehicles.map((vehicle) => (
          <Card key={vehicle.id} className="hover:shadow-md transition-shadow">
            <CardContent className="p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600">
                    <Truck className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900">{vehicle.licensePlate}</h3>
                    <span className="text-xs text-slate-500">{vehicle.type}</span>
                  </div>
                </div>
                <span className={`h-2 w-2 rounded-full ${vehicle.status === 'Operational' ? 'bg-green-500' : 'bg-red-500'}`} />
              </div>
              
              <div className="pt-4 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-500 uppercase mb-1">Assigned Driver</p>
                <p className="text-sm font-medium text-slate-800">{getDriverName(vehicle.driverId)}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Vehicle</DialogTitle></DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>License Plate</Label>
              <Input onChange={e => setFormData({...formData, licensePlate: e.target.value})} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Type</Label>
                <Select defaultValue="Van" onValueChange={val => setFormData({...formData, type: val as any})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Van">Van</SelectItem>
                    <SelectItem value="Bike">Bike</SelectItem>
                    <SelectItem value="TukTuk">TukTuk</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Driver</Label>
                <Select onValueChange={val => setFormData({...formData, driverId: val === 'none' ? null : val})}>
                  <SelectTrigger><SelectValue placeholder="Assign Driver" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Unassigned</SelectItem>
                    {drivers.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={handleSave}>Add Vehicle</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}