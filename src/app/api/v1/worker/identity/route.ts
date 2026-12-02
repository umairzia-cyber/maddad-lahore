import { NextRequest } from "next/server";
import { apiHandler, apiOk } from "@/lib/api";
import { requireApiWorker } from "@/lib/auth";
import { submitIdentity } from "@/lib/account";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  return apiHandler(async () => {
    const user = await requireApiWorker();
    const fd = await req.formData();
    await submitIdentity(user, fd);
    return apiOk({ ok: true, message: "Submitted for manual review. This is not a NADRA check." });
  });
}
