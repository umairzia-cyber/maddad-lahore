import { apiHandler, apiOk } from "@/lib/api";
import { requireApiUser } from "@/lib/auth";
import { listCustomerJobs } from "@/lib/jobs";

export const dynamic = "force-dynamic";

export async function GET() {
  return apiHandler(async () => {
    const user = await requireApiUser();
    const items = await listCustomerJobs(user);
    return apiOk({ items });
  });
}
