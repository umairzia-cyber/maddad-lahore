import type { Metadata } from "next";
import { getUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { AuthView } from "@/components/maddad/AuthView";

export const metadata: Metadata = {
  title: "Create Account · Madadgaar Lahore",
  description: "Create an account on Madadgaar Lahore to post local requests or offer your services across Lahore.",
};

export default async function SignUpPage({
  searchParams,
}: {
  searchParams?: { role?: string; next?: string };
}) {
  const user = await getUser();

  if (user) {
    const next = searchParams?.next;
    const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
    redirect(safeNext);
  }

  const initialRole = searchParams?.role === "worker" ? "worker" : "customer";

  return (
    <div style={{ padding: "16px 0 32px" }}>
      <AuthView
        currentUser={null}
        initialMode="signup"
        initialRole={initialRole}
      />
    </div>
  );
}
