import { NextRequest } from "next/server";
import { apiHandler, apiOk, readBodyAsFormData } from "@/lib/api";
import { requireApiWorker } from "@/lib/auth";
import { submitBid } from "@/lib/bids";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  return apiHandler(async () => {
    const user = await requireApiWorker();
    const fd = await readBodyAsFormData(req);
    await submitBid(user, params.id, fd);
    return apiOk({ ok: true }, 201);
  });
}
