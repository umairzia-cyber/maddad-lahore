import { NextRequest } from "next/server";
import { apiHandler, apiOk, readBodyAsFormData } from "@/lib/api";
import { getUser, requireApiActive } from "@/lib/auth";
import {
  cancelJob,
  getCustomerJob,
  getEligibleJob,
  getPrivateDetails,
  getPublicJob,
  isValidUuid,
  updateOpenJob,
} from "@/lib/jobs";
import { listBidsForCustomer } from "@/lib/bids";
import { codeForCustomer, getBookingByJob } from "@/lib/bookings";
import { reviewStateForBooking } from "@/lib/reviews";
import { isPostgresAvailable, q } from "@/lib/db";
import { store } from "@/lib/store";
import { AppError } from "@/lib/state";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  return apiHandler(async () => {
    const jobId = params.id;
    const isPg = await isPostgresAvailable();
    if (isPg && !isValidUuid(jobId)) {
      throw new AppError("Job not found.", "not_found");
    }
    const user = await getUser();

    const customerJob = user ? await getCustomerJob(user, jobId) : null;
    const isCustomer = Boolean(customerJob);
    const booking = user ? await getBookingByJob(user, jobId) : null;
    const isSelectedWorker = Boolean(booking && booking.worker_id === user?.id);

    const eligibleJob =
      !isCustomer && !isSelectedWorker && user?.is_worker ? await getEligibleJob(user, jobId) : null;

    const publicJob = !customerJob && !isSelectedWorker && !eligibleJob ? await getPublicJob(jobId) : null;

    if (!customerJob && !isSelectedWorker && !eligibleJob && !publicJob) {
      throw new AppError("Job not found.", "not_found");
    }

    const job = customerJob || eligibleJob || publicJob || {
      id: booking!.job_id,
      title: booking!.title,
      description: "",
      category: "",
      area: "Lahore",
      status: booking!.status,
      budget_min: null,
      budget_max: null,
      asap: false,
      preferred_at: null,
      created_at: booking!.selected_at,
      expires_at: booking!.selected_at,
      bid_count: 1,
      my_bid_status: null,
      listing_type: "service_request",
    };

    const photoIds = !isPg
      ? []
      : (await q<{ id: string }>("SELECT id FROM job_photos WHERE job_id=$1 ORDER BY created_at", [jobId])).map(
          (r) => r.id,
        );

    const privateDetails = user ? await getPrivateDetails(user, jobId) : null;
    const completionCode = booking && user ? codeForCustomer(booking, user) : null;
    const bids = isCustomer && user && job.status === "open" ? await listBidsForCustomer(user, jobId) : [];
    const reviewState =
      booking && user && booking.status === "completed" ? await reviewStateForBooking(user, booking.id) : null;

    const workerExistingBid = user?.is_worker
      ? !isPg
        ? Array.from(store.bids.values()).find(
            (b) => b.job_id === jobId && b.worker_id === user.id && ["active", "accepted"].includes(b.status),
          ) || null
        : (
            await q<{
              id: string;
              amount: number;
              timing_text: string;
              message: string;
              inclusions: string;
              exclusions: string;
              status: string;
            }>(
              `SELECT id, amount, timing_text, message, inclusions, exclusions, status::text
               FROM bids WHERE job_id=$1 AND worker_id=$2 AND status IN ('active','accepted')`,
              [jobId, user.id],
            )
          )[0] || null
      : null;

    const unreadChatCounts: Record<string, number> = {};
    if (user && (isCustomer || booking)) {
      if (!isPg) {
        Object.assign(unreadChatCounts, store.unreadChatCountsForJob(jobId, user.id));
      } else {
        const rows = await q<{ thread_key: string; unread_count: number }>(
          `SELECT COALESCE(thread_worker_id::text, sender_id::text, 'general') AS thread_key,
                  count(*)::int AS unread_count
           FROM listing_inquiries
           WHERE listing_id=$1 AND read_at IS NULL AND (sender_id IS NULL OR sender_id <> $2)
           GROUP BY 1`,
          [jobId, user.id],
        ).catch(() => []);
        for (const r of rows) unreadChatCounts[r.thread_key] = r.unread_count;
      }
    }

    return apiOk({
      job,
      photoIds,
      role: isCustomer ? "customer" : isSelectedWorker ? "selected_worker" : eligibleJob ? "eligible_worker" : "viewer",
      booking,
      completionCode,
      privateDetails,
      bids,
      workerExistingBid,
      reviewState,
      unreadChatCounts,
    });
  });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  return apiHandler(async () => {
    const user = await requireApiActive();
    const fd = await readBodyAsFormData(req);
    await updateOpenJob(user, params.id, fd);
    return apiOk({ ok: true });
  });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  return apiHandler(async () => {
    const user = await requireApiActive();
    await cancelJob(user, params.id);
    return apiOk({ ok: true });
  });
}
