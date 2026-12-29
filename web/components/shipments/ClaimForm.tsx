"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Field, FormDialog, SelectField, TextField, fieldError } from "@/components/common/form";
import { Textarea } from "@/components/ui/textarea";
import { useApiClient } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import type { Shipment } from "@/types";

export function ClaimForm({ shipment, onClose, onDone }: { shipment: Shipment; onClose: () => void; onDone: () => void }) {
  const api = useApiClient();
  const [type, setType] = useState("Damaged");
  const [amount, setAmount] = useState(shipment.declaredValue ? String(shipment.declaredValue) : "");
  const [description, setDescription] = useState("");
  const save = async () => {
    await api.post("/portal/claims", { shipmentId: shipment.id, type, amount: Number(amount), description });
    toast.success("Sent. You'll see our answer under My business.");
    onDone();
  };
  return (
    <FormDialog open onClose={onClose} onSubmit={save} title={`Problem with ${shipment.trackingNumber}`} description="Tell us within 30 days if the package was lost or damaged." submitLabel="Send">
      {(error) => (
        <div className="space-y-4">
          <SelectField label="What happened?" value={type} onChange={setType} options={[{ value: "Damaged", label: "It was damaged" }, { value: "Lost", label: "It was lost" }, { value: "Other", label: "Something else" }]} />
          <TextField label="Amount you ask for (KES)" type="number" inputMode="numeric" required min={1} step={1} max={shipment.declaredValue ?? undefined} hint={shipment.declaredValue ? `Up to the value you gave: ${formatMoney(shipment.declaredValue)}.` : undefined} value={amount} onChange={setAmount} error={fieldError(error, "amount")} />
          <Field label="Details">{(field) => <Textarea {...field} required maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} />}</Field>
        </div>
      )}
    </FormDialog>
  );
}
