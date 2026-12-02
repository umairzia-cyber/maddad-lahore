import type { Metadata } from "next";
import { browsePublicJobs, browseJobsForWorker, listCustomerJobs, categoriesAndAreas } from "@/lib/jobs";
import { getUser } from "@/lib/auth";
import { myBookings, codeForCustomer } from "@/lib/bookings";
import { myBids } from "@/lib/bids";
import { isPostgresAvailable, q } from "@/lib/db";
import { store } from "@/lib/store";
import { DEMO_ACCOUNTS, demoAccountsEnabled, photoUploadEnabled } from "@/lib/config";
import UnifiedMaddadApp from "@/components/UnifiedMaddadApp";

export const metadata: Metadata = {
  title: "Madadgaar Lahore – Local Services, Gigs & Everyday Help Across Lahore",
  description:
    "Lahore's open local marketplace for everything — home salon & mehndi, maids & cleaning, darzi/tailoring, home tuition, shifting & loaders, events, repairs, and local gigs. Free to post.",
  keywords: [
    "Lahore local services",
    "home salon mehndi Lahore",
    "maids cleaning Lahore",
    "darzi tailor Lahore",
    "home tutor Lahore",
    "house shifting Lahore",
    "local gigs Lahore",
    "AC repair electrician plumber Lahore",
    "Madadgaar",
  ],
  openGraph: {
    title: "Madadgaar Lahore – Post Any Request, Compare Local Quotes, Hire Direct",
    description:
      "Find or offer any local service across 20+ Lahore neighbourhoods with privacy-first address protection and free posting.",
    url: "https://maddadgaar.vercel.app/",
    siteName: "Madadgaar Lahore",
    locale: "en_PK",
    type: "website",
  },
  alternates: {
    canonical: "https://maddadgaar.vercel.app/",
  },
};

export default async function Home({ searchParams }: { searchParams?: { view?: string } }) {
  const [user, publicJobs, { categories, areas }] = await Promise.all([
    getUser(),
    browsePublicJobs(),
    categoriesAndAreas(),
  ]);

  let customerJobs: any[] = [];
  let bookings: any[] = [];
  let workerBids: any[] = [];
  let workerJobs: any[] = [];
  let notifications: any[] = [];
  let reports: any[] = [];
  let auditLogs: any[] = [];
  let workerProfile: any = null;

  if (user) {
    const isPg = await isPostgresAvailable();
    const [cJobs, bks, wBids, wJobs] = await Promise.all([
      listCustomerJobs(user),
      myBookings(user),
      user.is_worker ? myBids(user) : Promise.resolve([]),
      user.is_worker ? browseJobsForWorker(user) : Promise.resolve([]),
    ]);
    customerJobs = cJobs;
    bookings = bks.map((b) => ({
      ...b,
      completion_code: codeForCustomer(b, user),
    }));
    workerBids = wBids;
    workerJobs = wJobs;

    if (!isPg) {
      notifications = store.listNotifications(user.id);
      if (user.is_worker) {
        const wp = store.getWorkerProfile(user.id);
        if (wp) {
          workerProfile = {
            bio: wp.bio,
            experience_years: wp.experience_years ?? 0,
            accepting_bids: wp.accepting_bids,
            identity_status: wp.identity_status,
            categories: wp.categories,
            areas: wp.areas,
          };
        }
      }
      if (user.is_admin && user.account_status === "active") {
        reports = Array.from(store.reports.values()).filter((r) => r.status === "open");
        auditLogs = store.auditLogs;
      }
    } else {
      notifications = await q(
        `SELECT id, type, title, body, ref_type, ref_id, read_at, created_at FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50`,
        [user.id],
      );
      if (user.is_worker) {
        const [wp] = await q<{ bio: string; experience_years: number; accepting_bids: boolean; identity_status: string }>(
          `SELECT bio, experience_years, accepting_bids, identity_status::text FROM worker_profiles WHERE user_id=$1`,
          [user.id],
        );
        if (wp) {
          const cats = await q<{ category_id: number }>(`SELECT category_id FROM worker_categories WHERE user_id=$1`, [user.id]);
          const ars = await q<{ area_id: number }>(`SELECT area_id FROM worker_areas WHERE user_id=$1`, [user.id]);
          workerProfile = {
            ...wp,
            categories: cats.map((c) => c.category_id),
            areas: ars.map((a) => a.area_id),
          };
        }
      }
      if (user.is_admin && user.account_status === "active") {
        reports = await q(
          `SELECT id, target_type, target_id, category, details, status, created_at FROM reports WHERE status='open' ORDER BY created_at DESC LIMIT 50`,
        );
        auditLogs = await q(
          `SELECT id, actor_id, action, target_type, target_id, created_at FROM audit_logs ORDER BY created_at DESC LIMIT 50`,
        );
      }
    }
  }

  return (
    <UnifiedMaddadApp
      currentUser={user}
      initialView={searchParams?.view ?? null}
      initialPublicJobs={publicJobs}
      initialCustomerJobs={customerJobs}
      initialCustomerBookings={bookings}
      initialWorkerBids={workerBids}
      initialWorkerJobs={workerJobs}
      initialNotifications={notifications}
      initialReports={reports}
      initialAuditLogs={auditLogs}
      initialWorkerProfile={workerProfile}
      demoAccounts={demoAccountsEnabled() ? DEMO_ACCOUNTS.map((d) => ({ ...d })) : null}
      areas={areas}
      categories={categories}
      photoUploadsEnabled={photoUploadEnabled()}
    />
  );
}
