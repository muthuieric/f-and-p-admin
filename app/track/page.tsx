"use client";

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2, Search, Package, CheckCircle2, Truck } from 'lucide-react';

const API_URL = "http://localhost:4000/api";

type ShipmentStatus = {
  trackingNumber: string;
  status: string;
  destination: string;
  createdAt: string;
  updatedAt: string;
  delivered: boolean;
};

export default function TrackPage() {
  const [trackingNumber, setTrackingNumber] = useState('');
  const [shipment, setShipment] = useState<ShipmentStatus | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTrack = async () => {
    if (!trackingNumber.trim()) {
      setError('Please enter a tracking number.');
      return;
    }
    setIsLoading(true);
    setError(null);
    setShipment(null);

    try {
      const response = await fetch(`${API_URL}/track/${trackingNumber.trim()}`);
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('No shipment found with that tracking number.');
        }
        throw new Error('Failed to fetch shipment status. Please try again later.');
      }
      const data = await response.json();
      setShipment(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };
  
  const getStatusIcon = (status: string) => {
    switch (status) {
        case 'Delivered': return <CheckCircle2 className="h-8 w-8 text-green-500" />;
        case 'In Transit': return <Truck className="h-8 w-8 text-blue-500" />;
        case 'Pending':
        default:
            return <Package className="h-8 w-8 text-gray-500" />;
    }
  }

  return (
    <div className="bg-slate-50 min-h-screen flex flex-col items-center justify-center p-4">
       <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-slate-800">Track Your Shipment</h1>
            <p className="text-slate-600 mt-2">Enter your tracking number below to see the latest status.</p>
        </div>
      <Card className="w-full max-w-lg">
        <CardHeader>
          <div className="flex space-x-2">
            <Input
              type="text"
              placeholder="e.g., FP123ABC"
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleTrack()}
              className="text-lg"
            />
            <Button onClick={handleTrack} disabled={isLoading} className="text-lg">
              {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
              <span className="ml-2">Track</span>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {error && <p className="text-red-500 text-center font-medium">{error}</p>}
          {shipment && (
            <div className="mt-4 border-t pt-4">
                <div className="flex items-center space-x-4">
                    <div>{getStatusIcon(shipment.status)}</div>
                    <div>
                        <p className="text-sm text-gray-500">Status</p>
                        <p className="text-2xl font-bold text-slate-800">{shipment.status}</p>
                    </div>
                </div>
                <div className="mt-6 space-y-4">
                    <div>
                        <p className="text-sm font-semibold text-gray-600">Tracking Number</p>
                        <p className="text-gray-800">{shipment.trackingNumber}</p>
                    </div>
                    <div>
                        <p className="text-sm font-semibold text-gray-600">Destination</p>
                        <p className="text-gray-800">{shipment.destination}</p>
                    </div>
                     <div>
                        <p className="text-sm font-semibold text-gray-600">Last Updated</p>
                        <p className="text-gray-800">{new Date(shipment.updatedAt).toLocaleString()}</p>
                    </div>
                </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
