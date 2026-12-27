"use client";

import { MessageSquare } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Field, TextField } from "@/components/common/form";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const SUPPORT_EMAIL = "support@fp-courier.com";

/** There is no message inbox yet, so this opens the visitor's email app with the message filled in. */
export function ContactForm() {
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Message from ${name}`)}&body=${encodeURIComponent(message)}`;
  };
  return (
    <div className="rounded-lg bg-white p-6 text-slate-900 shadow-xl sm:p-8">
      <h3 className="mb-6 text-2xl font-bold">Send us a message</h3>
      <form className="space-y-4" onSubmit={submit}>
        <TextField label="Your name" required maxLength={120} autoComplete="name" value={name} onChange={setName} />
        <Field label="Message">
          {(field) => <Textarea {...field} required maxLength={2000} className="min-h-32" value={message} onChange={(e) => setMessage(e.target.value)} />}
        </Field>
        <Button type="submit" className="h-12 w-full text-base"><MessageSquare /> Write email</Button>
      </form>
    </div>
  );
}
