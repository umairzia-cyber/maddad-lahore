import { NextRequest } from "next/server";
import { apiHandler, apiOk } from "@/lib/api";
import { requireApiActive } from "@/lib/auth";
import { acceptBid } from "@/lib/bids";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  return apiHandler(async () => {
    const user = await requireApiActive();
    const body = await req.json().catch(() => ({}));
    const exactAddress = body?.exactAddress ? String(body.exactAddress).trim() : undefined;
    const res = await acceptBid(user, params.id, exactAddress);
    return apiOk({ ok: true, bookingId: res.bookingId });
  });
}
