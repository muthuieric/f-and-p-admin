"use client";

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2, Search, Package, CheckCircle2, Truck, MapPin, Clock } from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

type ShipmentStatus = {
  trackingNumber: string;
  status: string;
  destination: string;
  updatedAt: string;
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
      if (!response.ok) throw new Error('Shipment not found.');
      const data = await response.json();
      setShipment(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-slate-50 min-h-screen flex flex-col items-center justify-center p-4">
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-4">
          <Search className="h-8 w-8 text-blue-600" />
        </div>
        <h1 className="text-4xl font-bold text-slate-800 mb-2">Track Your Shipment</h1>
        <p className="text-slate-600">Enter your tracking number to see real-time status.</p>
      </div>

      <Card className="w-full max-w-xl shadow-xl border-0">
        <CardHeader>
          <CardTitle className="text-center">Enter Tracking Number</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 mb-6">
            <Input
              placeholder="e.g., FP123ABC"
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value.toUpperCase())}
              className="h-12 text-lg"
            />
            <Button onClick={handleTrack} disabled={isLoading} className="h-12 px-6 bg-blue-600 hover:bg-blue-700">
              {isLoading ? <Loader2 className="animate-spin" /> : "Track"}
            </Button>
          </div>

          {error && <div className="p-4 bg-red-50 text-red-600 rounded-lg text-center">{error}</div>}

          {shipment && (
            <div className="mt-6 border-t pt-6">
              <div className="flex items-center gap-4 mb-6 bg-slate-50 p-4 rounded-xl">
                <div className={`p-3 rounded-full ${shipment.status === 'Delivered' ? 'bg-green-100 text-green-600' : 'bg-blue-100 text-blue-600'}`}>
                  {shipment.status === 'Delivered' ? <CheckCircle2 className="h-8 w-8" /> : <Truck className="h-8 w-8" />}
                </div>
                <div>
                  <p className="text-sm text-slate-500 uppercase font-bold">Current Status</p>
                  <p className="text-2xl font-bold text-slate-900">{shipment.status}</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <Package className="h-5 w-5 text-slate-400" />
                  <div>
                    <p className="text-xs text-slate-500 font-bold uppercase">Tracking Number</p>
                    <p className="font-mono font-medium">{shipment.trackingNumber}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <MapPin className="h-5 w-5 text-slate-400" />
                  <div>
                    <p className="text-xs text-slate-500 font-bold uppercase">Destination</p>
                    <p className="font-medium">{shipment.destination}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Clock className="h-5 w-5 text-slate-400" />
                  <div>
                    <p className="text-xs text-slate-500 font-bold uppercase">Last Update</p>
                    <p className="font-medium">{new Date(shipment.updatedAt).toLocaleString()}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}