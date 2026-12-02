import { apiHandler, apiOk } from "@/lib/api";
import { requireApiWorker } from "@/lib/auth";
import { browseJobsForWorker } from "@/lib/jobs";

export const dynamic = "force-dynamic";

export async function GET() {
  return apiHandler(async () => {
    const user = await requireApiWorker();
    const items = await browseJobsForWorker(user);
    return apiOk({ items });
  });
}
