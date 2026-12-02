import { NextRequest } from "next/server";
import { apiHandler, apiOk } from "@/lib/api";
import { loginAsDemoUserWithToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  return apiHandler(async () => {
    const body = await req.json().catch(() => ({}));
    const phone = String(body?.phone ?? "").trim();
    const { user, token } = await loginAsDemoUserWithToken(phone, { setCookie: false });
    return apiOk({ token, user });
  });
}
