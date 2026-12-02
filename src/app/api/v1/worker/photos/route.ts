import { NextRequest } from "next/server";
import { apiHandler, apiOk } from "@/lib/api";
import { requireApiWorker } from "@/lib/auth";
import { addWorkerPhoto } from "@/lib/account";
import { AppError } from "@/lib/state";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  return apiHandler(async () => {
    const user = await requireApiWorker();
    const fd = await req.formData();
    const file = fd.get("photo") as File | null;
    if (!file?.size) throw new AppError("Choose a photo.");
    await addWorkerPhoto(user, file);
    return apiOk({ ok: true }, 201);
  });
}
