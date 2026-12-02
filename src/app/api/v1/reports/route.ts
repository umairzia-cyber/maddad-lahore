import { NextRequest } from "next/server";
import { apiHandler, apiOk, readBodyAsFormData } from "@/lib/api";
import { requireApiActive } from "@/lib/auth";
import { createReport } from "@/lib/reviews";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  return apiHandler(async () => {
    const user = await requireApiActive();
    const fd = await readBodyAsFormData(req);
    await createReport(user, fd);
    return apiOk({ ok: true, message: "Thanks. Your report was sent to our moderators." }, 201);
  });
}
