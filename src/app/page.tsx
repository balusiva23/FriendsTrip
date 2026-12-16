"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { LoadingState } from "@/components/ui/StateViews";

export default function HomePage() {
  const router = useRouter();
  const { userProfile, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    router.replace(userProfile ? "/dashboard" : "/login");
  }, [loading, userProfile, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
      <div className="w-full max-w-sm">
        <LoadingState message="Opening FriendsTrip..." />
      </div>
    </div>
  );
}
