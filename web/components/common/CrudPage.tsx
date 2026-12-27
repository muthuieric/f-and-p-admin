"use client";

import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
export { ConfirmDialog } from "./form";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { ListState } from "@/hooks/use-list";
import { useApiClient } from "@/lib/api";
import { errorMessage } from "@/lib/http";
import { removeRow } from "@/lib/optimistic";

/** Create, edit and delete state shared by the drivers, vehicles and zones pages. */
export function useCrud<T extends { id: string }>(path: string, list: ListState<T>, nameOf: (row: T) => string) {
  const api = useApiClient();
  const [form, setForm] = useState<{ open: boolean; row?: T; key: number }>({ open: false, key: 0 });
  const [deleting, setDeleting] = useState<T | null>(null);

  return {
    form,
    openForm: (row?: T) => setForm((f) => ({ open: true, row, key: f.key + 1 })),
    closeForm: () => setForm((f) => ({ ...f, open: false })),
    save: async (body: unknown) => {
      if (form.row) await api.put(`${path}/${form.row.id}`, body);
      else await api.post(path, body);
      toast.success(form.row ? "Changes saved" : "Added");
      void list.mutate();
    },
    deleting,
    askDelete: setDeleting,
    cancelDelete: () => setDeleting(null),
    confirmDelete: async () => {
      if (!deleting) return;
      const row = deleting;
      setDeleting(null);
      try {
        await list.mutate(
          async (page) => {
            await api.delete(`${path}/${row.id}`);
            return removeRow(page, row.id);
          },
          { optimisticData: (page) => removeRow(page, row.id)!, rollbackOnError: true },
        );
        toast.success(`${nameOf(row)} deleted`);
      } catch (error) {
        toast.error(`${nameOf(row)} was not deleted`, { description: errorMessage(error) });
      }
    },
  };
}

export function RowMenu({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Actions for ${name}`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onEdit}>
          <Pencil /> Edit
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={onDelete}>
          <Trash2 /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

