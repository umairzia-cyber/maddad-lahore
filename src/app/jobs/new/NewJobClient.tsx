"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { PostJobView } from "@/components/maddad/PostJob";
import type { AppUser, AreaOption, CategoryOption } from "@/components/maddad/types";

export function NewJobClient({
  user,
  categories,
  areas,
  initialCategory,
  photoUploadsEnabled,
}: {
  user: AppUser | null;
  categories: CategoryOption[];
  areas: AreaOption[];
  initialCategory?: string | null;
  photoUploadsEnabled: boolean;
}) {
  const router = useRouter();

  return (
    <PostJobView
      user={user}
      categories={categories}
      areas={areas}
      initialCategory={initialCategory}
      photoUploadsEnabled={photoUploadsEnabled}
      onNeedAuth={(phone, preferredRole) => {
        const qs = new URLSearchParams({ next: "/jobs/new" });
        if (phone) qs.set("phone", phone);
        if (preferredRole === "worker") {
          qs.set("role", "worker");
          router.push(`/signup?${qs.toString()}`);
        } else {
          router.push(`/login?${qs.toString()}`);
        }
      }}
      onBecomeProvider={() => {
        router.push(user ? "/worker/profile" : "/signup?role=worker&next=/jobs/new");
      }}
      onSuccess={(jobId) => {
        if (jobId && jobId !== "created") {
          router.push(`/jobs/${jobId}`);
        } else {
          router.push("/dashboard");
        }
      }}
      onViewMarketplace={() => router.push("/")}
    />
  );
}
