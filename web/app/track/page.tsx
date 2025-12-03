"use client";

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { 
  Loader2, Search, Package, CheckCircle2, Truck, MapPin, Clock, 
  AlertTriangle, Hourglass, Box, Warehouse, User, Phone, CreditCard, 
  FileText, Weight 
} from 'lucide-react';

// Use environment variable or fallback
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api";

type ShipmentStatus = {
  trackingNumber: string;
  status: 'Pending' | 'Collected' | 'Warehouse' | 'In Transit' | 'Delivered' | 'Failed';
  updatedAt: string;
  createdAt: string;
  failureReason?: string | null;
  
  // Delivery Details
  destination: string;
  receiverName: string;
  receiverPhone?: string;

  // Pickup Details
  pickupAddress?: string;
  senderName?: string;
  senderPhone?: string;

  // Package Details
  packageType?: string;
  weight?: string;
  specialInstructions?: string;

  // Payment Details
  paymentMethod?: string;
  amount?: number;
  paymentStatus?: string;
};

export default function TrackPage() {
  const [trackingNumber, setTrackingNumber] = useState('');
  const [shipment, setShipment] = useState<ShipmentStatus | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTrack = async () => {
    if (!trackingNumber.trim()) return;
    setIsLoading(true);
    setError(null);
    setShipment(null);

    try {
      const response = await fetch(`${API_URL}/track/${trackingNumber.trim()}`);
      
      if (!response.ok) {
        if (response.status === 404) throw new Error('Shipment not found. Please check the tracking number.');
        throw new Error('Failed to track shipment.');
      }
      
      const data = await response.json();
      setShipment(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'Delivered': return { color: 'bg-green-100 text-green-600', icon: CheckCircle2 };
      case 'Failed': return { color: 'bg-red-100 text-red-600', icon: AlertTriangle };
      case 'Pending': return { color: 'bg-yellow-100 text-yellow-600', icon: Hourglass };
      case 'Collected': return { color: 'bg-indigo-100 text-indigo-600', icon: Box };
      case 'Warehouse': return { color: 'bg-purple-100 text-purple-600', icon: Warehouse };
      case 'In Transit':
      default: return { color: 'bg-blue-100 text-blue-600', icon: Truck };
    }
  };

  const statusConfig = shipment ? getStatusConfig(shipment.status) : null;
  const StatusIcon = statusConfig ? statusConfig.icon : Truck;

  return (
    <div className="bg-slate-50 min-h-screen flex flex-col items-center py-12 px-4">
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-4 shadow-sm">
          <Search className="h-8 w-8 text-blue-600" />
        </div>
        <h1 className="text-4xl font-extrabold text-slate-900 mb-2 tracking-tight">Track Your Shipment</h1>
        <p className="text-slate-500 max-w-md mx-auto">Enter your tracking number (e.g. FP123456) to see real-time updates.</p>
      </div>

      <Card className="w-full max-w-2xl shadow-xl border-0 overflow-hidden mb-8">
        <CardHeader className="bg-white border-b border-slate-50 pb-6">
          <CardTitle className="text-center text-lg text-slate-700">Enter Tracking Number</CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="flex gap-3 mb-2">
            <Input
              placeholder="FP..."
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value.toUpperCase())}
              className="h-12 text-lg font-mono uppercase placeholder:normal-case"
              onKeyDown={(e) => e.key === 'Enter' && handleTrack()}
            />
            <Button onClick={handleTrack} disabled={isLoading} className="h-12 px-8 bg-blue-600 hover:bg-blue-700 text-base font-semibold shadow-md transition-all">
              {isLoading ? <Loader2 className="animate-spin" /> : "Track"}
            </Button>
          </div>
          {error && (
            <div className="mt-4 p-4 bg-red-50 text-red-600 rounded-xl text-center border border-red-100 flex items-center justify-center gap-2 animate-in fade-in slide-in-from-top-2">
              <AlertTriangle className="h-5 w-5" /> {error}
            </div>
          )}
        </CardContent>
      </Card>

      {shipment && statusConfig && (
        <div className="w-full max-w-2xl space-y-6 animate-in fade-in zoom-in-95 duration-300 pb-20">
          
          {/* 1. Status Overview Card */}
          <Card className="border-0 shadow-md overflow-hidden">
            <div className={`h-2 w-full ${statusConfig.color.replace('text-', 'bg-').split(' ')[0].replace('100', '500')}`} />
            <CardContent className="p-6">
              <div className="flex flex-col items-center text-center">
                <div className={`p-4 rounded-full shadow-sm mb-4 ${statusConfig.color}`}>
                  <StatusIcon className="h-10 w-10" />
                </div>
                <p className="text-xs text-slate-500 uppercase font-bold tracking-wider mb-1">Current Status</p>
                <p className="text-3xl font-bold text-slate-900 mb-2">{shipment.status}</p>
                <p className="text-sm text-slate-500 font-medium">Last updated: {new Date(shipment.updatedAt).toLocaleString()}</p>
                
                {shipment.status === 'Failed' && shipment.failureReason && (
                  <div className="mt-4 inline-flex items-center gap-2 bg-red-50 text-red-700 px-4 py-2 rounded-lg text-sm font-medium border border-red-200">
                    <AlertTriangle className="h-4 w-4" />
                    <span>Reason: {shipment.failureReason}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* 2. Route Information */}
          <div className="grid md:grid-cols-2 gap-6">
            {/* Pickup */}
            <Card className="border-0 shadow-sm">
              <CardHeader className="pb-3 border-b border-slate-50">
                <div className="flex items-center gap-2 text-blue-600 font-semibold">
                  <Package className="h-5 w-5" /> <span>Pickup Details</span>
                </div>
              </CardHeader>
              <CardContent className="pt-4 space-y-3">
                <div className="flex gap-3">
                  <User className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-500 font-bold uppercase">Sender</p>
                    <p className="font-medium text-slate-900">{shipment.senderName || 'N/A'}</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <MapPin className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-500 font-bold uppercase">Address</p>
                    <p className="text-sm text-slate-700">{shipment.pickupAddress || 'N/A'}</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <Phone className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-500 font-bold uppercase">Contact</p>
                    <p className="text-sm text-slate-700">{shipment.senderPhone || 'N/A'}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Delivery */}
            <Card className="border-0 shadow-sm">
              <CardHeader className="pb-3 border-b border-slate-50">
                <div className="flex items-center gap-2 text-green-600 font-semibold">
                  <MapPin className="h-5 w-5" /> <span>Delivery Details</span>
                </div>
              </CardHeader>
              <CardContent className="pt-4 space-y-3">
                <div className="flex gap-3">
                  <User className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-500 font-bold uppercase">Receiver</p>
                    <p className="font-medium text-slate-900">{shipment.receiverName || 'N/A'}</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <MapPin className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-500 font-bold uppercase">Destination</p>
                    <p className="text-sm text-slate-700">{shipment.destination}</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <Phone className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-500 font-bold uppercase">Contact</p>
                    <p className="text-sm text-slate-700">{shipment.receiverPhone || 'N/A'}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* 3. Package & Payment Info */}
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-3 border-b border-slate-50">
              <div className="flex items-center gap-2 text-purple-600 font-semibold">
                <FileText className="h-5 w-5" /> <span>Package & Payment</span>
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="grid grid-cols-2 gap-y-6 gap-x-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-slate-500 mb-1">
                    <Box className="h-4 w-4" /> <span className="text-xs font-bold uppercase">Type</span>
                  </div>
                  <p className="font-medium text-slate-900">{shipment.packageType || 'Standard'}</p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-slate-500 mb-1">
                    <Weight className="h-4 w-4" /> <span className="text-xs font-bold uppercase">Weight</span>
                  </div>
                  <p className="font-medium text-slate-900">{shipment.weight || 'N/A'}</p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-slate-500 mb-1">
                    <CreditCard className="h-4 w-4" /> <span className="text-xs font-bold uppercase">Payment Method</span>
                  </div>
                  <p className="font-medium text-slate-900">{shipment.paymentMethod || 'N/A'}</p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-slate-500 mb-1">
                    <CheckCircle2 className="h-4 w-4" /> <span className="text-xs font-bold uppercase">Payment Status</span>
                  </div>
                  <span className={`inline-flex px-2 py-0.5 rounded text-xs font-bold border ${shipment.paymentStatus === 'Paid' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                    {shipment.paymentStatus || 'Pending'}
                  </span>
                </div>

                {shipment.specialInstructions && (
                  <div className="col-span-2 pt-2 border-t border-slate-50 mt-2">
                    <p className="text-xs text-slate-500 font-bold uppercase mb-1">Special Instructions</p>
                    <p className="text-sm text-slate-700 bg-slate-50 p-3 rounded-lg italic">
                      "{shipment.specialInstructions}"
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

        </div>
      )}
    </div>
  );
}