import { NextRequest } from "next/server";
import { apiHandler, apiOk, readBodyAsFormData } from "@/lib/api";
import { requireApiActive } from "@/lib/auth";
import { createAndPublishJob, searchPublicJobs } from "@/lib/jobs";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return apiHandler(async () => {
    const sp = req.nextUrl.searchParams;
    const result = await searchPublicJobs({
      q: sp.get("q") ?? undefined,
      category: sp.get("category") ?? undefined,
      area: sp.get("area") ?? undefined,
      listingType: sp.get("listingType") ?? undefined,
      limit: sp.get("limit") ? Number(sp.get("limit")) : 30,
      offset: sp.get("offset") ? Number(sp.get("offset")) : 0,
    });
    return apiOk(result);
  });
}

export async function POST(req: NextRequest) {
  return apiHandler(async () => {
    const user = await requireApiActive();
    const fd = await readBodyAsFormData(req);
    const jobId = await createAndPublishJob(user, fd);
    return apiOk({ jobId, ok: true }, 201);
  });
}
