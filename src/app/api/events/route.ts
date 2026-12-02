import { NextRequest } from "next/server";
import { getUser } from "@/lib/auth";
import { isPostgresAvailable, one } from "@/lib/db";
import { store } from "@/lib/store";
import { onRealtimeEvent } from "@/lib/events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function snapshotFor(userId: string, jobId: string | null) {
  const isPg = await isPostgresAvailable();
  if (!isPg) {
    const unread = store.unreadNotificationCount(userId);
    let job: { status: string; bidCount: number; messageCount: number } | null = null;
    if (jobId) {
      const j = store.jobs.get(jobId);
      if (j) {
        const isCustomer = j.customer_id === userId;
        let bidCount = 0;
        let isBidder = false;
        for (const b of store.bids.values()) {
          if (b.job_id === jobId && ["active", "accepted"].includes(b.status)) {
            bidCount++;
            if (b.worker_id === userId) isBidder = true;
          }
        }
        const isParticipant = isCustomer || isBidder;
        if (isParticipant) {
          const msgs = store.getJobMessages(jobId, isCustomer ? null : userId);
          job = { status: j.status, bidCount, messageCount: msgs.length };
        }
      }
    }
    return { unread, job };
  }

  const unreadRow = await one<{ n: number }>(
    "SELECT count(*)::int AS n FROM notifications WHERE user_id=$1 AND read_at IS NULL",
    [userId],
  );
  let job: { status: string; bidCount: number; messageCount: number } | null = null;
  if (jobId && /^[0-9a-f-]{36}$/i.test(jobId)) {
    const jRow = await one<{ status: string; customer_id: string; bid_count: number }>(
      `SELECT j.status::text, j.customer_id,
              (SELECT count(*)::int FROM bids b WHERE b.job_id=j.id AND b.status IN ('active','accepted')) AS bid_count
       FROM jobs j WHERE j.id=$1 AND j.hidden_at IS NULL`,
      [jobId],
    );
    if (jRow) {
      const isCustomer = jRow.customer_id === userId;
      const isWorkerParticipant =
        !isCustomer &&
        (await one(
          "SELECT 1 FROM bids WHERE job_id=$1 AND worker_id=$2 UNION SELECT 1 FROM bookings WHERE job_id=$1 AND worker_id=$2 LIMIT 1",
          [jobId, userId],
        )) !== null;
      if (isCustomer || isWorkerParticipant) {
        const msgRow = isCustomer
          ? await one<{ n: number }>("SELECT count(*)::int AS n FROM listing_inquiries WHERE listing_id=$1", [jobId])
          : await one<{ n: number }>(
              "SELECT count(*)::int AS n FROM listing_inquiries WHERE listing_id=$1 AND (thread_worker_id=$2 OR (thread_worker_id IS NULL AND sender_id=$2))",
              [jobId, userId],
            );
        job = { status: jRow.status, bidCount: jRow.bid_count, messageCount: msgRow?.n ?? 0 };
      }
    }
  }
  return { unread: unreadRow?.n ?? 0, job };
}

/**
 * Authenticated Server-Sent Events (SSE) stream for live unread notification badges
 * and active job room updates (new bids, private chat messages, booking status transitions).
 * Closes cleanly after 25s so serverless runtimes stay bounded; EventSource reconnects automatically.
 */
export async function GET(req: NextRequest) {
  const user = await getUser();
  if (!user) {
    return new Response(JSON.stringify({ error: "Authentication required." }), {
      status: 401,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }

  const jobId = req.nextUrl.searchParams.get("jobId");
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let lastSerialized = "";

      const writeFrame = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          closed = true;
        }
      };

      const pushSnapshot = async (force = false) => {
        if (closed) return;
        try {
          const snap = await snapshotFor(user.id, jobId);
          const serialized = JSON.stringify(snap);
          if (force || serialized !== lastSerialized) {
            lastSerialized = serialized;
            writeFrame(force ? "snapshot" : "update", { ...snap, ts: Date.now() });
          }
        } catch {
          // Ignore transient polling failures inside SSE stream
        }
      };

      // Tell browser EventSource to reconnect cleanly after 4 seconds
      controller.enqueue(encoder.encode("retry: 4000\n\n"));
      void pushSnapshot(true);

      const unsubscribe = onRealtimeEvent((ev) => {
        if (closed) return;
        const relevant =
          (ev.userId && ev.userId === user.id) ||
          (jobId && ev.jobId && ev.jobId === jobId);
        if (relevant) {
          void pushSnapshot(false);
        }
      });

      const pollTimer = setInterval(() => {
        void pushSnapshot(false);
      }, 4500);

      const closeTimer = setTimeout(() => {
        cleanup();
      }, 25_000);

      const cleanup = () => {
        if (closed) return;
        closed = true;
        unsubscribe();
        clearInterval(pollTimer);
        clearTimeout(closeTimer);
        try {
          controller.close();
        } catch {
          // Already closed
        }
      };

      req.signal.addEventListener("abort", cleanup);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
