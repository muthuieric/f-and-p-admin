"use client";

import { useState, useMemo } from "react";
import { Shield, Mail, UserCircle, Search } from "lucide-react";
import { FilterBar } from "@/components/common/FilterBar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { setRole, removeRole } from "@/app/(admin)/user-management/actions";
import { Role } from "@/types";

type UserData = {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
  role: string;
};

export default function UserManagementClient({ users }: { users: UserData[] }) {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  // Reusable Filtering Logic
  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      const searchLower = search.toLowerCase();
      const isSearching = searchLower.length > 0;

      // 1. Check if Search Matches Name or Email
      const matchesSearch = 
        (user.firstName + " " + user.lastName).toLowerCase().includes(searchLower) ||
        user.email.toLowerCase().includes(searchLower);
      
      // 2. Check Role Logic
      let matchesRole = false;

      if (roleFilter === "all") {
        // --- CUSTOM LOGIC HERE ---
        if (isSearching) {
          // If user IS searching, search across EVERYONE (Admin + Driver + Customer)
          matchesRole = true; 
        } else {
          // If user is NOT searching, HIDE Customers (Show only Admin + Driver)
          matchesRole = user.role !== "Customer"; 
        }
      } else {
        // If a specific filter is selected (e.g., explicitly clicking "Customer"), show that role
        matchesRole = (roleFilter === "customer" ? user.role === "Customer" : user.role.toLowerCase() === roleFilter);
      }

      return matchesSearch && matchesRole;
    });
  }, [users, search, roleFilter]);

  const getRoleBadgeColor = (role: string) => {
    switch (role.toLowerCase()) {
      case "admin": return "bg-blue-100 text-blue-700 border-blue-200";
      case "driver": return "bg-green-100 text-green-700 border-green-200";
      case "customer": return "bg-purple-100 text-purple-700 border-purple-200";
      default: return "bg-gray-100 text-gray-700 border-gray-200";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4 mb-6">
        <div className="p-3 bg-blue-600 rounded-xl shadow-lg">
          <Shield className="h-6 w-6 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">User Management</h1>
          <p className="text-sm text-slate-500">
            {/* Update count display to be helpful */}
            {roleFilter === "all" && search === "" 
              ? `${filteredUsers.length} staff members (Search to see customers)` 
              : `${filteredUsers.length} users found`
            }
          </p>
        </div>
      </div>

      {/* REUSABLE FILTER BAR */}
      <FilterBar 
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search users..."
        statusValue={roleFilter}
        onStatusChange={setRoleFilter}
        statusOptions={[
          { label: "Admin", value: "admin" },
          { label: "Driver", value: "driver" },
          { label: "Customer", value: "customer" },
        ]}
        resultCount={filteredUsers.length}
        onReset={() => { setSearch(""); setRoleFilter("all"); }}
      />

      {/* Content */}
      {filteredUsers.length === 0 ? (
         <Card className="border-dashed border-2 shadow-none bg-slate-50/50 p-12 flex flex-col items-center text-center">
           <div className="w-12 h-12 bg-slate-200 rounded-full flex items-center justify-center mb-4">
             <Search className="h-6 w-6 text-slate-400" />
           </div>
           <h3 className="font-bold text-slate-900">No users found</h3>
           <p className="text-slate-500 text-sm">Try adjusting your filters.</p>
         </Card>
      ) : (
        <>
          {/* Mobile View */}
          <div className="grid gap-4 lg:hidden">
            {filteredUsers.map((user) => (
              <Card key={user.id} className="border-0 shadow-sm">
                <CardContent className="p-5">
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 bg-blue-100 rounded-full flex items-center justify-center text-blue-700 font-bold">
                        {user.firstName?.charAt(0) || "U"}
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900">{user.firstName} {user.lastName}</h3>
                        <span className={`text-xs px-2 py-0.5 rounded-full border ${getRoleBadgeColor(user.role)}`}>
                          {user.role}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-sm text-slate-500 mb-4 flex items-center gap-2">
                    <Mail className="h-4 w-4"/> {user.email}
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-3 border-t">
                    <form action={setRole}><input type="hidden" name="id" value={user.id}/><input type="hidden" name="role" value="admin"/><Button size="sm" variant="outline" className="w-full">Make Admin</Button></form>
                    <form action={setRole}><input type="hidden" name="id" value={user.id}/><input type="hidden" name="role" value="driver"/><Button size="sm" variant="outline" className="w-full">Make Driver</Button></form>
                    <form action={removeRole}><input type="hidden" name="id" value={user.id}/><Button size="sm" variant="outline" className="w-full text-red-600 hover:bg-red-50">Remove Role</Button></form>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Desktop View */}
          <Card className="hidden lg:block border-0 shadow-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-6 py-4">User</th>
                    <th className="px-6 py-4">Email</th>
                    <th className="px-6 py-4">Role</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredUsers.map((user) => (
                    <tr key={user.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4 flex items-center gap-3">
                        <div className="h-8 w-8 bg-blue-100 rounded-full flex items-center justify-center text-blue-700 font-bold text-xs">
                          {user.firstName?.charAt(0) || "U"}
                        </div>
                        <span className="font-medium text-slate-900">{user.firstName} {user.lastName}</span>
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600">{user.email}</td>
                      <td className="px-6 py-4">
                        <span className={`text-xs px-2.5 py-1 rounded-full font-medium border ${getRoleBadgeColor(user.role)}`}>
                          {user.role}
                        </span>
                      </td>
                      <td className="px-6 py-4 flex justify-end gap-2">
                        <form action={setRole}>
                          <input type="hidden" name="id" value={user.id} />
                          <input type="hidden" name="role" value="admin" />
                          <Button size="sm" variant="ghost" className="h-8 text-xs hover:bg-blue-50 hover:text-blue-600">Admin</Button>
                        </form>
                        <form action={setRole}>
                          <input type="hidden" name="id" value={user.id} />
                          <input type="hidden" name="role" value="driver" />
                          <Button size="sm" variant="ghost" className="h-8 text-xs hover:bg-green-50 hover:text-green-600">Driver</Button>
                        </form>
                        <form action={removeRole}>
                          <input type="hidden" name="id" value={user.id} />
                          <Button size="sm" variant="ghost" className="h-8 text-xs text-red-600 hover:bg-red-50">Reset</Button>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}