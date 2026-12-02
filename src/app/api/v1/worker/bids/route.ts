import { apiHandler, apiOk } from "@/lib/api";
import { requireApiWorker } from "@/lib/auth";
import { myBids } from "@/lib/bids";

export const dynamic = "force-dynamic";

export async function GET() {
  return apiHandler(async () => {
    const user = await requireApiWorker();
    const items = await myBids(user);
    return apiOk({ items });
  });
}
