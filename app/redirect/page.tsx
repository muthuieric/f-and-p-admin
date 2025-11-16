"use client";

import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Loader2 } from "lucide-react";

export default function RedirectPage() {
  const { sessionClaims } = useAuth();
  const router = useRouter();

  useEffect(() => {
    // We wait for the claims to be loaded
    if (sessionClaims) {
      const role = sessionClaims.metadata.role;

      if (role === "admin") {
        // --- THIS IS THE FIX ---
        // The admin dashboard is at /dashboard
        router.replace("/dashboard"); 
      } else if (role === "driver") {
        router.replace("/"); // Go to public homepage (Drivers use the mobile app)
      } else {
        // This is a "customer" (role is null)
        router.replace("/portal"); // Go to Customer Portal
      }
    }
  }, [sessionClaims, router]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen -mt-16">
      <Loader2 className="h-12 w-12 animate-spin" />
      <p className="mt-4 text-lg text-gray-700">Redirecting you...</p>
    </div>
  );
}