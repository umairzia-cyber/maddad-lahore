import { NextRequest } from "next/server";
import { apiHandler, apiOk, readBodyAsFormData } from "@/lib/api";
import { requireApiActive } from "@/lib/auth";
import { submitReview } from "@/lib/reviews";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  return apiHandler(async () => {
    const user = await requireApiActive();
    const fd = await readBodyAsFormData(req);
    await submitReview(user, params.id, fd);
    return apiOk({ ok: true }, 201);
  });
}
