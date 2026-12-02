import { apiHandler, apiOk } from "@/lib/api";
import { requireApiUser } from "@/lib/auth";
import { isPostgresAvailable, q } from "@/lib/db";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  return apiHandler(async () => {
    const user = await requireApiUser();
    if (!(await isPostgresAvailable())) {
      const items = store.listNotifications(user.id);
      const unread = store.unreadNotificationCount(user.id);
      return apiOk({ items, unread });
    }
    const items = await q<{
      id: string;
      type: string;
      title: string;
      body: string;
      ref_type: string | null;
      ref_id: string | null;
      read_at: Date | null;
      created_at: Date;
    }>(
      `SELECT id, type, title, body, ref_type, ref_id, read_at, created_at
       FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 80`,
      [user.id],
    );
    const unread = items.filter((n) => !n.read_at).length;
    return apiOk({ items, unread });
  });
}

export async function POST() {
  return apiHandler(async () => {
    const user = await requireApiUser();
    if (!(await isPostgresAvailable())) {
      store.markNotificationsRead(user.id);
    } else {
      await q("UPDATE notifications SET read_at=now() WHERE user_id=$1 AND read_at IS NULL", [user.id]);
    }
    return apiOk({ ok: true });
  });
}
