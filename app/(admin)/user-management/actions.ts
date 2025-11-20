"use server";

import { auth, clerkClient } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { Role } from "@/types";

async function checkAdmin() {
  const { sessionClaims } = await auth();
  if (sessionClaims?.metadata?.role !== "admin") {
    throw new Error("Unauthorized");
  }
}

export async function setRole(formData: FormData) {
  await checkAdmin();
  const client = await clerkClient();
  const id = formData.get("id") as string;
  const role = formData.get("role") as Role;

  try {
    await client.users.updateUser(id, { publicMetadata: { role } });
    revalidatePath("/user-management");
  } catch (e) {
    throw new Error("Failed to update role");
  }
}

export async function removeRole(formData: FormData) {
  await checkAdmin();
  const client = await clerkClient();
  const id = formData.get("id") as string;

  try {
    await client.users.updateUser(id, { publicMetadata: { role: null } });
    revalidatePath("/user-management");
  } catch (e) {
    throw new Error("Failed to remove role");
  }
}