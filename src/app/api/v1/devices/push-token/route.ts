import { NextRequest } from "next/server";
import { apiHandler, apiOk } from "@/lib/api";
import { requireApiUser } from "@/lib/auth";
import { registerPushToken, unregisterPushToken } from "@/lib/notify";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  return apiHandler(async () => {
    const user = await requireApiUser();
    const body = await req.json().catch(() => ({}));
    const token = String(body?.token ?? "");
    const platform = body?.platform === "ios" ? "ios" : "android";
    const deviceName = body?.deviceName ? String(body.deviceName) : null;
    await registerPushToken(user.id, token, platform, deviceName);
    return apiOk({ ok: true });
  });
}

export async function DELETE(req: NextRequest) {
  return apiHandler(async () => {
    const user = await requireApiUser();
    const body = await req.json().catch(() => ({}));
    const token = String(body?.token ?? "");
    await unregisterPushToken(user.id, token);
    return apiOk({ ok: true });
  });
}
