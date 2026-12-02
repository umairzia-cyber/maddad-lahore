import { NextRequest } from "next/server";
import { apiHandler, apiOk, readBodyAsFormData } from "@/lib/api";
import { requireApiActive, requireApiUser } from "@/lib/auth";
import { saveWorkerProfile } from "@/lib/account";
import { isPostgresAvailable, one, q } from "@/lib/db";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  return apiHandler(async () => {
    const user = await requireApiUser();
    if (!(await isPostgresAvailable())) {
      const wp = store.getWorkerProfile(user.id);
      return apiOk({ profile: wp, photoIds: [] });
    }

    const row = await one<{
      bio: string;
      experience_years: number;
      accepting_bids: boolean;
      paused_until: Date | null;
      hide_avatar_publicly: boolean;
      has_avatar: boolean;
      identity_status: string;
    }>(
      `SELECT bio, experience_years, accepting_bids, paused_until,
              hide_avatar_publicly, (avatar_storage_key IS NOT NULL) AS has_avatar,
              identity_status::text
       FROM worker_profiles WHERE user_id=$1`,
      [user.id],
    );
    if (!row) return apiOk({ profile: null, photoIds: [] });

    const [cats, areas, photos] = await Promise.all([
      q<{ category_id: number }>("SELECT category_id FROM worker_categories WHERE user_id=$1", [user.id]),
      q<{ area_id: number }>("SELECT area_id FROM worker_areas WHERE user_id=$1", [user.id]),
      q<{ id: string }>("SELECT id FROM worker_photos WHERE user_id=$1 ORDER BY created_at", [user.id]),
    ]);

    return apiOk({
      profile: {
        ...row,
        categories: cats.map((c) => c.category_id),
        areas: areas.map((a) => a.area_id),
      },
      photoIds: photos.map((p) => p.id),
    });
  });
}

export async function PUT(req: NextRequest) {
  return apiHandler(async () => {
    const user = await requireApiActive();
    const fd = await readBodyAsFormData(req);
    await saveWorkerProfile(user, fd);
    return apiOk({ ok: true });
  });
}
