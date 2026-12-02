import { apiHandler, apiOk } from "@/lib/api";
import { getUser, logout } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  return apiHandler(async () => {
    const user = await getUser();
    return apiOk({ user });
  });
}

export async function DELETE() {
  return apiHandler(async () => {
    await logout();
    return apiOk({ ok: true });
  });
}
