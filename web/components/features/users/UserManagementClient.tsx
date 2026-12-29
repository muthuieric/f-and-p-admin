"use client";

import { ChevronLeft, ChevronRight, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { setRole } from "@/app/(admin)/user-management/actions";
import { ConfirmDialog } from "@/components/common/form";
import { focusSearch } from "@/components/common/FilterBar";
import { EmptyState, PageHeader } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { useApiClient } from "@/lib/api";
import { errorMessage } from "@/lib/http";
import type { Role } from "@/types";

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: Role;
}
const LABELS: Record<Role, string> = { admin: "Admin", driver: "Driver", customer: "Customer" };

interface Props {
  users: UserRow[];
  total: number;
  page: number;
  pageSize: number;
  query: string;
  currentUserId: string | null;
}

export default function UserManagementClient({ users, total, page, pageSize, query, currentUserId }: Props) {
  const router = useRouter();
  const api = useApiClient();
  const [resetting, setResetting] = useState<UserRow | null>(null);
  const [text, setText] = useState(query);
  const [change, setChange] = useState<{ user: UserRow; role: Role } | null>(null);
  const [pending, startTransition] = useTransition();
  useShortcuts({ "/": focusSearch });

  const go = (q: string, p: number) =>
    startTransition(() => router.replace(`/user-management?${new URLSearchParams({ ...(q && { q }), ...(p > 1 && { page: String(p) }) })}`));
  const search = (e: FormEvent) => {
    e.preventDefault();
    go(text.trim(), 1);
  };
  const apply = ({ user, role }: { user: UserRow; role: Role }) => {
    setChange(null);
    startTransition(async () => {
      const { error } = await setRole(user.id, role);
      if (error) toast.error(`${user.name}'s role was not changed`, { description: error });
      else toast.success(`${user.name} is now ${LABELS[role].toLowerCase()}`);
    });
  };
  const resetTwoStep = async (user: UserRow) => {
    setResetting(null);
    try {
      await api.post("/users/reset-two-step", { id: user.id });
      toast.success(`${user.name} sets up two-step sign-in again at the next visit`);
    } catch (error) {
      toast.error("Two-step sign-in was not reset", { description: errorMessage(error) });
    }
  };
  const last = Math.max(1, Math.ceil(total / pageSize));

  return (
    <>
      <PageHeader title="Users" description="Admins can see and change everything. Drivers can only use the driver app." />
      <div aria-busy={pending} className="overflow-hidden rounded-2xl bg-white">
        <form onSubmit={search} role="search" className="flex gap-2 border-b border-stone-200 p-3">
          <Input data-search type="search" aria-label="Search users by name or email" placeholder="Search name or email" value={text} onChange={(e) => setText(e.target.value)} className="h-10" />
          <Button type="submit" variant="outline" className="h-10">Search</Button>
        </form>
        {users.length === 0 ? (
          <EmptyState icon={Users} title="No users found">Try a different name or email address.</EmptyState>
        ) : (
          <ul className="divide-y divide-stone-200">
            {users.map((u) => (
              <li key={u.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{u.name}{u.id === currentUserId && <span className="font-normal text-stone-600"> (you)</span>}</p>
                  <p className="truncate text-sm text-stone-700">{u.email}</p>
                </div>
                {u.role === "admin" && u.id !== currentUserId && <Button variant="outline" className="h-10" onClick={() => setResetting(u)}>Reset two-step sign-in</Button>}
                <Select value={u.role} disabled={pending || u.id === currentUserId} onValueChange={(role) => setChange({ user: u, role: role as Role })}>
                  <SelectTrigger aria-label={`Role for ${u.name}`} className="h-10! w-full sm:w-40"><SelectValue /></SelectTrigger>
                  <SelectContent>{(Object.keys(LABELS) as Role[]).map((r) => <SelectItem key={r} value={r}>{LABELS[r]}</SelectItem>)}</SelectContent>
                </Select>
              </li>
            ))}
          </ul>
        )}
        <nav aria-label="User pages" className="flex items-center justify-between border-t border-stone-200 px-4 py-2.5 text-sm">
          <span>Page {page} of {last}, {total} users</span>
          <div className="flex gap-1.5">
            <Button variant="outline" disabled={page <= 1 || pending} onClick={() => go(query, page - 1)}><ChevronLeft /> Previous</Button>
            <Button variant="outline" disabled={page >= last || pending} onClick={() => go(query, page + 1)}>Next <ChevronRight /></Button>
          </div>
        </nav>
      </div>
      <ConfirmDialog open={Boolean(change)} onClose={() => setChange(null)} title={`Make ${change?.user.name} ${change ? LABELS[change.role].toLowerCase() : ""}?`} confirmLabel="Change role" onConfirm={() => change && apply(change)}>
        {change?.role === "admin" ? "They will be able to see all customer data, change any shipment and manage users." : change?.role === "driver" ? "They will be able to use the driver app, and lose any admin access." : "They will lose any admin or driver access."}
      </ConfirmDialog>
      <ConfirmDialog open={Boolean(resetting)} onClose={() => setResetting(null)} title={`Reset two-step sign-in for ${resetting?.name}?`} confirmLabel="Reset" onConfirm={() => resetting && void resetTwoStep(resetting)}>
        Do this only when they ask you in person or by phone. Whoever signs in to their account next can connect a new authenticator app.
      </ConfirmDialog>
    </>
  );
}
