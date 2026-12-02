import { NextRequest } from "next/server";
import { apiHandler, apiOk } from "@/lib/api";
import { requireApiActive } from "@/lib/auth";
import { Action, progress } from "@/lib/bookings";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  return apiHandler(async () => {
    const user = await requireApiActive();
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action ?? "") as Action;
    const code = body?.code ? String(body.code) : undefined;
    await progress(user, params.id, action, code);
    return apiOk({ ok: true });
  });
}
