"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { useApiClient } from "@/lib/api";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { ArrowLeft, Send, MapPin, Package, CreditCard, User, Loader2, Smartphone, Map as MapIcon } from "lucide-react"; 
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import Link from "next/link";
import { io } from "socket.io-client";

// Connect to backend Socket
const socket = io(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000", {
  transports: ['websocket', 'polling'], 
  autoConnect: true
});

const LocationPicker = dynamic(
  () => import("@/components/common/LocationPicker"),
  { 
    ssr: false,
    loading: () => (
      <div className="h-[500px] flex items-center justify-center bg-slate-100 rounded-lg">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }
);

// --- FIX: Define the expected API response structure ---
interface CreateShipmentResponse {
  success: boolean;
  trackingNumber: string;
  shipmentId: string;
  mpesaResponse?: {
    CheckoutRequestID: string;
    ResponseCode: string;
    CustomerMessage: string;
  };
  paymentError?: string;
}

function CreateShipmentPage() {
  const api = useApiClient();
  const { user } = useUser();
  const router = useRouter();
  
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  
  // Payment State
  const [isWaitingForPayment, setIsWaitingForPayment] = useState(false);
  const [checkoutId, setCheckoutId] = useState<string | null>(null);
  const [currentShipmentId, setCurrentShipmentId] = useState<string | null>(null);

  // Map state
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [mapField, setMapField] = useState<'pickupAddress' | 'destination' | null>(null);

  // --- STRATEGY 1: SOCKET LISTENER ---
  useEffect(() => {
    if (!checkoutId) return;

    const handlePaymentUpdate = (data: any) => {
      if (data.checkoutRequestId === checkoutId) {
        if (data.status === 'success') {
          handleSuccess(data.receipt);
        } else {
          handleFailure(data.reason);
        }
      }
    };

    socket.on("payment_update", handlePaymentUpdate);
    return () => { socket.off("payment_update", handlePaymentUpdate); };
  }, [checkoutId]);

  // --- STRATEGY 2: POLLING BACKUP ---
  useEffect(() => {
    let interval: NodeJS.Timeout;

    if (isWaitingForPayment && currentShipmentId) {
      console.log("🔄 Starting polling for shipment:", currentShipmentId);
      interval = setInterval(async () => {
        try {
          // This calls the status endpoint
          const statusData = await api.get<{paymentStatus: string, mpesaReceipt: string, failureReason: string}>(`/portal/status/${currentShipmentId}`);
          
          if (statusData.paymentStatus === 'Paid') {
            handleSuccess(statusData.mpesaReceipt);
          } else if (statusData.paymentStatus === 'Failed') {
            handleFailure(statusData.failureReason || 'Payment failed');
          }
        } catch (e: any) {
          // If 404, it means backend deleted the shipment (Rollback)
          if (e.status === 404 || e.message?.includes('not found')) {
             handleFailure("Payment cancelled or timed out");
          }
        }
      }, 3000); // Check every 3 seconds
    }

    return () => clearInterval(interval);
  }, [isWaitingForPayment, currentShipmentId]);

  // Common Success Handler
  const handleSuccess = (receipt: string) => {
    setIsWaitingForPayment(false);
    setLoading(false);
    setTimeout(() => {
      alert(`✅ Payment Received! Receipt: ${receipt}`);
      router.push("/portal"); 
    }, 100);
  };

  // Common Failure Handler
  const handleFailure = (reason: string) => {
    setIsWaitingForPayment(false);
    setLoading(false);
    
    setCheckoutId(null);
    setCurrentShipmentId(null);

    setTimeout(() => {
      alert(`❌ Payment Failed: ${reason}. Please try again.`);
    }, 100);
  };

  const [formData, setFormData] = useState({
    senderName: user?.fullName || '',
    senderPhone: '',
    pickupAddress: '',
    senderEmail: user?.primaryEmailAddress?.emailAddress || '',
    receiverName: '',
    receiverPhone: '',
    destination: '',
    packageType: 'Parcel',
    weight: '',
    specialInstructions: '',
    paymentMethod: 'Prepaid',
    mpesaNumber: '' 
  });

  const handleChange = (key: string, value: string) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const openMapPicker = (field: 'pickupAddress' | 'destination') => {
    setMapField(field);
    setIsMapOpen(true);
  };

  const handleLocationSelect = (address: string) => {
    if (mapField) {
      setFormData(prev => ({ ...prev, [mapField]: address }));
    }
    setIsMapOpen(false);
    setMapField(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setProgress(10); 

    if (formData.paymentMethod === 'Prepaid' && !formData.mpesaNumber) {
      alert("Please enter a valid M-Pesa number.");
      setLoading(false);
      return;
    }

    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 90) return prev;
        return prev + Math.floor(Math.random() * 10);
      });
    }, 150);
    
    try {
      const payload = {
        ...formData,
        sender: user?.firstName || 'Customer', 
      };

      // --- FIX: Added <CreateShipmentResponse> generic here ---
      const response = await api.post<CreateShipmentResponse>("/portal/my-shipments", payload);
      
      clearInterval(interval);
      setProgress(100);

      // Now TypeScript knows 'response' has 'mpesaResponse'
      if (formData.paymentMethod === 'Prepaid' && response.mpesaResponse) {
        setCheckoutId(response.mpesaResponse.CheckoutRequestID);
        setCurrentShipmentId(response.shipmentId);
        setIsWaitingForPayment(true);
      } else {
        if (response.paymentError) alert(response.paymentError);
        setTimeout(() => router.push("/portal"), 300);
      }

    } catch (err: any) {
      clearInterval(interval);
      setLoading(false);
      setProgress(0);
      alert(err.message || "Failed to create shipment. Please try again.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-8 flex justify-center pb-20">
      <div className="w-full max-w-3xl">
        <Link href="/portal" className="flex items-center text-sm text-slate-500 mb-6 hover:text-blue-600 transition-colors w-fit">
          <ArrowLeft className="h-4 w-4 mr-1" /> Back to Portal
        </Link>

        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">Create New Shipment</h1>
          <p className="text-slate-500">Fill in the details below to schedule a pickup.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          
          <Card className="border-0 shadow-md">
            <CardHeader className="pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2 text-blue-600">
                <User className="h-5 w-5" />
                <CardTitle className="text-lg">Pickup Information</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="pt-6 grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Sender Name</Label>
                <Input required value={formData.senderName} onChange={e => handleChange('senderName', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Sender Phone</Label>
                <Input required placeholder="+254..." value={formData.senderPhone} onChange={e => handleChange('senderPhone', e.target.value)} />
              </div>
              
              <div className="space-y-2 md:col-span-2">
                <Label>Pickup Address</Label>
                <div className="flex gap-2">
                  <Input 
                    required 
                    placeholder="Building, Floor, Street Name" 
                    value={formData.pickupAddress} 
                    onChange={e => handleChange('pickupAddress', e.target.value)} 
                  />
                  <Button type="button" variant="outline" size="icon" onClick={() => openMapPicker('pickupAddress')} title="Pick on Map">
                    <MapIcon className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-md">
            <CardHeader className="pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2 text-green-600">
                <MapPin className="h-5 w-5" />
                <CardTitle className="text-lg">Delivery Details</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="pt-6 grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Receiver Name</Label>
                <Input required value={formData.receiverName} onChange={e => handleChange('receiverName', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Receiver Phone</Label>
                <Input required placeholder="+254..." value={formData.receiverPhone} onChange={e => handleChange('receiverPhone', e.target.value)} />
              </div>
              
              <div className="space-y-2 md:col-span-2">
                <Label>Delivery Destination</Label>
                <div className="flex gap-2">
                  <Input 
                    required 
                    placeholder="Where should we drop it?" 
                    value={formData.destination} 
                    onChange={e => handleChange('destination', e.target.value)} 
                  />
                  <Button type="button" variant="outline" size="icon" onClick={() => openMapPicker('destination')} title="Pick on Map">
                    <MapIcon className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-md">
            <CardHeader className="pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2 text-purple-600">
                <Package className="h-5 w-5" />
                <CardTitle className="text-lg">Package & Payment</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Package Type</Label>
                  <Select value={formData.packageType} onValueChange={v => handleChange('packageType', v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Parcel">Parcel (Small)</SelectItem>
                      <SelectItem value="Box">Box (Medium/Large)</SelectItem>
                      <SelectItem value="Document">Document</SelectItem>
                      <SelectItem value="Fragile">Fragile Item</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Approx. Weight (Optional)</Label>
                  <Input placeholder="e.g. 5kg" value={formData.weight} onChange={e => handleChange('weight', e.target.value)} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Special Instructions</Label>
                <Textarea 
                  placeholder="Gate codes, fragility warnings, landmarks..." 
                  value={formData.specialInstructions} 
                  onChange={e => handleChange('specialInstructions', e.target.value)} 
                />
              </div>
              <div className="space-y-3 pt-2">
                <Label className="flex items-center gap-2"><CreditCard className="h-4 w-4"/> Payment Method</Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div 
                    className={`border rounded-lg p-4 cursor-pointer transition-all ${formData.paymentMethod === 'Prepaid' ? 'border-green-600 bg-green-50 ring-1 ring-green-600' : 'hover:border-slate-300'}`}
                    onClick={() => handleChange('paymentMethod', 'Prepaid')}
                  >
                    <div className="font-semibold text-slate-900">M-Pesa (Prepaid)</div>
                    <div className="text-xs text-slate-500">Pay via STK Push now</div>
                  </div>
                  <div 
                    className={`border rounded-lg p-4 cursor-pointer transition-all ${formData.paymentMethod === 'COD' ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600' : 'hover:border-slate-300'}`}
                    onClick={() => handleChange('paymentMethod', 'COD')}
                  >
                    <div className="font-semibold text-slate-900">Cash on Delivery</div>
                    <div className="text-xs text-slate-500">Pay driver upon pickup</div>
                  </div>
                </div>
                {formData.paymentMethod === 'Prepaid' && (
                  <div className="mt-4 animate-in fade-in slide-in-from-top-2">
                    <Label htmlFor="mpesaNumber" className="flex items-center gap-2 text-green-700">
                      <Smartphone className="h-4 w-4" /> M-Pesa Number for Payment
                    </Label>
                    <Input 
                      id="mpesaNumber"
                      placeholder="e.g., 254712345678" 
                      value={formData.mpesaNumber} 
                      onChange={e => handleChange('mpesaNumber', e.target.value)} 
                      className="mt-1 border-green-200 focus:border-green-500 focus:ring-green-200"
                    />
                    <p className="text-xs text-slate-500 mt-1">
                      You will receive a prompt on this phone to enter your PIN.
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Button 
            type="submit" 
            size="lg" 
            className={`w-full text-lg h-12 shadow-lg transition-all duration-200 ${
              isWaitingForPayment ? 'bg-yellow-500 hover:bg-yellow-600' : 'bg-blue-600 hover:bg-blue-700'
            }`} 
            disabled={loading}
          >
            {loading ? (
              <div className="flex items-center gap-2">
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>
                  {isWaitingForPayment 
                    ? 'Check your phone for PIN...' 
                    : `Processing... ${progress > 0 ? progress + '%' : ''}`}
                </span>
              </div>
            ) : (
              <><Send className="mr-2 h-5 w-4" /> Submit Request</>
            )}
          </Button>
        </form>
      </div>

      <Dialog open={isMapOpen} onOpenChange={setIsMapOpen}>
        <DialogContent className="sm:max-w-[700px] p-0 overflow-hidden bg-white">
          <DialogHeader className="p-4 pb-0 bg-white border-b">
            <DialogTitle>Select Location</DialogTitle>
            <DialogDescription>Search or click on the map to set the location.</DialogDescription>
          </DialogHeader>
          <div className="p-0">
            <LocationPicker 
              onSelect={handleLocationSelect} 
              onCancel={() => setIsMapOpen(false)} 
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default CreateShipmentPage;