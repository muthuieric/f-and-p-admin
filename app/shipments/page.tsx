"use client"; 

import { useState, useEffect } from "react";
import { PlusCircle, MoreHorizontal, Loader2, ExternalLink } from "lucide-react";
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

type Shipment = {
  id: string;
  trackingNumber: string;
  status: string;
  sender: string;
  receiverName: string;
  receiverPhone: string | null;
  destination: string;
  signatureUrl: string | null; // Added the signature URL field
  createdAt: string;
};

const getStatusVariant = (status: string): "default" | "secondary" | "destructive" | "outline" => {
    switch (status) {
        case "Delivered": return "default";
        case "In Transit": return "secondary";
        case "Pending": return "outline";
        case "Delayed": return "destructive";
        default: return "outline";
    }
}

export default function ShipmentsPage() {
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({ sender: '', receiverName: '', receiverPhone: '', destination: '', status: 'Pending' });
  const [editingShipment, setEditingShipment] = useState<Shipment | null>(null);
  const [isFormDialogOpen, setIsFormDialogOpen] = useState(false);
  
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [shipmentToDelete, setShipmentToDelete] = useState<Shipment | null>(null);

  const fetchShipments = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_URL}/shipments`);
      if (!response.ok) throw new Error('Failed to fetch shipments.');
      const data = await response.json();
      setShipments(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchShipments();
  }, []);

  useEffect(() => {
    if (editingShipment) {
      setFormData({
        sender: editingShipment.sender,
        receiverName: editingShipment.receiverName,
        receiverPhone: editingShipment.receiverPhone || '',
        destination: editingShipment.destination,
        status: editingShipment.status,
      });
    } else {
      setFormData({ sender: '', receiverName: '', receiverPhone: '', destination: '', status: 'Pending' });
    }
  }, [editingShipment, isFormDialogOpen]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { id, value } = e.target;
    setFormData(prev => ({ ...prev, [id]: value }));
  };

  const handleSelectChange = (value: string) => {
    setFormData(prev => ({ ...prev, status: value }));
  };

  const handleSubmit = async () => {
    if (!formData.sender || !formData.receiverName || !formData.destination) {
      alert("Please fill out sender, receiver, and destination fields.");
      return;
    }

    const method = editingShipment ? 'PUT' : 'POST';
    const url = editingShipment ? `${API_URL}/shipments/${editingShipment.id}` : `${API_URL}/shipments`;

    try {
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save shipment.');
      }
      
      setIsFormDialogOpen(false);
      setEditingShipment(null);
      await fetchShipments();
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };

  const handleDeleteClick = (shipment: Shipment) => {
    setShipmentToDelete(shipment);
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!shipmentToDelete) return;
    try {
      const response = await fetch(`${API_URL}/shipments/${shipmentToDelete.id}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete shipment.');
      
      setIsDeleteDialogOpen(false);
      setShipmentToDelete(null);
      await fetchShipments();
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };
  
  const handleAddClick = () => {
    setEditingShipment(null);
    setIsFormDialogOpen(true);
  };

  const handleEditClick = (shipment: Shipment) => {
    setEditingShipment(shipment);
    setIsFormDialogOpen(true);
  };

  return (
    <>
      <div className="space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Shipments</h2>
            <p className="text-gray-500">Track and manage all customer shipments.</p>
          </div>
          <Button onClick={handleAddClick}><PlusCircle className="mr-2 h-4 w-4" /> Add Shipment</Button>
        </div>

        <Dialog open={isFormDialogOpen} onOpenChange={setIsFormDialogOpen}>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>{editingShipment ? 'Edit Shipment' : 'Create New Shipment'}</DialogTitle>
                <DialogDescription>
                  {editingShipment 
                    ? `Update details for tracking #${editingShipment.trackingNumber}.`
                    : 'A tracking number will be generated automatically.'
                  }
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                 <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="sender" className="text-right">Sender</Label>
                  <Input id="sender" value={formData.sender} onChange={handleInputChange} className="col-span-3" />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="receiverName" className="text-right">Receiver Name</Label>
                  <Input id="receiverName" value={formData.receiverName} onChange={handleInputChange} className="col-span-3" />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="receiverPhone" className="text-right">Receiver Phone</Label>
                  <Input id="receiverPhone" value={formData.receiverPhone || ''} onChange={handleInputChange} className="col-span-3" />
                </div>
                 <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="destination" className="text-right">Destination</Label>
                  <Input id="destination" value={formData.destination} onChange={handleInputChange} className="col-span-3" />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="status" className="text-right">Status</Label>
                   <Select value={formData.status} onValueChange={handleSelectChange}>
                    <SelectTrigger className="col-span-3"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Pending">Pending</SelectItem>
                      <SelectItem value="In Transit">In Transit</SelectItem>
                      <SelectItem value="Delivered">Delivered</SelectItem>
                      <SelectItem value="Delayed">Delayed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button type="submit" onClick={handleSubmit}>
                  {editingShipment ? 'Save Changes' : 'Create Shipment'}
                </Button>
              </DialogFooter>
            </DialogContent>
        </Dialog>

        <Card>
          <CardHeader>
            <CardTitle>Shipment History</CardTitle>
            <CardDescription>A list of all shipments in the system.</CardDescription>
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
                      <TableHead>Tracking #</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Sender</TableHead>
                      <TableHead>Receiver</TableHead>
                      <TableHead>POD</TableHead> {/* New Column */}
                      <TableHead><span className="sr-only">Actions</span></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {shipments.map((shipment) => (
                      <TableRow key={shipment.id}>
                        <TableCell className="font-medium">{shipment.trackingNumber}</TableCell>
                        <TableCell><Badge variant={getStatusVariant(shipment.status)}>{shipment.status}</Badge></TableCell>
                        <TableCell>{shipment.sender}</TableCell>
                        <TableCell>{shipment.receiverName}</TableCell>
                        {/* New Cell with conditional link */}
                        <TableCell>
                          {shipment.signatureUrl ? (
                            <a href={shipment.signatureUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex items-center">
                              View <ExternalLink className="h-4 w-4 ml-1" />
                            </a>
                          ) : (
                            <span className="text-gray-400">N/A</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button aria-haspopup="true" size="icon" variant="ghost"><MoreHorizontal className="h-4 w-4" /></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuLabel>Actions</DropdownMenuLabel>
                              <DropdownMenuItem onClick={() => handleEditClick(shipment)}>Edit</DropdownMenuItem>
                              <DropdownMenuItem className="text-red-600" onClick={() => handleDeleteClick(shipment)}>Delete</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
            )}
            {shipments.length === 0 && !isLoading && !error && (
                <div className="text-center py-8 text-gray-500">No shipments found.</div>
            )}
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete tracking number {shipmentToDelete?.trackingNumber}.
            </AlertDialogDescription>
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

