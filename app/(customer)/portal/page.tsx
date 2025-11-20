"use client";

import { useState, useEffect } from "react";
import { useUser } from "@clerk/nextjs";
import { useApiClient } from "@/lib/api";
import { Shipment } from "@/types";
import { Package, Plus, Search, MapPin, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import Link from "next/link";

export default function CustomerPortal() {
  const { user } = useUser();
  const api = useApiClient();
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const data = await api.get<Shipment[]>("/portal/my-shipments");
        setShipments(data);
      } catch (e) {
        console.error(e);
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, []);

  const filtered = shipments.filter(s => s.trackingNumber.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Welcome, {user?.firstName}</h1>
          <p className="text-slate-500">Track and manage your deliveries</p>
        </div>
        <Link href="/portal/create">
          <Button className="bg-blue-600"><Plus className="mr-2 h-4 w-4"/> New Shipment</Button>
        </Link>
      </div>

      <div className="relative mb-6">
        <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
        <Input 
          placeholder="Search by tracking number..." 
          className="pl-9 bg-white h-12" 
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {isLoading ? (
        <p className="text-center py-10 text-slate-500">Loading your shipments...</p>
      ) : (
        <div className="space-y-4">
          {filtered.map(shipment => (
            <Card key={shipment.id} className="border-0 shadow-sm hover:shadow-md transition-shadow">
              <CardContent className="p-5 flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
                <div className="flex items-start gap-4">
                  <div className="h-12 w-12 bg-blue-50 rounded-full flex items-center justify-center text-blue-600 shrink-0">
                    <Package className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg text-slate-900">{shipment.trackingNumber}</h3>
                    <div className="flex items-center gap-4 text-sm text-slate-500 mt-1">
                      <span className="flex items-center"><MapPin className="h-3 w-3 mr-1"/> {shipment.destination}</span>
                      <span className="flex items-center"><Clock className="h-3 w-3 mr-1"/> {new Date(shipment.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                  shipment.status === 'Delivered' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'
                }`}>
                  {shipment.status}
                </span>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}