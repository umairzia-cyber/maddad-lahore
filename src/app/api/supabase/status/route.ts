import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { isSupabaseConfigured, testSupabaseConnection } from "@/lib/supabase";
import { isProductionEnv, cronSecret } from "@/lib/config";
import { getUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

function matchesSecret(provided: string | null, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(req: NextRequest) {
  const prod = isProductionEnv();
  try {
    const user = await getUser().catch(() => null);
    const authToken = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || req.nextUrl.searchParams.get("secret");
    const isPrivileged = (!prod) || (user?.is_admin === true && user.account_status === "active") || matchesSecret(authToken, cronSecret);

    // Do not trigger remote Supabase queries for unauthenticated callers in production
    if (!isPrivileged) {
      return NextResponse.json({
        configured: isSupabaseConfigured(),
        timestamp: new Date().toISOString(),
      });
    }

    const health = await testSupabaseConnection();
    return NextResponse.json({
      timestamp: new Date().toISOString(),
      ...health,
    });
  } catch (err) {
    return NextResponse.json(
      {
        configured: false,
        connected: false,
        error: prod ? "Internal check failed" : (err instanceof Error ? err.message : String(err)),
      },
      { status: 500 },
    );
  }
}
