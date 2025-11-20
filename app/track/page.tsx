"use client";

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2, Search, Package, CheckCircle2, Truck, MapPin, Clock, ArrowRight } from 'lucide-react';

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
  
  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'Delivered':
        return {
          icon: <CheckCircle2 className="h-10 w-10 sm:h-12 sm:w-12" />,
          color: 'text-green-500',
          bgColor: 'bg-green-50',
          borderColor: 'border-green-200',
          description: 'Your package has been delivered successfully'
        };
      case 'In Transit':
        return {
          icon: <Truck className="h-10 w-10 sm:h-12 sm:w-12" />,
          color: 'text-blue-500',
          bgColor: 'bg-blue-50',
          borderColor: 'border-blue-200',
          description: 'Your package is on its way'
        };
      case 'Pending':
      default:
        return {
          icon: <Package className="h-10 w-10 sm:h-12 sm:w-12" />,
          color: 'text-gray-500',
          bgColor: 'bg-gray-50',
          borderColor: 'border-gray-200',
          description: 'Your package is being processed'
        };
    }
  };

  const statusConfig = shipment ? getStatusConfig(shipment.status) : null;

  return (
    <div className="bg-gradient-to-br from-slate-50 via-blue-50 to-slate-100 min-h-screen flex flex-col items-center justify-center p-4 sm:p-6 md:p-8">
      {/* Header Section */}
      <div className="text-center mb-6 sm:mb-8 md:mb-10 max-w-2xl px-4">
        <div className="inline-flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 bg-blue-100 rounded-full mb-4 sm:mb-6">
          <Search className="h-8 w-8 sm:h-10 sm:w-10 text-blue-600" />
        </div>
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-slate-800 mb-2 sm:mb-3">
          Track Your Shipment
        </h1>
        <p className="text-sm sm:text-base md:text-lg text-slate-600">
          Enter your tracking number below to see real-time status updates.
        </p>
      </div>

      {/* Search Card */}
      <Card className="w-full max-w-2xl shadow-xl border-0">
        <CardHeader className="pb-4 sm:pb-6">
          <CardTitle className="text-lg sm:text-xl md:text-2xl text-center text-slate-700">
            Enter Tracking Number
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-2">
            <Input
              type="text"
              placeholder="e.g., FP123ABC"
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === 'Enter' && handleTrack()}
              className="text-base sm:text-lg h-12 sm:h-14 px-4 border-2 focus:border-blue-500 transition-colors"
            />
            <Button 
              onClick={handleTrack} 
              disabled={isLoading} 
              className="h-12 sm:h-14 px-6 sm:px-8 text-base sm:text-lg font-semibold bg-blue-600 hover:bg-blue-700 whitespace-nowrap"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin mr-2" />
                  <span className="hidden sm:inline">Tracking...</span>
                </>
              ) : (
                <>
                  <Search className="h-5 w-5 sm:mr-2" />
                  <span className="hidden sm:inline">Track Package</span>
                  <span className="sm:hidden">Track</span>
                </>
              )}
            </Button>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mt-4 sm:mt-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-600 text-center font-medium text-sm sm:text-base">{error}</p>
            </div>
          )}

          {/* Shipment Results */}
          {shipment && statusConfig && (
            <div className="mt-6 sm:mt-8">
              {/* Status Header */}
              <div className={`${statusConfig.bgColor} ${statusConfig.borderColor} border-2 rounded-2xl p-4 sm:p-6 mb-4 sm:mb-6`}>
                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
                  <div className={`${statusConfig.color} p-3 sm:p-4 bg-white rounded-xl shadow-sm`}>
                    {statusConfig.icon}
                  </div>
                  <div className="flex-1 text-center sm:text-left">
                    <p className="text-xs sm:text-sm text-slate-500 font-medium uppercase tracking-wide mb-1">
                      Current Status
                    </p>
                    <p className={`text-2xl sm:text-3xl md:text-4xl font-bold ${statusConfig.color} mb-1 sm:mb-2`}>
                      {shipment.status}
                    </p>
                    <p className="text-xs sm:text-sm text-slate-600">
                      {statusConfig.description}
                    </p>
                  </div>
                </div>
              </div>

              {/* Shipment Details */}
              <div className="space-y-3 sm:space-y-4">
                {/* Tracking Number */}
                <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 hover:border-blue-300 transition-colors">
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-slate-100 rounded-lg">
                      <Package className="h-5 w-5 text-slate-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-slate-500 uppercase tracking-wide mb-1">
                        Tracking Number
                      </p>
                      <p className="text-base sm:text-lg font-mono font-bold text-slate-800 break-all">
                        {shipment.trackingNumber}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Destination */}
                <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 hover:border-blue-300 transition-colors">
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-blue-100 rounded-lg">
                      <MapPin className="h-5 w-5 text-blue-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-slate-500 uppercase tracking-wide mb-1">
                        Destination
                      </p>
                      <p className="text-base sm:text-lg font-semibold text-slate-800 break-words">
                        {shipment.destination}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Last Updated */}
                <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 hover:border-blue-300 transition-colors">
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-purple-100 rounded-lg">
                      <Clock className="h-5 w-5 text-purple-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-slate-500 uppercase tracking-wide mb-1">
                        Last Updated
                      </p>
                      <p className="text-base sm:text-lg font-semibold text-slate-800">
                        {new Date(shipment.updatedAt).toLocaleString('en-US', {
                          dateStyle: 'medium',
                          timeStyle: 'short'
                        })}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Track Another Button */}
              <Button
                onClick={() => {
                  setShipment(null);
                  setTrackingNumber('');
                  setError(null);
                }}
                variant="outline"
                className="w-full mt-4 sm:mt-6 h-12 sm:h-14 text-base sm:text-lg font-semibold border-2 hover:bg-slate-50"
              >
                Track Another Package
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Help Text */}
      <p className="text-xs sm:text-sm text-slate-500 text-center mt-6 sm:mt-8 max-w-md px-4">
        Need help? Contact our support team or visit our FAQ section for assistance.
      </p>
    </div>
  );
}