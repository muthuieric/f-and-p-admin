import { UserProfile } from "@clerk/nextjs";

export default function UserProfilePage() {
  return (
    <div className="flex justify-center items-center py-12 min-h-screen bg-stone-50">
      <UserProfile path="/user-profile" />
    </div>
  );
}