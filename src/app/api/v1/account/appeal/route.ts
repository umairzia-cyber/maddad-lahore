import { NextRequest } from "next/server";
import { apiHandler, apiOk } from "@/lib/api";
import { requireApiUser } from "@/lib/auth";
import { submitAppeal } from "@/lib/account";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  return apiHandler(async () => {
    const user = await requireApiUser();
    const body = await req.json().catch(() => ({}));
    await submitAppeal(user, String(body?.message ?? ""));
    return apiOk({ ok: true, message: "Your appeal was sent. A moderator will review it." });
  });
}
