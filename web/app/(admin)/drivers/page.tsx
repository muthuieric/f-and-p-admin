"use client";

import { useState, useEffect, useMemo } from "react";
import { 
  PlusCircle, MoreHorizontal, Loader2, Mail, User, Phone, Truck, 
  Edit2, Trash2, AlertCircle, Search, Filter, X 
} from "lucide-react";
import { useApiClient } from "@/lib/api";
import { Driver, Vehicle } from "@/types"; // Import Vehicle type
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription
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
import { FilterBar } from "@/components/common/FilterBar";

const getStatusColor = (status: string) => {
  switch (status) {
    case "Active": return "bg-green-100 text-green-700 border-green-200";
    case "On Leave": return "bg-yellow-100 text-yellow-700 border-yellow-200";
    case "Inactive": return "bg-red-100 text-red-700 border-red-200";
    default: return "bg-gray-100 text-gray-700 border-gray-200";
  }
}

export default function DriversPage() {
  const api = useApiClient();
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter State
  const [filters, setFilters] = useState({
    search: "",
    status: "all",
  });

  const [formData, setFormData] = useState({ name: '', phone: '', email: '', status: 'Active' }); 
  const [editingDriver, setEditingDriver] = useState<Driver | null>(null);
  const [isFormDialogOpen, setIsFormDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [driverToDelete, setDriverToDelete] = useState<Driver | null>(null);

  // --- Fetch Data ---
  const fetchData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [driversData, vehiclesData] = await Promise.all([
        api.get<Driver[]>("/drivers/list-all"),
        api.get<Vehicle[]>("/vehicles")
      ]);
      setDrivers(driversData);
      setVehicles(vehiclesData);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // --- Helper to find assigned vehicle ---
  const getAssignedVehicle = (driverId: string) => {
    const vehicle = vehicles.find(v => v.driverId === driverId);
    return vehicle ? vehicle.licensePlate : null;
  };

  // Filtering Logic
  const filteredDrivers = useMemo(() => {
    return drivers.filter((driver) => {
      const searchLower = filters.search.toLowerCase();
      
      const matchesSearch = 
        !filters.search || 
        driver.name.toLowerCase().includes(searchLower) ||
        driver.email.toLowerCase().includes(searchLower) ||
        driver.phone.includes(searchLower);

      const matchesStatus = filters.status === "all" || driver.status === filters.status;

      return matchesSearch && matchesStatus;
    });
  }, [drivers, filters]);

  useEffect(() => {
    if (editingDriver) {
      setFormData({
        name: editingDriver.name,
        phone: editingDriver.phone,
        email: editingDriver.email, 
        status: editingDriver.status,
      });
    } else {
      setFormData({ name: '', phone: '', email: '', status: 'Active' }); 
    }
  }, [editingDriver, isFormDialogOpen]);

  const handleSubmit = async () => {
    if (!formData.name || !formData.phone || !formData.email) {
       // Basic validation
       alert("Please fill in all fields");
       return;
    }

    try {
      if (editingDriver) {
        await api.put(`/drivers/${editingDriver.id}`, formData);
      } else {
        await api.post('/drivers', formData);
      }
      setIsFormDialogOpen(false);
      setEditingDriver(null);
      await fetchData();
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };

  const confirmDelete = async () => {
    if (!driverToDelete) return;
    try {
      await api.delete(`/drivers/${driverToDelete.id}`);
      setIsDeleteDialogOpen(false);
      setDriverToDelete(null);
      await fetchData();
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };

  return (
    <>
      <div className="space-y-6">
        {/* Responsive Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="p-2 sm:p-3 bg-blue-600 rounded-xl shadow-lg">
              <User className="h-6 w-6 sm:h-7 sm:w-7 text-white" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Drivers</h1>
              <p className="text-sm sm:text-base text-slate-600">Manage your delivery team</p>
            </div>
          </div>
          <Button onClick={() => { setEditingDriver(null); setIsFormDialogOpen(true); }} className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 shadow-lg transition-all">
            <PlusCircle className="mr-2 h-5 w-5" /> Add Driver
          </Button>
        </div>

        {/* Filter Bar */}
        <FilterBar
          searchValue={filters.search}
          onSearchChange={(val) => setFilters(prev => ({ ...prev, search: val }))}
          searchPlaceholder="Search drivers..."
          statusValue={filters.status}
          onStatusChange={(val) => setFilters(prev => ({ ...prev, status: val }))}
          statusOptions={[
            { label: "Active", value: "Active" },
            { label: "On Leave", value: "On Leave" },
            { label: "Inactive", value: "Inactive" },
          ]}
          resultCount={filteredDrivers.length}
          onReset={() => setFilters({ search: "", status: "all" })}
        />

        {/* Content */}
        {isLoading ? (
          <div className="flex justify-center py-20"><Loader2 className="animate-spin h-12 w-12 text-blue-600" /></div>
        ) : error ? (
          <div className="p-4 border border-red-200 bg-red-50 text-red-600 rounded-xl text-center">{error}</div>
        ) : (
          <>
            {/* Mobile View */}
            <div className="grid gap-4 lg:hidden">
              {filteredDrivers.map((driver) => {
                const vehiclePlate = getAssignedVehicle(driver.id);
                
                return (
                  <Card key={driver.id} className="border-0 shadow-lg">
                    <CardContent className="p-5">
                      <div className="flex justify-between items-start mb-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-blue-700 font-bold">
                            {driver.name.charAt(0)}
                          </div>
                          <div>
                            <h3 className="font-bold text-slate-900">{driver.name}</h3>
                            <span className={`text-xs px-2 py-0.5 rounded-full border ${getStatusColor(driver.status)}`}>
                              {driver.status}
                            </span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center gap-2 text-slate-600">
                          <Phone className="h-4 w-4"/> {driver.phone}
                        </div>
                        <div className="flex items-center gap-2 text-slate-600">
                          <Mail className="h-4 w-4"/> {driver.email}
                        </div>
                        <div className="flex items-center gap-2 text-slate-600">
                          <Truck className="h-4 w-4"/> 
                          {vehiclePlate ? (
                            <span className="font-medium text-blue-600">{vehiclePlate}</span>
                          ) : (
                            <span className="text-slate-400 italic">Unassigned</span>
                          )}
                        </div>
                      </div>

                      <div className="flex gap-2 pt-4 border-t mt-4">
                        <Button size="sm" variant="outline" className="flex-1" onClick={() => { setEditingDriver(driver); setIsFormDialogOpen(true); }}>Edit</Button>
                        <Button size="sm" variant="outline" className="flex-1 text-red-600 hover:bg-red-50" onClick={() => { setDriverToDelete(driver); setIsDeleteDialogOpen(true); }}>Delete</Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* Desktop View */}
            <Card className="hidden lg:block border-0 shadow-xl overflow-hidden">
              <table className="w-full">
                <thead className="bg-slate-50 border-b text-left text-xs font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-6 py-4">Driver</th>
                    <th className="px-6 py-4">Contact</th>
                    <th className="px-6 py-4">Vehicle</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y bg-white">
                  {filteredDrivers.map((driver) => {
                    const vehiclePlate = getAssignedVehicle(driver.id);
                    
                    return (
                      <tr key={driver.id} className="hover:bg-slate-50">
                        <td className="px-6 py-4 flex items-center gap-3">
                          <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-blue-700 font-bold text-xs">
                            {driver.name.charAt(0)}
                          </div>
                          <span className="font-medium text-slate-900">{driver.name}</span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm text-slate-900">{driver.email}</div>
                          <div className="text-xs text-slate-500">{driver.phone}</div>
                        </td>
                        <td className="px-6 py-4">
                          {vehiclePlate ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 bg-slate-100 rounded text-sm font-mono font-medium text-slate-800">
                              <Truck className="h-3 w-3" /> {vehiclePlate}
                            </span>
                          ) : (
                            <span className="text-slate-400 text-sm italic">Unassigned</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`text-xs px-2.5 py-1 rounded-full font-medium border ${getStatusColor(driver.status)}`}>
                            {driver.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => { setEditingDriver(driver); setIsFormDialogOpen(true); }}>
                                <Edit2 className="mr-2 h-4 w-4" /> Edit
                              </DropdownMenuItem>
                              <DropdownMenuItem className="text-red-600" onClick={() => { setDriverToDelete(driver); setIsDeleteDialogOpen(true); }}>
                                <Trash2 className="mr-2 h-4 w-4" /> Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
          </>
        )}
      </div>

      {/* Styled Dialogs */}
      <Dialog open={isFormDialogOpen} onOpenChange={setIsFormDialogOpen}>
        <DialogContent className="sm:max-w-[500px] rounded-2xl">
          <DialogHeader className="space-y-3 pb-4 border-b">
            <div className="mx-auto p-3 bg-blue-100 rounded-full w-fit">
              <User className="h-6 w-6 text-blue-600" />
            </div>
            <DialogTitle className="text-xl sm:text-2xl text-center">
              {editingDriver ? 'Edit Driver' : 'Add New Driver'}
            </DialogTitle>
            <DialogDescription className="text-center text-sm sm:text-base">
              {editingDriver ? `Update information for ${editingDriver.name}` : 'Fill in the details to add a new driver to your team'}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-5 py-4">
             <div className="space-y-2">
                <Label htmlFor="name" className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                   <User className="h-4 w-4" /> Full Name
                </Label>
                <Input 
                   id="name" 
                   placeholder="John Doe" 
                   value={formData.name} 
                   onChange={e => setFormData({...formData, name: e.target.value})} 
                   className="h-11"
                />
             </div>
             
             <div className="space-y-2">
                <Label htmlFor="email" className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                   <Mail className="h-4 w-4" /> Email Address
                </Label>
                <Input 
                   id="email" 
                   type="email"
                   placeholder="driver@example.com" 
                   value={formData.email} 
                   onChange={e => setFormData({...formData, email: e.target.value})} 
                   className="h-11"
                />
             </div>
             
             <div className="space-y-2">
                <Label htmlFor="phone" className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                   <Phone className="h-4 w-4" /> Phone Number
                </Label>
                <Input 
                   id="phone" 
                   placeholder="+254 712 345 678" 
                   value={formData.phone} 
                   onChange={e => setFormData({...formData, phone: e.target.value})} 
                   className="h-11"
                />
             </div>
             
             <div className="space-y-2">
                <Label htmlFor="status" className="text-sm font-semibold text-slate-700">Employment Status</Label>
                <Select value={formData.status} onValueChange={v => setFormData({...formData, status: v})}>
                   <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
                   <SelectContent>
                     <SelectItem value="Active">Active</SelectItem>
                     <SelectItem value="On Leave">On Leave</SelectItem>
                     <SelectItem value="Inactive">Inactive</SelectItem>
                   </SelectContent>
                </Select>
             </div>
          </div>
          
          <DialogFooter className="flex-col sm:flex-row gap-2">
             <Button variant="outline" onClick={() => setIsFormDialogOpen(false)} className="w-full sm:w-auto h-11">Cancel</Button>
             <Button onClick={handleSubmit} className="w-full sm:w-auto h-11 bg-blue-600 hover:bg-blue-700">Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent className="rounded-2xl">
           <AlertDialogHeader className="space-y-3">
              <div className="mx-auto p-3 bg-red-100 rounded-full w-fit">
                 <Trash2 className="h-6 w-6 text-red-600" />
              </div>
              <AlertDialogTitle className="text-center">Delete Driver?</AlertDialogTitle>
              <AlertDialogDescription className="text-center">
                 Are you sure you want to delete <span className="font-bold">{driverToDelete?.name}</span>? This action cannot be undone.
              </AlertDialogDescription>
           </AlertDialogHeader>
           <AlertDialogFooter className="flex-col sm:flex-row gap-2">
             <AlertDialogCancel className="w-full sm:w-auto m-0">Cancel</AlertDialogCancel>
             <AlertDialogAction onClick={confirmDelete} className="bg-red-600 hover:bg-red-700 w-full sm:w-auto">Delete Driver</AlertDialogAction>
           </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}