import { NextRequest } from "next/server";
import { apiHandler, apiOk } from "@/lib/api";
import { requireApiWorker } from "@/lib/auth";
import { withdrawBid } from "@/lib/bids";

export const dynamic = "force-dynamic";

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  return apiHandler(async () => {
    const user = await requireApiWorker();
    await withdrawBid(user, params.id);
    return apiOk({ ok: true });
  });
}
