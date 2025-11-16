"use client";

import { useState, useEffect } from "react";
import { useAuth, useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { Loader2, Send } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

const API_URL = "http://localhost:4000/api";

export default function CreateShipmentPage() {
  const { getToken } = useAuth();
  const { user } = useUser();
  const router = useRouter();
  
  const [formData, setFormData] = useState({
    sender: '', // Sender name will be pre-filled
    senderEmail: '', // Sender email will be pre-filled
    receiverName: '',
    receiverPhone: '',
    destination: '',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pre-fill the form with the customer's known data
  useEffect(() => {
    if (user) {
      setFormData(prev => ({
        ...prev,
        sender: user.firstName || 'New Customer',
        senderEmail: user.primaryEmailAddress?.emailAddress || ''
      }));
    }
  }, [user]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { id, value } = e.target;
    setFormData(prev => ({ ...prev, [id]: value }));
  };

  const handleSubmit = async () => {
    setIsLoading(true);
    setError(null);

    // Basic validation
    if (!formData.sender || !formData.receiverName || !formData.destination) {
      setError("Please fill out Sender, Receiver Name, and Destination.");
      setIsLoading(false);
      return;
    }

    try {
      const token = await getToken();
      const response = await fetch(`${API_URL}/portal/my-shipments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to create shipment.");
      }

      // Success! Redirect to the main portal page.
      router.push('/portal');

    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>Create a New Shipment</CardTitle>
        <CardDescription>Fill out the details below to create a new shipment order. An admin will approve it and assign a driver.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-6">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="sender">Sender Name (Your Shop)</Label>
              <Input id="sender" value={formData.sender} onChange={handleInputChange} placeholder="e.g., My Boutique" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="senderEmail">Sender Email (For Alerts)</Label>
              <Input id="senderEmail" value={formData.senderEmail} onChange={handleInputChange} placeholder="For delivery alerts" />
            </div>
          </div>
          
          <div className="border-t border-gray-200 pt-6 grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="receiverName">Receiver's Name</Label>
              <Input id="receiverName" value={formData.receiverName} onChange={handleInputChange} placeholder="e.g., Jane Doe" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="receiverPhone">Receiver's Phone (Optional)</Label>
              <Input id="receiverPhone" value={formData.receiverPhone} onChange={handleInputChange} placeholder="e.g., 0712345678" />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="destination">Full Delivery Address</Label>
            <Input id="destination" value={formData.destination} onChange={handleInputChange} placeholder="e.g., 123 Main St, Westlands, Nairobi" />
          </div>

          {error && (
            <p className="text-red-500 text-sm">{error}</p>
          )}

          <Button onClick={handleSubmit} disabled={isLoading} className="w-full">
            {isLoading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Send className="mr-2 h-4 w-4" />
            )}
            Submit Shipment Request
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}