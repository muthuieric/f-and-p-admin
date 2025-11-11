import { clerkClient } from "@clerk/nextjs/server";
import { removeRole, setRole } from "./actions";
import { auth } from "@clerk/nextjs/server";

export default async function AdminUserManagement() {
  const { userId } = auth(); // Get the current user's ID
  const client = await clerkClient();
  const users = (await client.users.getUserList()).data;

  return (
    <>
      <h2 className="text-3xl font-bold tracking-tight">User Management</h2>
      <div className="mt-6 bg-white shadow-md rounded-lg overflow-hidden">
        {users.map((user) => {
          return (
            <div
              key={user.id}
              className="flex items-center justify-between gap-4 p-4 border-b last:border-b-0"
            >
              <div className="flex gap-8">
                <div className="text-gray-900 w-48">
                  {user.firstName} {user.lastName} {user.id === userId && "(You)"}
                </div>
                <div className="text-gray-700 w-64">
                  {
                    user.emailAddresses.find(
                      (email) => email.id === user.primaryEmailAddressId
                    )?.emailAddress
                  }
                </div>
                <div className="text-gray-900 font-medium w-32 capitalize">
                  {user.publicMetadata.role as string || "No Role"}
                </div>
              </div>

              <div className="flex gap-2">
                {/* Make Admin Button */}
                <form action={setRole} className="inline">
                  <input type="hidden" value={user.id} name="id" />
                  <input type="hidden" value="admin" name="role" />
                  <button type="submit" className="px-3 py-1 text-sm text-white bg-blue-600 rounded hover:bg-blue-700">
                    Make Admin
                  </button>
                </form>

                {/* Make Driver Button */}
                <form action={setRole} className="inline">
                  <input type="hidden" value={user.id} name="id" />
                  <input type="hidden" value="driver" name="role" />
                  <button type="submit" className="px-3 py-1 text-sm text-white bg-green-600 rounded hover:bg-green-700">
                    Make Driver
                  </button>
                </form>

                {/* Make Customer Button */}
                <form action={setRole} className="inline">
                  <input type="hidden" value={user.id} name="id" />
                  <input type="hidden" value="customer" name="role" />
                  <button type="submit" className="px-3 py-1 text-sm text-white bg-gray-500 rounded hover:bg-gray-600">
                    Make Customer
                  </button>
                </form>

                {/* Remove Role Button */}
                <form action={removeRole} className="inline">
                  <input type="hidden" value={user.id} name="id" />
                  <button type="submit" className="px-3 py-1 text-sm text-white bg-red-600 rounded hover:bg-red-700">
                    Remove Role
                  </button>
                </form>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}