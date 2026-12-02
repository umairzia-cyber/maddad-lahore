import { NextRequest } from "next/server";
import { apiHandler, apiOk } from "@/lib/api";
import { requireApiActive, requireApiUser, SessionUser } from "@/lib/auth";
import { getEligibleJob } from "@/lib/jobs";
import { isPostgresAvailable, one, q } from "@/lib/db";
import { store } from "@/lib/store";
import { AppError } from "@/lib/state";
import { maskSensitiveContact } from "@/lib/phone";
import { rateLimit } from "@/lib/ratelimit";
import { emitRealtimeEvent } from "@/lib/events";

export const dynamic = "force-dynamic";

async function checkChatAccess(u: SessionUser, jobId: string, isPg: boolean) {
  const isAdmin = u.is_admin && u.account_status === "active";
  if (!isPg) {
    const j = store.jobs.get(jobId);
    if (!j || j.hidden_at) return { allowed: false, customerId: null as string | null };
    const isCustomer = j.customer_id === u.id;
    const isBidder = Array.from(store.bids.values()).some((b) => b.job_id === jobId && b.worker_id === u.id);
    const isBookingParty = Array.from(store.bookings.values()).some(
      (bk) => bk.job_id === jobId && (bk.customer_id === u.id || bk.worker_id === u.id),
    );
    const isEligible = j.status === "open" && u.is_worker && store.getEligibleJob(u.id, jobId) !== null;
    const isOfferInquiry = j.status === "open" && j.listing_type === "service_offer";
    return {
      allowed: isCustomer || isAdmin || (j.status === "open" ? isBidder || isEligible || isOfferInquiry : isBookingParty),
      customerId: j.customer_id,
    };
  }

  const job = await one<{ customer_id: string; status: string; listing_type: string | null }>(
    "SELECT customer_id, status::text, listing_type::text FROM jobs WHERE id=$1 AND hidden_at IS NULL",
    [jobId],
  );
  if (!job) return { allowed: false, customerId: null as string | null };
  if (job.customer_id === u.id || isAdmin) return { allowed: true, customerId: job.customer_id };
  if (job.status === "open") {
    if (job.listing_type === "service_offer") return { allowed: true, customerId: job.customer_id };
    const isBidder = (await one("SELECT 1 FROM bids WHERE job_id=$1 AND worker_id=$2", [jobId, u.id])) !== null;
    if (isBidder) return { allowed: true, customerId: job.customer_id };
    if (u.is_worker && (await getEligibleJob(u, jobId))) return { allowed: true, customerId: job.customer_id };
    return { allowed: false, customerId: job.customer_id };
  }
  const isBookingParty =
    (await one("SELECT 1 FROM bookings WHERE job_id=$1 AND (customer_id=$2 OR worker_id=$2)", [jobId, u.id])) !== null;
  return { allowed: isBookingParty, customerId: job.customer_id };
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  return apiHandler(async () => {
    const u = await requireApiUser();
    const jobId = params.id;
    const workerId = req.nextUrl.searchParams.get("workerId");
    const isPg = await isPostgresAvailable();
    const access = await checkChatAccess(u, jobId, isPg);
    if (!access.allowed || !access.customerId) {
      throw new AppError("You don't have access to chat on this listing.", "forbidden");
    }

    const isCustomer = u.id === access.customerId;
    const isAdmin = u.is_admin && u.account_status === "active";
    const scopedWorkerId = isCustomer || isAdmin ? workerId?.trim() || null : u.id;

    if (!isPg) {
      store.markChatThreadRead(jobId, u.id, scopedWorkerId);
      const messages = store.getJobMessages(jobId, scopedWorkerId).map((m) => ({
        ...m,
        created_at: m.created_at.toISOString(),
      }));
      return apiOk({ messages });
    }

    if (scopedWorkerId) {
      await q(
        `UPDATE listing_inquiries SET read_at = now()
         WHERE listing_id=$1 AND read_at IS NULL AND (sender_id IS NULL OR sender_id <> $2)
           AND (thread_worker_id=$3 OR (thread_worker_id IS NULL AND sender_id=$3))`,
        [jobId, u.id, scopedWorkerId],
      ).catch(() => undefined);
    }

    const rows = scopedWorkerId
      ? await q<{ id: string; listing_id: string; sender_id: string | null; message: string; created_at: Date; display_name: string | null }>(
          `SELECT i.id, i.listing_id, i.sender_id, i.message, i.created_at, u.display_name
           FROM listing_inquiries i LEFT JOIN users u ON u.id = i.sender_id
           WHERE i.listing_id=$1 AND (i.thread_worker_id=$2 OR (i.thread_worker_id IS NULL AND i.sender_id=$2))
           ORDER BY i.created_at ASC`,
          [jobId, scopedWorkerId],
        )
      : await q<{ id: string; listing_id: string; sender_id: string | null; message: string; created_at: Date; display_name: string | null }>(
          `SELECT i.id, i.listing_id, i.sender_id, i.message, i.created_at, u.display_name
           FROM listing_inquiries i LEFT JOIN users u ON u.id = i.sender_id
           WHERE i.listing_id=$1 ORDER BY i.created_at ASC`,
          [jobId],
        );

    const messages = rows.map((r) => {
      const isCust = r.sender_id === access.customerId;
      return {
        id: r.id,
        job_id: r.listing_id,
        sender_id: r.sender_id || "guest",
        sender_role: isCust ? "customer" : "worker",
        sender_name: r.display_name || (isCust ? "Customer" : "Service Provider"),
        message: r.message,
        created_at: new Date(r.created_at).toISOString(),
      };
    });
    return apiOk({ messages });
  });
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  return apiHandler(async () => {
    const u = await requireApiActive();
    const jobId = params.id;
    const body = await req.json().catch(() => ({}));
    const rawClean = String(body?.message ?? "").trim();
    const workerId = body?.workerId ? String(body.workerId).trim() : null;

    if (!rawClean || rawClean.length < 2) throw new AppError("Message must be at least 2 characters.");
    if (rawClean.length > 1500) throw new AppError("Message is too long (max 1500 characters).");

    await rateLimit(`chat:${u.id}`, 60, 3600);
    const isPg = await isPostgresAvailable();
    const access = await checkChatAccess(u, jobId, isPg);
    if (!access.allowed || !access.customerId) {
      throw new AppError("You don't have access to chat on this listing.", "forbidden");
    }

    const clean = maskSensitiveContact(rawClean);
    const isCustomer = u.id === access.customerId;
    const senderRole: "customer" | "worker" = isCustomer ? "customer" : "worker";
    const senderName = u.display_name || (isCustomer ? "Customer" : "Service Provider");
    const threadWorkerId = isCustomer ? workerId : u.id;

    if (isPg) {
      const resolvedThread =
        threadWorkerId ||
        (isCustomer
          ? (
              await one<{ worker_id: string }>(
                "SELECT worker_id FROM bids WHERE job_id=$1 AND status IN ('active','accepted') ORDER BY updated_at DESC LIMIT 1",
                [jobId],
              )
            )?.worker_id || null
          : u.id);

      const inserted = await one<{ id: string; created_at: Date }>(
        `INSERT INTO listing_inquiries (listing_id, sender_id, message, inquiry_type, thread_worker_id)
         VALUES ($1, $2, $3, 'question', $4) RETURNING id, created_at`,
        [jobId, u.id, clean, resolvedThread],
      );
      const recipientId = isCustomer ? resolvedThread : access.customerId;
      if (recipientId && recipientId !== u.id) {
        await q(
          `INSERT INTO notifications (user_id, type, title, body, ref_type, ref_id)
           VALUES ($1, 'chat_message', 'New message on listing', $2, 'job', $3)`,
          [recipientId, `${senderName}: "${clean.slice(0, 60)}"`, jobId],
        );
        emitRealtimeEvent({ type: "chat", userId: recipientId, jobId });
      }
      return apiOk(
        {
          message: {
            id: inserted!.id,
            job_id: jobId,
            sender_id: u.id,
            sender_role: senderRole,
            sender_name: senderName,
            message: clean,
            created_at: new Date(inserted!.created_at).toISOString(),
          },
        },
        201,
      );
    }

    const saved = store.sendJobMessage(jobId, u.id, clean, senderRole, senderName, threadWorkerId);
    return apiOk({ message: { ...saved, created_at: saved.created_at.toISOString() } }, 201);
  });
}
