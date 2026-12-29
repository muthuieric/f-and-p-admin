"use client";

import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Loader2 } from "lucide-react";

export default function RedirectPage() {
  const { sessionClaims } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (sessionClaims) {
      const role = sessionClaims.metadata?.role;
      if (role === "admin") router.replace("/dashboard");
      else if (role === "driver") router.replace("/"); 
      else router.replace("/portal");
    }
  }, [sessionClaims, router]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen">
      <Loader2 className="h-12 w-12 animate-spin text-brand-strong" />
      <p className="mt-4 text-lg text-stone-600">Redirecting you...</p>
    </div>
  );
}