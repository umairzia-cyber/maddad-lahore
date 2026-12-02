import { NextRequest } from "next/server";
import { apiHandler, apiOk } from "@/lib/api";
import { requireApiWorker } from "@/lib/auth";
import { removeWorkerPhoto } from "@/lib/account";

export const dynamic = "force-dynamic";

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  return apiHandler(async () => {
    const user = await requireApiWorker();
    await removeWorkerPhoto(user, params.id);
    return apiOk({ ok: true });
  });
}
