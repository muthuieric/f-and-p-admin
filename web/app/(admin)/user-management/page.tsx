import { auth, clerkClient } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import UserManagementClient from "@/components/features/users/UserManagementClient";
import { request } from "@/lib/http";
import type { Role, TwoStepStatus } from "@/types";

const PAGE_SIZE = 25;

export default async function UserManagementPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  // Middleware checks this too, but this page reads every user's details
  const { sessionClaims, userId, getToken } = await auth();
  if (sessionClaims?.metadata?.role !== "admin") redirect("/");
  // The names come from Clerk and not from our API, so the authenticator code is checked here.
  // The layout asks for the code, and then loads this page again.
  const { verified } = await request<TwoStepStatus>("/two-step", { getToken: () => getToken() });
  if (!verified) return null;

  const { q = "", page: rawPage } = await searchParams;
  const page = Math.max(1, Math.trunc(Number(rawPage)) || 1);
  const client = await clerkClient();
  // Clerk's user list only supports offset paging
  const { data, totalCount } = await client.users.getUserList({
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
    query: q.slice(0, 100) || undefined,
    orderBy: "-created_at",
  });

  const users = data.map((user) => ({
    id: user.id,
    name: [user.firstName, user.lastName].filter(Boolean).join(" ") || "No name",
    email: user.primaryEmailAddress?.emailAddress ?? "",
    role: ((user.publicMetadata.role as Role | null) ?? "customer") as Role,
  }));
  return <UserManagementClient users={users} total={totalCount} page={page} pageSize={PAGE_SIZE} query={q} currentUserId={userId} />;
}
