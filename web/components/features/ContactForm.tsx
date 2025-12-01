"use client";

import { MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function ContactForm() {
  return (
    <div className="bg-white text-slate-900 p-6 sm:p-8 rounded-2xl shadow-xl">
      <h3 className="text-2xl font-bold mb-6">Send us a message</h3>
      <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">First Name</label>
            <Input placeholder="John" className="bg-slate-50" />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Last Name</label>
            <Input placeholder="Doe" className="bg-slate-50" />
          </div>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Email Address</label>
          <Input type="email" placeholder="john@example.com" className="bg-slate-50" />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Message</label>
          <Textarea 
            className="bg-slate-50 min-h-[120px]" 
            placeholder="How can we help you?"
          />
        </div>
        <Button className="w-full bg-blue-600 hover:bg-blue-700 h-12 text-lg">
          <MessageSquare className="mr-2 h-5 w-5" /> Send Message
        </Button>
      </form>
    </div>
  );
}