import { NextRequest } from "next/server";
import { apiHandler, apiOk } from "@/lib/api";
import { requireApiActive } from "@/lib/auth";
import { reportProblem } from "@/lib/bookings";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  return apiHandler(async () => {
    const user = await requireApiActive();
    const body = await req.json().catch(() => ({}));
    await reportProblem(user, params.id, String(body?.details ?? ""));
    return apiOk({ ok: true });
  });
}
