import { NextRequest } from "next/server";
import { apiHandler, apiOk } from "@/lib/api";
import { requireApiWorker } from "@/lib/auth";
import { removeWorkerAvatar, uploadWorkerAvatar } from "@/lib/account";
import { AppError } from "@/lib/state";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  return apiHandler(async () => {
    const user = await requireApiWorker();
    const fd = await req.formData();
    const file = fd.get("avatar") as File | null;
    if (!file?.size) throw new AppError("Choose a profile photo.");
    await uploadWorkerAvatar(user, file);
    return apiOk({ ok: true });
  });
}

export async function DELETE() {
  return apiHandler(async () => {
    const user = await requireApiWorker();
    await removeWorkerAvatar(user);
    return apiOk({ ok: true });
  });
}
