import { apiHandler, apiOk } from "@/lib/api";
import { getUser } from "@/lib/auth";
import { categoriesAndAreas } from "@/lib/jobs";
import { DEMO_ACCOUNTS, demoAccountsEnabled, identityUploadEnabled, photoUploadEnabled } from "@/lib/config";
import { getSettings } from "@/lib/settings";
import { isPostgresAvailable, one } from "@/lib/db";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  return apiHandler(async () => {
    const [user, { categories, areas }, settings] = await Promise.all([
      getUser(),
      categoriesAndAreas(),
      getSettings(),
    ]);

    let unreadNotifications = 0;
    if (user) {
      if (!(await isPostgresAvailable())) {
        unreadNotifications = store.unreadNotificationCount(user.id);
      } else {
        const row = await one<{ n: number }>(
          "SELECT count(*)::int AS n FROM notifications WHERE user_id=$1 AND read_at IS NULL",
          [user.id],
        );
        unreadNotifications = row?.n ?? 0;
      }
    }

    return apiOk({
      user,
      unreadNotifications,
      categories,
      areas,
      features: {
        photoUploadsEnabled: photoUploadEnabled(),
        identityUploadsEnabled: identityUploadEnabled(),
        demoAccountsEnabled: demoAccountsEnabled(),
      },
      settings: {
        matchRadiusKm: settings.matchRadiusKm,
        commissionRateBps: settings.commissionRateBps,
        identityPolicy: settings.identityPolicy,
      },
      demoAccounts: demoAccountsEnabled() ? DEMO_ACCOUNTS : [],
    });
  });
}
