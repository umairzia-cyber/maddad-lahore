import { NextRequest, NextResponse } from "next/server";
import { searchPublicJobs } from "@/lib/jobs";

export const dynamic = "force-dynamic";

/**
 * Public filtered & paginated Lahore job discovery endpoint.
 * Returns ONLY public fields (approximate area, title, description, category, bid count).
 * Never exposes exact addresses, phone numbers, or competitor bid prices.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const result = await searchPublicJobs({
    q: sp.get("q") ?? undefined,
    category: sp.get("category") ?? undefined,
    area: sp.get("area") ?? undefined,
    listingType: sp.get("listingType") ?? undefined,
    limit: sp.get("limit") ? Number(sp.get("limit")) : 24,
    offset: sp.get("offset") ? Number(sp.get("offset")) : 0,
  });

  return NextResponse.json(result, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
