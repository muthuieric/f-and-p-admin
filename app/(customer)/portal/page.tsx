"use client";

import { useState, useEffect } from "react";
import { useUser, useAuth } from "@clerk/nextjs";
import { Loader2, ExternalLink } from "lucide-react";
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

// This should point to your backend server
const API_URL = "http://localhost:4000/api";

// Define the type for a shipment (matching our API response)
type Shipment = {
  id: string;
  trackingNumber: string;
  status: string;
  sender: string;
  receiverName: string;
  destination: string;
  signatureUrl: string | null;
};

// Helper to get badge color based on status
const getStatusVariant = (status: string): "default" | "secondary" | "destructive" | "outline" => {
    switch (status) {
        case "Delivered": return "default";
        case "In Transit": return "secondary";
        case "Pending": return "outline";
        case "Delayed": return "destructive";
        default: return "outline";
    }
}

export default function CustomerDashboard() {
  const { user } = useUser();
  const { getToken } = useAuth(); // Get the function to retrieve the token

  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchCustomerShipments = async () => {
      setIsLoading(true);
      setError(null);
      
      // We need to wait for the token to be available
      const token = await getToken();
      if (!token) {
        setIsLoading(false);
        setError("Authentication token not found.");
        return;
      }
      
      try {
        const response = await fetch(`${API_URL}/portal/my-shipments`, {
          headers: {
            // Send the token to the backend for authorization
            'Authorization': `Bearer ${token}`
          }
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to fetch your shipments.");
        }
        
        const data = await response.json();
        setShipments(data);

      } catch (err: any) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };

    // getToken is now a dependency
    if (getToken) {
      fetchCustomerShipments();
    }
  }, [getToken]);

  return (
    <div>
      <h2 className="text-3xl font-bold tracking-tight">
        Welcome, {user?.firstName || "Customer"}!
      </h2>
      {/* --- THIS IS THE FIX --- */}
      <p className="text-gray-600 mt-2 mb-6">
        Here is a list of all your current and past shipments.
      </p>

      <Card>
        <CardHeader>
          <CardTitle>My Shipments</CardTitle>
          <CardDescription>A history of all your created shipments.</CardDescription>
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
                    <TableHead>Destination</TableHead>
                    <TableHead>POD</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shipments.map((shipment) => (
                    <TableRow key={shipment.id}>
                      <TableCell className="font-medium">{shipment.trackingNumber}</TableCell>
                      <TableCell><Badge variant={getStatusVariant(shipment.status)}>{shipment.status}</Badge></TableCell>
                      <TableCell>{shipment.sender}</TableCell>
                      <TableCell>{shipment.receiverName}</TableCell>
                      <TableCell>{shipment.destination}</TableCell>
                      <TableCell>
                        {shipment.signatureUrl ? (
                          <a href={shipment.signatureUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex items-center">
                            View <ExternalLink className="h-4 w-4 ml-1" />
                          </a>
                        ) : (
                          <span className="text-gray-400">N/A</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
          )}
          {shipments.length === 0 && !isLoading && !error && (
              <div className="text-center py-8 text-gray-500">You have not created any shipments yet.</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}