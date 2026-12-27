"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { errorMessage, request } from "@/lib/http";
import type { Role } from "@/types";

/** Goes through the API, so the driver record, audit log and live connections stay in step. */
export async function setRole(id: string, role: Role): Promise<{ error?: string }> {
  const { sessionClaims, getToken } = await auth();
  if (sessionClaims?.metadata?.role !== "admin") return { error: "Only admins can change roles." };
  try {
    await request("/users/set-role", { method: "POST", body: { id, role }, getToken: () => getToken() });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/user-management");
  return {};
}
