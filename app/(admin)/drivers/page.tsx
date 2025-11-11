"use client"; 

import { useState, useEffect } from "react";
import { PlusCircle, MoreHorizontal, Loader2, Mail } from "lucide-react"; // Added Mail icon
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

type Vehicle = {
  id: string;
  licensePlate: string;
};

type Driver = {
  id: string;
  name: string;
  phone: string;
  email: string; // Added email field
  status: string;
  Vehicle: Vehicle | null;
};

const getStatusVariant = (status: string): "default" | "secondary" | "destructive" | "outline" => {
    switch (status) {
        case "Active": return "default";
        case "On Leave": return "secondary";
        case "Inactive": return "destructive";
        default: return "outline";
    }
}

export default function DriversPage() {
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({ name: '', phone: '', email: '', status: 'Active' }); // Added email to form
  const [editingDriver, setEditingDriver] = useState<Driver | null>(null);
  const [isFormDialogOpen, setIsFormDialogOpen] = useState(false);
  
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [driverToDelete, setDriverToDelete] = useState<Driver | null>(null);

  const fetchDrivers = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_URL}/drivers`);
      if (!response.ok) throw new Error('Failed to fetch drivers.');
      const data = await response.json();
      setDrivers(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDrivers();
  }, []);

  useEffect(() => {
    if (editingDriver) {
      setFormData({
        name: editingDriver.name,
        phone: editingDriver.phone,
        email: editingDriver.email, // Populate email on edit
        status: editingDriver.status,
      });
    } else {
      setFormData({ name: '', phone: '', email: '', status: 'Active' }); // Reset email on add
    }
  }, [editingDriver, isFormDialogOpen]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { id, value } = e.target;
    setFormData(prev => ({ ...prev, [id]: value }));
  };

  const handleSelectChange = (value: string) => {
    setFormData(prev => ({ ...prev, status: value }));
  };

  const handleSubmit = async () => {
    // Added email to validation
    if (!formData.name || !formData.phone || !formData.email) {
      alert("Please fill out name, phone, and email fields.");
      return;
    }

    const method = editingDriver ? 'PUT' : 'POST';
    const url = editingDriver ? `${API_URL}/drivers/${editingDriver.id}` : `${API_URL}/drivers`;

    try {
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData), // formData now includes email
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save driver.');
      }
      
      setIsFormDialogOpen(false);
      setEditingDriver(null);
      await fetchDrivers();
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };

  const handleDeleteClick = (driver: Driver) => {
    setDriverToDelete(driver);
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!driverToDelete) return;
    try {
      const response = await fetch(`${API_URL}/drivers/${driverToDelete.id}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete driver.');
      
      setIsDeleteDialogOpen(false);
      setDriverToDelete(null);
      await fetchDrivers();
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };
  
  const handleAddClick = () => {
    setEditingDriver(null);
    setIsFormDialogOpen(true);
  };

  const handleEditClick = (driver: Driver) => {
    setEditingDriver(driver);
    setIsFormDialogOpen(true);
  };

  return (
    <>
      <div className="space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Drivers</h2>
            <p className="text-gray-500">Manage your team of delivery drivers.</p>
          </div>
          <Button onClick={handleAddClick}><PlusCircle className="mr-2 h-4 w-4" /> Add Driver</Button>
        </div>

        <Dialog open={isFormDialogOpen} onOpenChange={setIsFormDialogOpen}>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>{editingDriver ? 'Edit Driver' : 'Add New Driver'}</DialogTitle>
                <DialogDescription>{editingDriver ? `Update details for ${editingDriver.name}.` : 'Enter the details for the new driver.'}</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                 <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="name" className="text-right">Full Name</Label>
                  <Input id="name" value={formData.name} onChange={handleInputChange} className="col-span-3" />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="phone" className="text-right">Phone</Label>
                  <Input id="phone" value={formData.phone} onChange={handleInputChange} className="col-span-3" />
                </div>
                {/* --- THIS IS THE NEW FIELD --- */}
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="email" className="text-right">Email</Label>
                  <Input id="email" value={formData.email} onChange={handleInputChange} placeholder="driver@email.com" className="col-span-3" />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="status" className="text-right">Status</Label>
                   <Select value={formData.status} onValueChange={handleSelectChange}>
                    <SelectTrigger className="col-span-3"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Active">Active</SelectItem>
                      <SelectItem value="On Leave">On Leave</SelectItem>
                      <SelectItem value="Inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button type="submit" onClick={handleSubmit}>{editingDriver ? 'Save Changes' : 'Add Driver'}</Button>
              </DialogFooter>
            </DialogContent>
        </Dialog>

        <Card>
          <CardHeader>
            <CardTitle>Driver Roster</CardTitle>
            <CardDescription>A list of all drivers in your system.</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
                <div className="flex justify-center items-center py-8"><Loader2 className="h-8 w-8 animate-spin" /></div>
            ) : error ? (
                <div className="text-red-600 text-center py-8">{error}</div>
            ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Driver ID</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead>Email</TableHead> {/* --- NEW COLUMN --- */}
                      <TableHead>Assigned Vehicle</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead><span className="sr-only">Actions</span></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {drivers.map((driver) => (
                      <TableRow key={driver.id}>
                        <TableCell className="font-medium">{driver.id.slice(-6).toUpperCase()}</TableCell>
                        <TableCell>{driver.name}</TableCell>
                        <TableCell>{driver.phone}</TableCell>
                        <TableCell>{driver.email}</TableCell> {/* --- NEW CELL --- */}
                        <TableCell>{driver.Vehicle?.licensePlate || 'Unassigned'}</TableCell>
                        <TableCell><Badge variant={getStatusVariant(driver.status)}>{driver.status}</Badge></TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button aria-haspopup="true" size="icon" variant="ghost"><MoreHorizontal className="h-4 w-4" /></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuLabel>Actions</DropdownMenuLabel>
                              <DropdownMenuItem onClick={() => handleEditClick(driver)}>Edit</DropdownMenuItem>
                              <DropdownMenuItem className="text-red-600" onClick={() => handleDeleteClick(driver)}>Delete</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
            )}
            {drivers.length === 0 && !isLoading && !error && (
                <div className="text-center py-8 text-gray-500">No drivers found.</div>
            )}
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently delete the driver {driverToDelete?.name}.</AlertDialogDescription>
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