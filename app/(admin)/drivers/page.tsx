"use client";

import { useState, useEffect } from "react";
import { useApiClient } from "@/lib/api";
import { Driver } from "@/types";
import { PlusCircle, Phone, Mail } from "lucide-react";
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

export default function DriversPage() {
  const api = useApiClient();
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState<Partial<Driver>>({ status: 'Active' });

  const loadDrivers = async () => {
    const data = await api.get<Driver[]>("/drivers/list-all");
    setDrivers(data);
  };

  useEffect(() => { loadDrivers(); }, []);

  const handleSave = async () => {
    try {
      await api.post("/drivers", formData);
      setIsDialogOpen(false);
      setFormData({ status: 'Active' });
      loadDrivers();
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-slate-900">Drivers</h1>
        <Button onClick={() => setIsDialogOpen(true)} className="bg-blue-600">
          <PlusCircle className="mr-2 h-4 w-4" /> Add Driver
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {drivers.map((driver) => (
          <Card key={driver.id} className="hover:shadow-md transition-shadow">
            <CardContent className="p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold">
                    {driver.name.charAt(0)}
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900">{driver.name}</h3>
                    <span className={`text-xs px-2 py-0.5 rounded-full border ${
                      driver.status === 'Active' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-slate-100 text-slate-600'
                    }`}>{driver.status}</span>
                  </div>
                </div>
              </div>
              
              <div className="space-y-2 text-sm text-slate-600">
                <div className="flex items-center gap-2"><Phone className="h-4 w-4 opacity-70" /> {driver.phone}</div>
                <div className="flex items-center gap-2"><Mail className="h-4 w-4 opacity-70" /> {driver.email}</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add New Driver</DialogTitle></DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input onChange={e => setFormData({...formData, name: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input type="email" onChange={e => setFormData({...formData, email: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label>Phone</Label>
              <Input onChange={e => setFormData({...formData, phone: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select defaultValue="Active" onValueChange={val => setFormData({...formData, status: val as any})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Active">Active</SelectItem>
                  <SelectItem value="On Leave">On Leave</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={handleSave}>Create Driver</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}