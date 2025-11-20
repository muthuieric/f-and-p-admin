import { clerkClient } from "@clerk/nextjs/server";
import { removeRole, setRole } from "./actions";
import { Shield, User, Mail, UserCircle } from "lucide-react";

export default async function AdminUserManagement() {
  const client = await clerkClient();
  const users = (await client.users.getUserList()).data;

  const getRoleBadgeColor = (role: string | undefined) => {
    switch (role) {
      case "admin": return "bg-blue-100 text-blue-700 border-blue-200";
      case "driver": return "bg-green-100 text-green-700 border-green-200";
      case "customer": return "bg-purple-100 text-purple-700 border-purple-200";
      default: return "bg-gray-100 text-gray-700 border-gray-200";
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-7xl">
        {/* Header Section */}
        <div className="mb-6 sm:mb-8">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="p-2 sm:p-3 bg-blue-600 rounded-xl shadow-lg">
              <Shield className="h-6 w-6 sm:h-7 sm:w-7 text-white" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900">User Management</h1>
              <p className="text-sm sm:text-base text-slate-600 mt-0.5 sm:mt-1">
                {users.length} {users.length === 1 ? 'user' : 'users'} registered
              </p>
            </div>
          </div>
        </div>

        {/* Mobile Cards View */}
        <div className="lg:hidden space-y-4">
          {users.map((user) => {
            const role = user.publicMetadata.role as string;
            const email = user.emailAddresses.find(
              (email) => email.id === user.primaryEmailAddressId
            )?.emailAddress;

            return (
              <div key={user.id} className="bg-white rounded-xl shadow-lg border-0 hover:shadow-xl transition-all duration-300">
                <div className="p-5">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center text-white font-bold text-lg shrink-0 shadow-md">
                        {user.firstName?.charAt(0) || 'U'}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-bold text-lg text-slate-900 truncate">
                          {user.firstName} {user.lastName}
                        </h3>
                        <div className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold border mt-1 ${getRoleBadgeColor(role)}`}>
                          {role || "No Role"}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 mb-4">
                    <div className="flex items-center gap-3 text-sm min-w-0">
                      <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center shrink-0">
                        <Mail className="h-4 w-4 text-slate-600" />
                      </div>
                      <span className="text-slate-700 truncate">{email}</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t space-y-2">
                    <p className="text-xs font-semibold text-slate-500 uppercase mb-2">Assign Role</p>
                    <div className="grid grid-cols-2 gap-2">
                      <form action={setRole}>
                        <input type="hidden" value={user.id} name="id" />
                        <input type="hidden" value="admin" name="role" />
                        <button type="submit" className="w-full px-3 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors">
                          Make Admin
                        </button>
                      </form>

                      <form action={setRole}>
                        <input type="hidden" value={user.id} name="id" />
                        <input type="hidden" value="driver" name="role" />
                        <button type="submit" className="w-full px-3 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 transition-colors">
                          Make Driver
                        </button>
                      </form>

                      <form action={setRole}>
                        <input type="hidden" value={user.id} name="id" />
                        <input type="hidden" value="customer" name="role" />
                        <button type="submit" className="w-full px-3 py-2 text-sm font-medium text-white bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors">
                          Make Customer
                        </button>
                      </form>

                      <form action={removeRole}>
                        <input type="hidden" value={user.id} name="id" />
                        <button type="submit" className="w-full px-3 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors">
                          Remove Role
                        </button>
                      </form>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop Table View */}
        <div className="hidden lg:block bg-white rounded-xl shadow-xl border-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gradient-to-r from-slate-100 to-slate-50 border-b-2 border-slate-200">
                  <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">User</th>
                  <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">Email</th>
                  <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">Current Role</th>
                  <th className="px-6 py-4 text-right text-xs font-bold text-slate-700 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-100">
                {users.map((user) => {
                  const role = user.publicMetadata.role as string;
                  const email = user.emailAddresses.find(
                    (email) => email.id === user.primaryEmailAddressId
                  )?.emailAddress;

                  return (
                    <tr key={user.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center text-white font-bold shadow-md">
                            {user.firstName?.charAt(0) || 'U'}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900">
                              {user.firstName} {user.lastName}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <Mail className="h-4 w-4 text-slate-400" />
                          <span className="text-sm text-slate-700">{email}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className={`inline-flex px-3 py-1.5 rounded-full text-xs font-semibold border ${getRoleBadgeColor(role)}`}>
                          {role || "No Role"}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex justify-end gap-2">
                          <form action={setRole}>
                            <input type="hidden" value={user.id} name="id" />
                            <input type="hidden" value="admin" name="role" />
                            <button type="submit" className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors">
                              Admin
                            </button>
                          </form>

                          <form action={setRole}>
                            <input type="hidden" value={user.id} name="id" />
                            <input type="hidden" value="driver" name="role" />
                            <button type="submit" className="px-3 py-1.5 text-xs font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 transition-colors">
                              Driver
                            </button>
                          </form>

                          <form action={setRole}>
                            <input type="hidden" value={user.id} name="id" />
                            <input type="hidden" value="customer" name="role" />
                            <button type="submit" className="px-3 py-1.5 text-xs font-medium text-white bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors">
                              Customer
                            </button>
                          </form>

                          <form action={removeRole}>
                            <input type="hidden" value={user.id} name="id" />
                            <button type="submit" className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors">
                              Remove
                            </button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}