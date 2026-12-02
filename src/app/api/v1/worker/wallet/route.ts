import { apiHandler, apiOk } from "@/lib/api";
import { requireApiUser } from "@/lib/auth";
import { getProviderWallet } from "@/lib/wallet";

export const dynamic = "force-dynamic";

export async function GET() {
  return apiHandler(async () => {
    const user = await requireApiUser();
    const wallet = await getProviderWallet(user.id);
    return apiOk(wallet);
  });
}
