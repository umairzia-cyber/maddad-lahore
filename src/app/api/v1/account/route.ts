import { NextRequest } from "next/server";
import { apiHandler, apiOk } from "@/lib/api";
import { requireApiUser } from "@/lib/auth";
import { getMobileNotificationPrefs, updateDisplayName, updateNotificationPrefs } from "@/lib/account";

export const dynamic = "force-dynamic";

export async function GET() {
  return apiHandler(async () => {
    const user = await requireApiUser();
    const prefs = await getMobileNotificationPrefs(user);
    return apiOk({ user, prefs });
  });
}

export async function PATCH(req: NextRequest) {
  return apiHandler(async () => {
    const user = await requireApiUser();
    const body = await req.json().catch(() => ({}));
    if (typeof body?.displayName === "string") {
      await updateDisplayName(user, body.displayName);
    }
    if (body?.prefs && typeof body.prefs === "object") {
      const current = await getMobileNotificationPrefs(user);
      await updateNotificationPrefs(
        user,
        typeof body.prefs.in_app === "boolean" ? body.prefs.in_app : current.in_app,
        typeof body.prefs.whatsapp === "boolean" ? body.prefs.whatsapp : current.whatsapp,
        typeof body.prefs.push === "boolean" ? body.prefs.push : current.push,
      );
    }
    const prefs = await getMobileNotificationPrefs(user);
    return apiOk({ ok: true, prefs });
  });
}
