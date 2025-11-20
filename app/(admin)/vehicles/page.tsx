"use client";

import { useState, useEffect, useMemo } from "react";
import { 
  PlusCircle, MoreHorizontal, Loader2, Truck, User, Edit2, Trash2, 
  AlertCircle, Search, Filter, X 
} from "lucide-react";
import { useApiClient } from "@/lib/api";
import { Vehicle, Driver } from "@/types";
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
import { FilterBar } from "@/components/common/FilterBar";

const getStatusColor = (status: string) => {
  switch (status) {
    case "Operational": return "bg-green-100 text-green-700 border-green-200";
    case "Maintenance": return "bg-yellow-100 text-yellow-700 border-yellow-200";
    case "Decommissioned": return "bg-red-100 text-red-700 border-red-200";
    default: return "bg-gray-100 text-gray-700 border-gray-200";
  }
}

export default function VehiclesPage() {
  const api = useApiClient();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter State
  const [filters, setFilters] = useState({
    search: "",
    status: "all",
  });

  const [formData, setFormData] = useState({ licensePlate: '', type: 'Van', status: 'Operational', driverId: 'unassigned' }); 
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [isFormDialogOpen, setIsFormDialogOpen] = useState(false);
  
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [vehicleToDelete, setVehicleToDelete] = useState<Vehicle | null>(null);

  const fetchVehicles = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [vData, dData] = await Promise.all([
        api.get<Vehicle[]>("/vehicles"),
        api.get<Driver[]>("/drivers/list-all")
      ]);
      setVehicles(vData);
      setDrivers(dData);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchVehicles();
  }, []);

  // Filtering Logic
  const filteredVehicles = useMemo(() => {
    return vehicles.filter((vehicle) => {
      const searchLower = filters.search.toLowerCase();
      const driverName = drivers.find(d => d.id === vehicle.driverId)?.name || "";
      
      const matchesSearch = 
        !filters.search || 
        vehicle.licensePlate.toLowerCase().includes(searchLower) ||
        vehicle.type.toLowerCase().includes(searchLower) ||
        driverName.toLowerCase().includes(searchLower);

      const matchesStatus = filters.status === "all" || vehicle.status === filters.status;

      return matchesSearch && matchesStatus;
    });
  }, [vehicles, filters, drivers]);

  useEffect(() => {
    if (editingVehicle) {
      setFormData({
        licensePlate: editingVehicle.licensePlate,
        type: editingVehicle.type,
        status: editingVehicle.status,
        driverId: editingVehicle.driverId || 'unassigned', 
      });
    } else {
      setFormData({ licensePlate: '', type: 'Van', status: 'Operational', driverId: 'unassigned' });
    }
  }, [editingVehicle, isFormDialogOpen]);

  const handleSubmit = async () => {
    if (!formData.licensePlate || !formData.type) {
      alert("Please fill out license plate and type fields.");
      return;
    }

    const body = {
      ...formData,
      driverId: formData.driverId === 'unassigned' ? null : formData.driverId, 
    };

    try {
      if (editingVehicle) {
        await api.put(`/vehicles/${editingVehicle.id}`, body);
      } else {
        await api.post('/vehicles', body);
      }
      setIsFormDialogOpen(false);
      setEditingVehicle(null);
      await fetchVehicles();
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };

  const handleDeleteClick = (vehicle: Vehicle) => {
    setVehicleToDelete(vehicle);
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!vehicleToDelete) return;
    try {
      await api.delete(`/vehicles/${vehicleToDelete.id}`);
      setIsDeleteDialogOpen(false);
      setVehicleToDelete(null);
      await fetchVehicles();
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };
  
  const handleAddClick = () => {
    setEditingVehicle(null);
    setIsFormDialogOpen(true);
  };

  const handleEditClick = (vehicle: Vehicle) => {
    setEditingVehicle(vehicle);
    setIsFormDialogOpen(true);
  };

  const getDriverName = (id?: string | null) => drivers.find(d => d.id === id)?.name || "Unassigned";

  return (
    <>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-7xl">
          {/* Header Section */}
          <div className="mb-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-3 sm:gap-4">
                <div className="p-2 sm:p-3 bg-blue-600 rounded-xl shadow-lg">
                  <Truck className="h-6 w-6 sm:h-7 sm:w-7 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900">Vehicles</h1>
                  <p className="text-sm sm:text-base text-slate-600 mt-0.5 sm:mt-1">
                    Manage your fleet and vehicle assignments
                  </p>
                </div>
              </div>
              <Button 
                onClick={handleAddClick} 
                size="lg"
                className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 shadow-lg hover:shadow-xl transition-all"
              >
                <PlusCircle className="mr-2 h-5 w-5" /> 
                Add New Vehicle
              </Button>
            </div>
          </div>

          {/* Filter Bar */}
          <FilterBar
            searchValue={filters.search}
            onSearchChange={(val) => setFilters(prev => ({ ...prev, search: val }))}
            searchPlaceholder="Search plate, type, driver..."
            
            statusValue={filters.status}
            onStatusChange={(val) => setFilters(prev => ({ ...prev, status: val }))}
            statusOptions={[
              { label: "Operational", value: "Operational" },
              { label: "Maintenance", value: "Maintenance" },
              { label: "Decommissioned", value: "Decommissioned" },
            ]}
            
            enableDateFilter={false}
            
            resultCount={filteredVehicles.length}
            onReset={() => setFilters({ search: "", status: "all" })}
          />

          {/* Main Content */}
          {isLoading ? (
            <Card className="border-0 shadow-xl">
              <CardContent className="flex flex-col justify-center items-center py-16 sm:py-20">
                <Loader2 className="h-12 w-12 sm:h-16 sm:w-16 animate-spin text-blue-600 mb-4" />
                <p className="text-slate-600 text-base sm:text-lg font-medium">Loading vehicles...</p>
              </CardContent>
            </Card>
          ) : error ? (
            <Card className="border-0 shadow-xl border-red-200">
              <CardContent className="flex flex-col items-center py-16 sm:py-20 px-4">
                <div className="w-16 h-16 sm:w-20 sm:h-20 bg-red-100 rounded-full flex items-center justify-center mb-4">
                  <AlertCircle className="h-8 w-8 sm:h-10 sm:w-10 text-red-600" />
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-red-900 mb-2">Error Loading Vehicles</h3>
                <p className="text-red-700 text-center mb-6 text-sm sm:text-base">{error}</p>
                <Button onClick={fetchVehicles} variant="outline" className="border-red-300 text-red-700 hover:bg-red-50">
                  Try Again
                </Button>
              </CardContent>
            </Card>
          ) : vehicles.length === 0 ? (
            <Card className="border-0 shadow-xl">
              <CardContent className="flex flex-col items-center py-16 sm:py-20 px-4">
                <div className="w-16 h-16 sm:w-20 sm:h-20 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                  <Truck className="h-8 w-8 sm:h-10 sm:w-10 text-slate-400" />
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-slate-900 mb-2">No Vehicles Yet</h3>
                <p className="text-slate-600 text-center mb-6 text-sm sm:text-base max-w-md">
                  Start building your fleet by adding your first vehicle
                </p>
                <Button onClick={handleAddClick} size="lg" className="bg-blue-600 hover:bg-blue-700">
                  <PlusCircle className="mr-2 h-5 w-5" />
                  Add Your First Vehicle
                </Button>
              </CardContent>
            </Card>
          ) : filteredVehicles.length === 0 ? (
            <Card className="border-dashed border-2 border-slate-300 shadow-none bg-slate-50/50">
              <CardContent className="flex flex-col items-center py-20 px-4">
                <div className="w-16 h-16 bg-slate-200 rounded-full flex items-center justify-center mb-4">
                  <Search className="h-8 w-8 text-slate-400" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">No matching vehicles</h3>
                <p className="text-slate-500 text-center mb-6 max-w-md">
                  Try adjusting your search or status filter to find what you're looking for.
                </p>
                <Button variant="outline" onClick={() => setFilters({ search: "", status: "all" })}>
                   Clear Filters
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Mobile Cards View */}
              <div className="lg:hidden space-y-4">
                {filteredVehicles.map((vehicle) => (
                  <Card key={vehicle.id} className="border-0 shadow-lg hover:shadow-xl transition-all duration-300">
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center text-white font-bold text-lg shrink-0 shadow-md">
                            <Truck className="h-6 w-6" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="font-bold text-lg text-slate-900 truncate">{vehicle.licensePlate}</h3>
                            <p className="text-xs text-slate-500 font-mono">ID: {vehicle.id.slice(-6).toUpperCase()}</p>
                          </div>
                        </div>
                        <div className={`px-3 py-1 rounded-full text-xs font-semibold border ${getStatusColor(vehicle.status)} shrink-0 ml-2`}>
                          {vehicle.status}
                        </div>
                      </div>
                      
                      <div className="space-y-3 mb-4">
                        <div className="flex items-center gap-3 text-sm">
                          <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center shrink-0">
                            <Truck className="h-4 w-4 text-slate-600" />
                          </div>
                          <div>
                            <p className="text-xs text-slate-500 font-semibold">TYPE</p>
                            <span className="text-slate-700 font-medium">{vehicle.type}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 text-sm">
                          <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center shrink-0">
                            <User className="h-4 w-4 text-slate-600" />
                          </div>
                          <div>
                            <p className="text-xs text-slate-500 font-semibold">DRIVER</p>
                            <span className="text-slate-700">
                              {getDriverName(vehicle.driverId)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex gap-2 pt-3 border-t">
                        <Button 
                          variant="outline" 
                          size="sm"
                          className="flex-1 h-9"
                          onClick={() => handleEditClick(vehicle)}
                        >
                          <Edit2 className="h-4 w-4 mr-1.5" />
                          Edit
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm"
                          className="flex-1 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 h-9"
                          onClick={() => handleDeleteClick(vehicle)}
                        >
                          <Trash2 className="h-4 w-4 mr-1.5" />
                          Delete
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
                      <tr className="bg-gradient-to-r from-slate-100 to-slate-50 border-b-2 border-slate-200">
                        <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">Vehicle</th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">Type</th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">Assigned Driver</th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">Status</th>
                        <th className="px-6 py-4 text-right text-xs font-bold text-slate-700 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-slate-100">
                      {filteredVehicles.map((vehicle) => (
                        <tr key={vehicle.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center text-white shadow-md">
                                <Truck className="h-5 w-5" />
                              </div>
                              <div>
                                <div className="font-semibold text-slate-900">{vehicle.licensePlate}</div>
                                <div className="text-xs text-slate-500 font-mono">ID: {vehicle.id.slice(-6).toUpperCase()}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span className="text-sm font-medium text-slate-700">{vehicle.type}</span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2">
                              <User className="h-4 w-4 text-slate-400" />
                              <span className="text-sm font-medium text-slate-700">
                                {getDriverName(vehicle.driverId)}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className={`inline-flex px-3 py-1.5 rounded-full text-xs font-semibold border ${getStatusColor(vehicle.status)}`}>
                              {vehicle.status}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button 
                                  variant="ghost" 
                                  size="icon"
                                  className="h-9 w-9 hover:bg-slate-100"
                                >
                                  <MoreHorizontal className="h-5 w-5" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-40">
                                <DropdownMenuLabel className="text-xs">Actions</DropdownMenuLabel>
                                <DropdownMenuItem 
                                  onClick={() => handleEditClick(vehicle)}
                                  className="cursor-pointer"
                                >
                                  <Edit2 className="mr-2 h-4 w-4" />
                                  Edit Vehicle
                                </DropdownMenuItem>
                                <DropdownMenuItem 
                                  onClick={() => handleDeleteClick(vehicle)}
                                  className="text-red-600 focus:text-red-600 cursor-pointer"
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Delete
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

      {/* Form Dialog */}
      <Dialog open={isFormDialogOpen} onOpenChange={setIsFormDialogOpen}>
        <DialogContent className="sm:max-w-[500px] max-h-[95vh] overflow-y-auto rounded-2xl">
          <DialogHeader className="space-y-3">
            <div className="mx-auto p-3 bg-blue-100 rounded-full w-fit">
              <Truck className="h-6 w-6 text-blue-600" />
            </div>
            <DialogTitle className="text-xl sm:text-2xl text-center">
              {editingVehicle ? 'Edit Vehicle' : 'Add New Vehicle'}
            </DialogTitle>
            <DialogDescription className="text-center text-sm sm:text-base">
              {editingVehicle ? `Update details for ${editingVehicle.licensePlate}` : 'Add a new vehicle to your fleet'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5 py-4">
            <div className="space-y-2">
              <Label htmlFor="licensePlate" className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                <Truck className="h-4 w-4" />
                License Plate
              </Label>
              <Input 
                id="licensePlate" 
                value={formData.licensePlate} 
                onChange={(e) => setFormData({...formData, licensePlate: e.target.value})}
                placeholder="e.g., KBZ 123A"
                className="h-11 text-base"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="type" className="text-sm font-semibold text-slate-700">
                Vehicle Type
              </Label>
              <Select value={formData.type} onValueChange={(value) => setFormData({...formData, type: value as any})}>
                <SelectTrigger className="h-11 text-base">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Van">Van</SelectItem>
                  <SelectItem value="Motorbike">Motorbike</SelectItem>
                  <SelectItem value="TukTuk">TukTuk</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="driverId" className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                <User className="h-4 w-4" />
                Assigned Driver
              </Label>
              <Select value={formData.driverId} onValueChange={(val) => setFormData({...formData, driverId: val})}>
                <SelectTrigger className="h-11 text-base">
                  <SelectValue placeholder="Select a driver" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">Unassigned</SelectItem>
                  {drivers.map(driver => (
                    <SelectItem key={driver.id} value={driver.id}>{driver.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="status" className="text-sm font-semibold text-slate-700">
                Vehicle Status
              </Label>
              <Select value={formData.status} onValueChange={(value) => setFormData({...formData, status: value as any})}>
                <SelectTrigger className="h-11 text-base">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Operational">Operational</SelectItem>
                  <SelectItem value="Maintenance">Maintenance</SelectItem>
                  <SelectItem value="Decommissioned">Decommissioned</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-3 flex-col sm:flex-row">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => setIsFormDialogOpen(false)}
              className="w-full sm:w-auto h-11"
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              onClick={handleSubmit}
              className="w-full sm:w-auto h-11 bg-blue-600 hover:bg-blue-700"
            >
              {editingVehicle ? 'Save Changes' : 'Add Vehicle'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent className="max-w-[90vw] sm:max-w-md rounded-2xl">
          <AlertDialogHeader className="space-y-3">
            <div className="mx-auto p-3 bg-red-100 rounded-full w-fit">
              <Trash2 className="h-6 w-6 text-red-600" />
            </div>
            <AlertDialogTitle className="text-xl sm:text-2xl text-center">Delete Vehicle?</AlertDialogTitle>
            <AlertDialogDescription className="text-center text-sm sm:text-base">
              Are you sure you want to permanently delete vehicle <span className="font-bold text-slate-900">{vehicleToDelete?.licensePlate}</span>? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2 sm:gap-3">
            <AlertDialogCancel className="w-full sm:w-auto m-0 h-11">Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmDelete} 
              className="w-full sm:w-auto bg-red-600 hover:bg-red-700 h-11"
            >
              Yes, Delete Vehicle
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}