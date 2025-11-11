import { SignUp } from "@clerk/nextjs";
import React from 'react';

export default function Page() {
  return (
    <div className="flex justify-center items-center h-screen bg-gray-800">
      <SignUp path="/sign-up" routing="path" />
    </div>
  );
}