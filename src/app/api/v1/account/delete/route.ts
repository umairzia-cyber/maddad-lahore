import { NextRequest } from "next/server";
import { apiHandler, apiOk } from "@/lib/api";
import { requireApiUser } from "@/lib/auth";
import { deleteAccount } from "@/lib/account";
import { AppError } from "@/lib/state";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  return apiHandler(async () => {
    const user = await requireApiUser();
    const body = await req.json().catch(() => ({}));
    if (String(body?.confirm ?? "").trim() !== "DELETE") {
      throw new AppError("Type DELETE to confirm.");
    }
    const res = await deleteAccount(user);
    if (!res.ok) throw new AppError(res.message, "conflict");
    return apiOk(res);
  });
}
