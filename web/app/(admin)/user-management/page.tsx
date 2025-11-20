import { clerkClient } from "@clerk/nextjs/server";
import UserManagementClient from "@/components/features/users/UserManagementClient";

export default async function UserManagementPage() {
  const client = await clerkClient();
  const response = await client.users.getUserList({ limit: 100 });
  
  const users = response.data.map((user) => ({
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.emailAddresses[0]?.emailAddress || "",
    role: (user.publicMetadata.role as string) || "Customer",
  }));

  return <UserManagementClient users={users} />;
}