import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { getCustomerJob, getEligibleJob } from "@/lib/jobs";
import { getBookingByJob } from "@/lib/bookings";
import { listBidsForCustomer } from "@/lib/bids";

export const dynamic = "force-dynamic";

/**
 * Authenticated live-state snapshot for a specific job room (`/jobs/[id]`).
 * Returns strictly role-scoped counts/status so clients can synchronize without full reloads.
 */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const jobId = params.id;
  const [customerJob, booking] = await Promise.all([
    getCustomerJob(user, jobId),
    getBookingByJob(user, jobId),
  ]);

  if (customerJob) {
    const bids = await listBidsForCustomer(user, jobId).catch(() => []);
    return NextResponse.json(
      {
        role: "customer",
        status: customerJob.status,
        bidCount: bids.length,
        bookingStatus: booking?.status ?? null,
        ts: Date.now(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (booking) {
    return NextResponse.json(
      {
        role: booking.worker_id === user.id ? "worker" : "customer",
        status: booking.status,
        bidCount: 1,
        bookingStatus: booking.status,
        ts: Date.now(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const eligible = user.is_worker ? await getEligibleJob(user, jobId) : null;
  if (eligible) {
    return NextResponse.json(
      {
        role: "worker",
        status: eligible.status,
        bidCount: eligible.bid_count,
        myBidStatus: eligible.my_bid_status,
        bookingStatus: null,
        ts: Date.now(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json({ error: "Not found." }, { status: 404 });
}
