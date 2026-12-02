import { NextRequest } from "next/server";
import { apiHandler, apiOk } from "@/lib/api";
import { getPublicProviderProfile } from "@/lib/account";
import { AppError } from "@/lib/state";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  return apiHandler(async () => {
    const profile = await getPublicProviderProfile(params.id);
    if (!profile) throw new AppError("Provider not found.", "not_found");
    return apiOk({ profile });
  });
}
