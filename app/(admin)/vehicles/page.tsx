"use client"; 

import { useState, useEffect } from "react";
import { PlusCircle, MoreHorizontal, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const API_URL = "http://localhost:4000/api";

type Driver = {
  id: string;
  name: string;
  // Note: VehiclesPage fetches drivers for the dropdown
};

type Vehicle = {
  id: string;
  licensePlate: string;
  type: string;
  status: string;
  driver: Driver | null; // From Prisma's 'include'
};

const getStatusVariant = (status: string): "default" | "secondary" | "destructive" | "outline" => {
    switch (status) {
        case "Operational": return "default";
        case "Maintenance": return "secondary";
        case "Decommissioned": return "destructive";
        default: return "outline";
    }
}

export default function VehiclesPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]); // New state for driver list
  
  const [vehiclesLoading, setVehiclesLoading] = useState(true);
  const [driversLoading, setDriversLoading] = useState(true); // New state for driver loading
  const [error, setError] = useState<string | null>(null);

  // Updated formData to hold driverId as a string state
  const [formData, setFormData] = useState({ licensePlate: '', type: 'Van', status: 'Operational', driverId: 'unassigned' }); 
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [isFormDialogOpen, setIsFormDialogOpen] = useState(false);
  
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [vehicleToDelete, setVehicleToDelete] = useState<Vehicle | null>(null);

  const fetchVehicles = async () => {
    setVehiclesLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_URL}/vehicles`);
      if (!response.ok) throw new Error('Failed to fetch vehicles.');
      const data = await response.json();
      setVehicles(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setVehiclesLoading(false);
    }
  };

  const fetchDrivers = async () => {
    setDriversLoading(true);
    try {
      // Fetch all drivers using the dedicated admin list route
      const driversRes = await fetch(`${API_URL}/drivers/list-all`);
      if (!driversRes.ok) throw new Error(`Failed to fetch drivers: ${driversRes.statusText}`);
      const driversData = await driversRes.json();
      setDrivers(driversData);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setDriversLoading(false);
    }
  };

  useEffect(() => {
    fetchVehicles();
    fetchDrivers(); // Fetch drivers when the component mounts
  }, []);

  useEffect(() => {
    if (editingVehicle) {
      setFormData({
        licensePlate: editingVehicle.licensePlate,
        type: editingVehicle.type,
        status: editingVehicle.status,
        // Set driverId based on existing assignment, defaulting to 'unassigned'
        driverId: editingVehicle.driver?.id || 'unassigned', 
      });
    } else {
      setFormData({ licensePlate: '', type: 'Van', status: 'Operational', driverId: 'unassigned' });
    }
  }, [editingVehicle, isFormDialogOpen]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { id, value } = e.target;
    setFormData(prev => ({ ...prev, [id]: value }));
  };

  // Handler for Type and Status dropdowns
  const handleSelectChange = (id: 'type' | 'status', value: string) => {
    setFormData(prev => ({ ...prev, [id]: value }));
  };

  // New handler for Driver dropdown
  const handleDriverSelectChange = (value: string) => {
    // Value will be the full ID or 'unassigned'
    setFormData(prev => ({ ...prev, driverId: value }));
  };


  const handleSubmit = async () => {
    if (!formData.licensePlate || !formData.type) {
      alert("Please fill out license plate and type fields.");
      return;
    }

    const method = editingVehicle ? 'PUT' : 'POST';
    const url = editingVehicle ? `${API_URL}/vehicles/${editingVehicle.id}` : `${API_URL}/vehicles`;
    
    const body = {
      ...formData,
      // CRITICAL: Ensure we send null if the selection is 'unassigned'
      driverId: formData.driverId === 'unassigned' ? null : formData.driverId, 
    };

    try {
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save vehicle.');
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
      const response = await fetch(`${API_URL}/vehicles/${vehicleToDelete.id}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete vehicle.');
      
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

  return (
    <>
      <div className="space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Vehicles</h2>
            <p className="text-gray-500">Manage your fleet of delivery vehicles.</p>
          </div>
          <Button onClick={handleAddClick}><PlusCircle className="mr-2 h-4 w-4" /> Add Vehicle</Button>
        </div>

        <Dialog open={isFormDialogOpen} onOpenChange={setIsFormDialogOpen}>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>{editingVehicle ? 'Edit Vehicle' : 'Add New Vehicle'}</DialogTitle>
                <DialogDescription>{editingVehicle ? `Update details for ${editingVehicle.licensePlate}.` : 'Enter the details for the new vehicle.'}</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                 <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="licensePlate" className="text-right">License Plate</Label>
                  <Input id="licensePlate" value={formData.licensePlate} onChange={handleInputChange} className="col-span-3" />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="type" className="text-right">Type</Label>
                   <Select value={formData.type} onValueChange={(value) => handleSelectChange('type', value)}>
                    <SelectTrigger className="col-span-3"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Van">Van</SelectItem>
                      <SelectItem value="Motorbike">Motorbike</SelectItem>
                      <SelectItem value="TukTuk">TukTuk</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                {/* --- FIX: Replaced Input with Select Dropdown for Driver Assignment --- */}
                 <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="driverId" className="text-right">Assigned Driver</Label>
                  <Select value={formData.driverId} onValueChange={handleDriverSelectChange}>
                    <SelectTrigger className="col-span-3">
                      <SelectValue placeholder="Select a driver" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unassigned">Unassigned</SelectItem>
                      {driversLoading ? (
                        <SelectItem value="loading" disabled>Loading drivers...</SelectItem>
                      ) : (
                        drivers.map(driver => (
                          // CRITICAL: Value is the full driver ID
                          <SelectItem key={driver.id} value={driver.id}>{driver.name}</SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>
                {/* --- END FIX --- */}
                
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="status" className="text-right">Status</Label>
                   <Select value={formData.status} onValueChange={(value) => handleSelectChange('status', value)}>
                    <SelectTrigger className="col-span-3"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Operational">Operational</SelectItem>
                      <SelectItem value="Maintenance">Maintenance</SelectItem>
                      <SelectItem value="Decommissioned">Decommissioned</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button type="submit" onClick={handleSubmit}>{editingVehicle ? 'Save Changes' : 'Add Vehicle'}</Button>
              </DialogFooter>
            </DialogContent>
        </Dialog>

        <Card>
          <CardHeader>
            <CardTitle>Vehicle Fleet</CardTitle>
            <CardDescription>A list of all vehicles in your system.</CardDescription>
          </CardHeader>
          <CardContent>
            {vehiclesLoading || driversLoading ? (
                <div className="flex justify-center items-center py-8"><Loader2 className="h-8 w-8 animate-spin" /></div>
            ) : error ? (
                <div className="text-red-600 text-center py-8">{error}</div>
            ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Vehicle ID</TableHead>
                      <TableHead>License Plate</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Assigned Driver</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead><span className="sr-only">Actions</span></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {vehicles.map((vehicle) => (
                      <TableRow key={vehicle.id}>
                        <TableCell className="font-medium">{vehicle.id.slice(-6).toUpperCase()}</TableCell>
                        <TableCell>{vehicle.licensePlate}</TableCell>
                        <TableCell>{vehicle.type}</TableCell>
                        <TableCell>{vehicle.driver?.name || 'Unassigned'}</TableCell>
                        <TableCell><Badge variant={getStatusVariant(vehicle.status)}>{vehicle.status}</Badge></TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button aria-haspopup="true" size="icon" variant="ghost"><MoreHorizontal className="h-4 w-4" /></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuLabel>Actions</DropdownMenuLabel>
                              <DropdownMenuItem onClick={() => handleEditClick(vehicle)}>Edit</DropdownMenuItem>
                              <DropdownMenuItem className="text-red-600" onClick={() => handleDeleteClick(vehicle)}>Delete</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
            )}
            {vehicles.length === 0 && !vehiclesLoading && !error && (
                <div className="text-center py-8 text-gray-500">No vehicles found.</div>
            )}
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently delete the vehicle {vehicleToDelete?.licensePlate}.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-red-600 hover:bg-red-700">Continue</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}