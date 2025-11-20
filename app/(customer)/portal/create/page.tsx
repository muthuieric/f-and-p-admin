"use client";

import { useState } from "react";
import { useApiClient } from "@/lib/api";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { ArrowLeft, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";

export default function CreateShipmentPage() {
  const api = useApiClient();
  const { user } = useUser();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    receiverName: '',
    receiverPhone: '',
    destination: '',
    sender: user?.fullName || '',
    senderEmail: user?.primaryEmailAddress?.emailAddress || ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post("/portal/my-shipments", formData);
      router.push("/portal");
    } catch (err: any) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-8 flex justify-center">
      <Card className="w-full max-w-2xl h-fit">
        <CardHeader>
          <Link href="/portal" className="flex items-center text-sm text-slate-500 mb-4 hover:text-blue-600">
            <ArrowLeft className="h-4 w-4 mr-1" /> Back to Portal
          </Link>
          <CardTitle className="text-2xl">Create New Request</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-4">
              <h3 className="font-medium text-slate-900 border-b pb-2">Receiver Details</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Name</Label>
                  <Input required onChange={e => setFormData({...formData, receiverName: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <Label>Phone</Label>
                  <Input required onChange={e => setFormData({...formData, receiverPhone: e.target.value})} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Destination Address</Label>
                <Input required placeholder="Building, Street, Area" onChange={e => setFormData({...formData, destination: e.target.value})} />
              </div>
            </div>

            <Button type="submit" className="w-full bg-blue-600" disabled={loading}>
              {loading ? "Submitting..." : <><Send className="mr-2 h-4 w-4" /> Submit Request</>}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}