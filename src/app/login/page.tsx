import type { Metadata } from "next";
import { getUser } from "@/lib/auth";
import { categoriesAndAreas } from "@/lib/jobs";
import { redirect } from "next/navigation";
import { AuthView } from "@/components/maddad/AuthView";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in or create an account on Madadgaar Lahore to post local service requests or offer your services across Lahore.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams?: { mode?: string; next?: string; role?: string; phone?: string };
}) {
  const user = await getUser();

  if (user) {
    const next = searchParams?.next;
    const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
    redirect(safeNext);
  }

  const { categories, areas } = await categoriesAndAreas();
  const initialMode = searchParams?.mode === "signup" ? "signup" : "signin";
  const initialRole = searchParams?.role === "worker" ? "worker" : "customer";

  return (
    <div style={{ padding: "16px 0 32px" }}>
      <AuthView
        currentUser={null}
        initialMode={initialMode}
        initialRole={initialRole}
        initialPhone={searchParams?.phone}
        categories={categories}
        areas={areas}
      />
    </div>
  );
}
