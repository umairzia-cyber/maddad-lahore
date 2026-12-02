import { NextRequest } from "next/server";
import { apiHandler, apiOk } from "@/lib/api";
import { getUser } from "@/lib/auth";
import { AppError } from "@/lib/state";
import { maskSensitiveContact, normalizePkPhone } from "@/lib/phone";
import { rateLimit } from "@/lib/ratelimit";
import { isPostgresAvailable, one, q } from "@/lib/db";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  return apiHandler(async () => {
    const body = await req.json().catch(() => ({}));
    const jobId = params.id;
    const rawMessage = String(body?.message ?? "").trim();
    const offerPriceRaw = body?.offerPrice != null && body.offerPrice !== "" ? Number(body.offerPrice) : null;
    const offerPrice = offerPriceRaw && Number.isInteger(offerPriceRaw) && offerPriceRaw > 0 ? offerPriceRaw : null;
    const phoneInput = String(body?.phone ?? "").trim();

    if (!rawMessage || rawMessage.length < 3 || rawMessage.length > 1500) {
      throw new AppError("Please write a message between 3 and 1500 characters.");
    }

    const u = await getUser();
    if (u && u.account_status !== "active") {
      throw new AppError("Your account is restricted. You can't send inquiries.", "forbidden");
    }
    const senderPhone = u?.phone || (phoneInput ? normalizePkPhone(phoneInput) : null);
    if (!senderPhone) throw new AppError("Please provide a valid Pakistani mobile number.");

    await rateLimit(`inquiry:${u?.id || senderPhone}`, 20, 3600);
    const message = maskSensitiveContact(rawMessage);

    if (await isPostgresAvailable()) {
      const job = await one<{ customer_id: string; status: string }>(
        "SELECT customer_id, status::text FROM jobs WHERE id=$1 AND hidden_at IS NULL",
        [jobId],
      );
      if (!job || job.status !== "open") throw new AppError("This listing is no longer open for inquiries.", "not_found");
      await q(
        `INSERT INTO listing_inquiries (listing_id, sender_id, sender_phone, message, offer_amount, inquiry_type, thread_worker_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [jobId, u?.id || null, senderPhone, message, offerPrice, offerPrice ? "offer" : "question", u?.id || null],
      );
      await q(
        `INSERT INTO notifications (user_id, type, title, body, ref_type, ref_id)
         VALUES ($1, 'inquiry_received', 'New Inquiry on your listing', $2, 'job', $3)`,
        [job.customer_id, `Someone inquired: "${message.slice(0, 80)}"`, jobId],
      );
    } else {
      const job = store.jobs.get(jobId);
      if (!job || job.status !== "open" || job.hidden_at) {
        throw new AppError("This listing is no longer open for inquiries.", "not_found");
      }
      const offerPrefix = offerPrice ? `[Offer: Rs ${offerPrice.toLocaleString("en-PK")}] ` : "";
      const threadId = u?.id || `guest:${senderPhone}`;
      store.sendJobMessage(
        jobId,
        threadId,
        `${offerPrefix}${message}`,
        "worker",
        u?.display_name || "Interested User",
        threadId,
      );
    }

    return apiOk({ ok: true, message: "Your inquiry has been sent!" }, 201);
  });
}
