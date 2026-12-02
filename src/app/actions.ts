"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  requestOtp, verifyOtp, logout, getUser, requireUser, requireActive, requireWorker, requireAdmin, loginAsDemoUser,
} from "@/lib/auth";
import { AppError } from "@/lib/state";
import { DEMO_ACCOUNTS, demoAccountsEnabled } from "@/lib/config";
import { normalizePkPhone, maskSensitiveContact } from "@/lib/phone";
import { log, reportError } from "@/lib/logger";
import { createDraft, publishJob, cancelJob, updateOpenJob, createAndPublishJob, categoriesAndAreas, getEligibleJob } from "@/lib/jobs";
import { emitRealtimeEvent } from "@/lib/events";
import { submitBid, withdrawBid, acceptBid, listBidsForCustomer, BidCard } from "@/lib/bids";
import { progress, reportProblem, Action } from "@/lib/bookings";
import { submitReview, createReport } from "@/lib/reviews";
import {
  saveWorkerProfile, addWorkerPhoto, removeWorkerPhoto, uploadWorkerAvatar, removeWorkerAvatar,
  submitIdentity, updateNotificationPrefs, updateDisplayName, submitAppeal, deleteAccount,
} from "@/lib/account";
import { creditProviderWallet } from "@/lib/wallet";
import { moderate, addReportNote, closeAppeal, decideIdentity, updateSettings, adminExpandJob } from "@/lib/admin";
import { q, one, isPostgresAvailable } from "@/lib/db";
import { store } from "@/lib/store";
import { rateLimit } from "@/lib/ratelimit";
import { collectSignup, collectJobLead, collectBidActivity } from "@/lib/supabase";

export type FormState = { error?: string; ok?: string; devCode?: string; phone?: string; jobId?: string; next?: string } | null;

/** Converts expected AppErrors to form messages; lets Next redirect/notFound signals through. */
async function wrap(fn: () => Promise<FormState | void>): Promise<FormState> {
  try {
    return (await fn()) ?? null;
  } catch (e) {
    if (e instanceof AppError) return { error: e.message };
    const digest = (e as { digest?: string })?.digest;
    if (typeof digest === "string" && digest.startsWith("NEXT_")) throw e;
    reportError(e, { where: "server_action" });
    return { error: "Something went wrong. Please try again." };
  }
}

const str = (f: FormData, k: string) => String(f.get(k) ?? "");

// ---------- auth ----------
export async function requestOtpAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const channel = (str(f, "channel") || "whatsapp") as "whatsapp" | "sms";
    const r = await requestOtp(str(f, "phone"), channel);
    return {
      phone: r.phone,
      devCode: r.devCode,
      channel: r.channel,
      ok: r.channel === "whatsapp" ? "Verification code sent to your WhatsApp." : "Verification code sent via SMS.",
    };
  });
}

export async function signUpAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const name = str(f, "name").trim();
    const phone = str(f, "phone").trim();
    const channel = (str(f, "channel") || "whatsapp") as "whatsapp" | "sms";

    if (!name || name.length < 2) {
      throw new AppError("Please enter your real full name.");
    }
    if (!phone) {
      throw new AppError("Please enter your Pakistani mobile number.");
    }

    const r = await requestOtp(phone, channel);

    return {
      phone: r.phone,
      devCode: r.devCode,
      channel: r.channel,
      ok: r.channel === "whatsapp" ? "Verification code sent to your WhatsApp." : "Verification code sent to your mobile.",
    };
  });
}

export async function verifyOtpAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const phone = str(f, "phone");
    const verifiedUser = await verifyOtp(phone, str(f, "code"));

    // If registration metadata was provided, initialize user profile honestly using the verified user directly
    // (avoids calling React.cache(getUser) in the same request after cookies().set())
    const name = str(f, "name").trim();
    const role = str(f, "role").trim() === "worker" ? "technician" : "customer";
    const trade = str(f, "trade").trim();
    const area = str(f, "area").trim();

    if (name) {
      try {
        await updateDisplayName(verifiedUser, name);
        if (str(f, "role") === "worker") {
          const { categories, areas } = await categoriesAndAreas();
          const validCatIds = new Set(categories.map((c) => c.id));
          const validAreaIds = new Set(areas.map((a) => a.id));

          const profileFd = new FormData();
          profileFd.set("displayName", name);
          profileFd.set("bio", `${name} · Independent local service provider in Lahore.`);
          profileFd.set("experienceYears", "0");
          profileFd.set("acceptingBids", "on");
          profileFd.set("pauseMode", "active");

          const selectedCatIds = f
            .getAll("categoryIds")
            .map((v) => Number(v))
            .filter((n) => Number.isInteger(n) && validCatIds.has(n));
          if (selectedCatIds.length > 0) {
            for (const cid of new Set(selectedCatIds)) {
              profileFd.append("categoryIds", String(cid));
            }
          } else if (trade === "electrical") {
            profileFd.append("categoryIds", "2");
          } else if (trade === "both") {
            profileFd.append("categoryIds", "1");
            profileFd.append("categoryIds", "2");
          } else {
            profileFd.append("categoryIds", String(categories[0]?.id ?? 16));
          }

          const selectedAreaIds = f
            .getAll("areaIds")
            .map((v) => Number(v))
            .filter((n) => Number.isInteger(n) && validAreaIds.has(n));
          if (selectedAreaIds.length > 0) {
            for (const aid of new Set(selectedAreaIds)) {
              profileFd.append("areaIds", String(aid));
            }
          } else {
            const matchedArea = areas.find(
              (a) => a.name.toLowerCase() === area.toLowerCase() || a.name.toLowerCase().includes(area.toLowerCase()),
            );
            profileFd.append("areaIds", String(matchedArea?.id ?? areas[0]?.id ?? 1));
          }
          await saveWorkerProfile(verifiedUser, profileFd);
        }
      } catch (err) {
        const digest = (err as { digest?: string })?.digest;
        if (typeof digest === "string" && digest.startsWith("NEXT_")) throw err;
        log.warn("verify_otp_profile_init_failed", { err, role });
      }

      try {
        // Collect signup lead only AFTER verified OTP authentication
        await collectSignup({ name, phone, role, trade, area });
      } catch (err) {
        log.warn("collect_signup_failed", { err });
      }
    }

    revalidatePath("/", "layout");
    const nextUrl = str(f, "next").trim();
    const safeNext = nextUrl.startsWith("/") && !nextUrl.startsWith("//") ? nextUrl : null;
    if (str(f, "native_form") === "1") {
      redirect(safeNext || "/");
    }
    return { ok: "Signed in successfully.", next: safeNext || undefined };
  });
}
export async function switchDemoUserAction(phone: string): Promise<FormState> {
  return wrap(async () => {
    const normalized = normalizePkPhone(String(phone ?? ""));
    const allowed = DEMO_ACCOUNTS.some((d) => normalizePkPhone(d.phone) === normalized);
    if (!demoAccountsEnabled() || !normalized || !allowed) {
      throw new AppError("Demo sign-in isn't available.", "forbidden");
    }
    await loginAsDemoUser(phone);
    revalidatePath("/", "layout");
    return { ok: "Demo session active." };
  });
}
export async function logoutAction() {
  await logout();
  revalidatePath("/", "layout");
  redirect("/");
}

// ---------- account ----------
export async function saveNameAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const u = await requireUser();
    await updateDisplayName(u, str(f, "displayName"));
    revalidatePath("/", "layout");
    if (f.get("setup")) redirect("/dashboard");
    return { ok: "Saved." };
  });
}
export async function prefsAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    await updateNotificationPrefs(await requireUser(), f.get("in_app") === "on", f.get("whatsapp") === "on");
    revalidatePath("/account");
    return { ok: "Saved." };
  });
}
export async function appealAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    await submitAppeal(await requireUser(), str(f, "message"));
    return { ok: "Your appeal was sent. A moderator will review it." };
  });
}
export async function deleteAccountAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const u = await requireUser();
    if (str(f, "confirm") !== "DELETE") throw new AppError("Type DELETE to confirm.");
    const r = await deleteAccount(u);
    if (!r.ok) return { error: r.message };
    redirect("/?deleted=1");
  });
}

// ---------- jobs ----------
export async function createJobAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const u = await requireActive();
    const id = await createDraft(u, f);
    redirect(`/jobs/${id}/preview`);
  });
}
export async function publishJobAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const u = await requireActive();
    await publishJob(u, str(f, "jobId"));
    redirect(`/jobs/${str(f, "jobId")}`);
  });
}
export async function createAndPublishJobAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const u = await requireActive();
    const id = await createAndPublishJob(u, f);
    try {
      const priceVal = Number(f.get("price")) || Number(f.get("budgetMin")) || null;
      const { categories, areas } = await categoriesAndAreas();
      const catIdNum = Number(f.get("categoryId"));
      const areaIdNum = Number(f.get("areaId"));
      const resolvedCatName =
        str(f, "categoryName") || categories.find((c) => c.id === catIdNum)?.name || "Local Service";
      const resolvedAreaName = areas.find((a) => a.id === areaIdNum)?.name || "Lahore";
      await collectJobLead({
        title: str(f, "title"),
        description: str(f, "description"),
        category: resolvedCatName,
        area: resolvedAreaName,
        budgetMin: Number(f.get("budgetMin")) || priceVal,
        budgetMax: Number(f.get("budgetMax")) || priceVal,
        customerPhone: u.phone,
        // PRIVACY GUARANTEE: Never leak customer exact street/house address to third-party lead storage
        addressText: str(f, "landmark") ? `Near ${str(f, "landmark")}` : "Coarse Area Centroid Only",
      });
    } catch {
      // Non-blocking
    }
    revalidatePath("/", "layout");
    return { ok: "Listing posted and published successfully to Lahore marketplace!", jobId: id };
  });
}

export async function submitInquiryAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const jobId = str(f, "jobId").trim();
    const rawMessage = str(f, "message").trim();
    const offerPriceRaw = f.get("offerPrice") ? Number(f.get("offerPrice")) : null;
    const offerPrice = offerPriceRaw && Number.isInteger(offerPriceRaw) && offerPriceRaw > 0 ? offerPriceRaw : null;
    const phoneInput = str(f, "phone").trim();

    if (!jobId) throw new AppError("Listing is required.");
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
      const job = await one<{ customer_id: string; title: string; status: string }>(
        `SELECT customer_id, title, status::text FROM jobs WHERE id=$1 AND hidden_at IS NULL`,
        [jobId],
      );
      if (!job || job.status !== "open") {
        throw new AppError("This listing is no longer open for inquiries.", "not_found");
      }
      await q(
        `INSERT INTO listing_inquiries (listing_id, sender_id, sender_phone, message, offer_amount, inquiry_type, thread_worker_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [jobId, u?.id || null, senderPhone, message, offerPrice, offerPrice ? "offer" : "question", u?.id || null],
      );
      await q(
        `INSERT INTO notifications (user_id, type, title, body, ref_type, ref_id) VALUES ($1, 'inquiry_received', 'New Inquiry on your listing', $2, 'job', $3)`,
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
    revalidatePath("/", "layout");
    return { ok: "Your inquiry has been sent to the poster!" };
  });
}

export type ChatMessageDto = {
  id: string;
  job_id: string;
  sender_id: string;
  sender_role: "customer" | "worker";
  sender_name: string;
  message: string;
  created_at: string;
};

async function canAccessJobChat(
  u: Awaited<ReturnType<typeof requireUser>>,
  jobId: string,
  isPg: boolean,
): Promise<{ allowed: boolean; customerId: string | null }> {
  const isAdmin = u.is_admin && u.account_status === "active";
  if (!isPg) {
    const j = store.jobs.get(jobId);
    if (!j || j.hidden_at) return { allowed: false, customerId: null };
    const isCustomer = j.customer_id === u.id;
    const isBidder = Array.from(store.bids.values()).some((b) => b.job_id === jobId && b.worker_id === u.id);
    const isBookingParty = Array.from(store.bookings.values()).some(
      (bk) => bk.job_id === jobId && (bk.customer_id === u.id || bk.worker_id === u.id),
    );
    const isEligible = j.status === "open" && u.is_worker && store.getEligibleJob(u.id, jobId) !== null;
    return {
      allowed: isCustomer || isAdmin || (j.status === "open" ? isBidder || isEligible : isBookingParty),
      customerId: j.customer_id,
    };
  }

  const job = await one<{ customer_id: string; status: string }>(
    "SELECT customer_id, status::text FROM jobs WHERE id=$1 AND hidden_at IS NULL",
    [jobId],
  );
  if (!job) return { allowed: false, customerId: null };
  const isCustomer = job.customer_id === u.id;
  if (isCustomer || isAdmin) return { allowed: true, customerId: job.customer_id };

  if (job.status === "open") {
    const isBidder = (await one("SELECT 1 FROM bids WHERE job_id=$1 AND worker_id=$2", [jobId, u.id])) !== null;
    if (isBidder) return { allowed: true, customerId: job.customer_id };
    if (u.is_worker) {
      const eligible = await getEligibleJob(u, jobId);
      if (eligible) return { allowed: true, customerId: job.customer_id };
    }
    return { allowed: false, customerId: job.customer_id };
  }

  const isBookingParty =
    (await one("SELECT 1 FROM bookings WHERE job_id=$1 AND (customer_id=$2 OR worker_id=$2)", [jobId, u.id])) !== null;
  return { allowed: isBookingParty, customerId: job.customer_id };
}

export async function getJobMessagesAction(jobId: string, workerId?: string | null): Promise<ChatMessageDto[]> {
  const u = await getUser();
  if (!u) return [];

  const isPg = await isPostgresAvailable();
  const access = await canAccessJobChat(u, jobId, isPg);
  if (!access.allowed || !access.customerId) return [];

  const isCustomer = u.id === access.customerId;
  const isAdmin = u.is_admin && u.account_status === "active";
  // Enforce strict 1:1 thread isolation: workers ONLY ever see their own thread with the customer,
  // never competing bidders' negotiations or guest inquiries.
  const scopedWorkerId = isCustomer || isAdmin ? (workerId?.trim() || null) : u.id;

  if (!isPg) {
    store.markChatThreadRead(jobId, u.id, scopedWorkerId);
    const list = store.getJobMessages(jobId, scopedWorkerId);
    return list.map((m) => ({
      ...m,
      created_at: m.created_at.toISOString(),
    }));
  }

  try {
    if (scopedWorkerId) {
      await q(
        `UPDATE listing_inquiries SET read_at = now()
         WHERE listing_id = $1 AND read_at IS NULL AND (sender_id IS NULL OR sender_id <> $2)
           AND (thread_worker_id = $3 OR (thread_worker_id IS NULL AND sender_id = $3))`,
        [jobId, u.id, scopedWorkerId],
      ).catch(() => undefined);
    }
    const rows = scopedWorkerId
      ? await q<{
          id: string;
          listing_id: string;
          sender_id: string | null;
          message: string;
          created_at: Date;
          display_name: string | null;
        }>(
          `SELECT i.id, i.listing_id, i.sender_id, i.message, i.created_at, u.display_name
           FROM listing_inquiries i
           LEFT JOIN users u ON u.id = i.sender_id
           WHERE i.listing_id=$1
             AND (i.thread_worker_id=$2 OR (i.thread_worker_id IS NULL AND i.sender_id=$2))
           ORDER BY i.created_at ASC`,
          [jobId, scopedWorkerId],
        )
      : await q<{
          id: string;
          listing_id: string;
          sender_id: string | null;
          message: string;
          created_at: Date;
          display_name: string | null;
        }>(
          `SELECT i.id, i.listing_id, i.sender_id, i.message, i.created_at, u.display_name
           FROM listing_inquiries i
           LEFT JOIN users u ON u.id = i.sender_id
           WHERE i.listing_id=$1
           ORDER BY i.created_at ASC`,
          [jobId],
        );

    return rows.map((r) => {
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
  } catch (err) {
    reportError(err, { where: "getJobMessagesAction" });
    return [];
  }
}

export async function sendJobMessageAction(
  jobId: string,
  messageText: string,
  workerId?: string | null,
): Promise<{ ok?: boolean; error?: string; message?: ChatMessageDto }> {
  try {
    const rawClean = (messageText || "").trim();
    if (!rawClean || rawClean.length < 2) return { error: "Message must be at least 2 characters." };
    if (rawClean.length > 1500) return { error: "Message is too long (max 1500 characters)." };

    const u = await requireActive();
    await rateLimit(`chat:${u.id}`, 60, 3600);

    const isPg = await isPostgresAvailable();
    const access = await canAccessJobChat(u, jobId, isPg);
    if (!access.allowed || !access.customerId) {
      return { error: "You don't have access to chat on this job." };
    }

    // Server-side contact masking: enforces platform trust policy
    const clean = maskSensitiveContact(rawClean);
    const isCustomer = u.id === access.customerId;
    const senderRole: "customer" | "worker" = isCustomer ? "customer" : "worker";
    const senderName = u.display_name || (isCustomer ? "Customer" : "Service Provider");
    // Workers always post to their own 1:1 thread; customers post to the targeted bidder's thread
    const threadWorkerId = isCustomer ? (workerId?.trim() || null) : u.id;

    if (isPg) {
      const resolvedThreadWorker =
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
        [jobId, u.id, clean, resolvedThreadWorker],
      );

      // Notify only the specific thread counterpart
      const recipientId = isCustomer ? resolvedThreadWorker : access.customerId;

      if (recipientId && recipientId !== u.id) {
        await q(
          `INSERT INTO notifications (user_id, type, title, body, ref_type, ref_id)
           VALUES ($1, 'chat_message', 'New message on job', $2, 'job', $3)`,
          [recipientId, `${senderName}: "${clean.slice(0, 60)}"`, jobId],
        );
        emitRealtimeEvent({ type: "chat", userId: recipientId, jobId });
      }

      return {
        ok: true,
        message: {
          id: inserted!.id,
          job_id: jobId,
          sender_id: u.id,
          sender_role: senderRole,
          sender_name: senderName,
          message: clean,
          created_at: new Date(inserted!.created_at).toISOString(),
        },
      };
    }

    const saved = store.sendJobMessage(jobId, u.id, clean, senderRole, senderName, threadWorkerId);
    return {
      ok: true,
      message: {
        ...saved,
        created_at: saved.created_at.toISOString(),
      },
    };
  } catch (err: any) {
    if (err instanceof AppError) return { error: err.message };
    const digest = err?.digest;
    if (typeof digest === "string" && digest.startsWith("NEXT_")) throw err;
    reportError(err, { where: "sendJobMessageAction" });
    return { error: "Failed to send message." };
  }
}
export async function cancelJobAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const u = await requireActive();
    await cancelJob(u, str(f, "jobId"));
    redirect("/dashboard");
  });
}

export async function updateOpenJobAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const u = await requireActive();
    const jobId = str(f, "jobId");
    await updateOpenJob(u, jobId, f);
    revalidatePath(`/jobs/${jobId}`);
    revalidatePath("/dashboard");
    revalidatePath("/");
    return { ok: "Request updated." };
  });
}

// ---------- bids ----------
export async function submitBidAction(jobId: string, _: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const u = await requireWorker();
    await submitBid(u, jobId, f);
    try {
      await collectBidActivity({
        jobId,
        workerPhone: u.phone,
        amount: Number(f.get("amount")) || 0,
        timingText: str(f, "timingText"),
        message: str(f, "message"),
      });
    } catch {
      // Non-blocking
    }
    revalidatePath(`/jobs/${jobId}`);
    return { ok: "Your bid was saved. You can edit or withdraw it until the customer chooses." };
  });
}
export async function withdrawBidAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const u = await requireWorker();
    await withdrawBid(u, str(f, "bidId"));
    revalidatePath("/dashboard");
    revalidatePath(`/jobs/${str(f, "jobId")}`);
    return { ok: "Bid withdrawn." };
  });
}
export async function acceptBidAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const u = await requireActive();
    await acceptBid(u, str(f, "bidId"), str(f, "exactAddress") || undefined);
    revalidatePath("/", "layout");
    redirect(`/jobs/${str(f, "jobId")}`);
  });
}

export async function getCustomerBidsAction(jobId: string): Promise<BidCard[]> {
  try {
    const u = await requireUser();
    return await listBidsForCustomer(u, jobId);
  } catch {
    return [];
  }
}

// ---------- booking progress ----------
export async function progressAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const u = await requireActive();
    await progress(u, str(f, "bookingId"), str(f, "action") as Action, str(f, "code"));
    revalidatePath(`/jobs/${str(f, "jobId")}`);
    return { ok: "Updated." };
  });
}
export async function reportProblemAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const u = await requireActive();
    await reportProblem(u, str(f, "bookingId"), str(f, "details"));
    revalidatePath(`/jobs/${str(f, "jobId")}`);
    return { ok: "Reported. The booking is marked disputed and will be reviewed." };
  });
}
export async function reviewAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const u = await requireActive();
    await submitReview(u, str(f, "bookingId"), f);
    revalidatePath(`/jobs/${str(f, "jobId")}`);
    return { ok: "Review submitted. It becomes visible when both sides have reviewed, or after 7 days." };
  });
}
export async function reportAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const u = await requireActive();
    await createReport(u, f);
    return { ok: "Thanks. Your report was sent to our moderators." };
  });
}

// ---------- worker ----------
export async function saveWorkerAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const u = await requireActive();
    await saveWorkerProfile(u, f);
    revalidatePath("/", "layout");
    return { ok: "Profile saved." };
  });
}
export async function workerPhotoAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const u = await requireWorker();
    const file = f.get("photo") as File | null;
    if (!file?.size) throw new AppError("Choose a photo.");
    await addWorkerPhoto(u, file);
    revalidatePath("/worker/profile");
    return { ok: "Photo added." };
  });
}
export async function removeWorkerPhotoAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    await removeWorkerPhoto(await requireWorker(), str(f, "id"));
    revalidatePath("/worker/profile");
  });
}
export async function workerAvatarAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const u = await requireWorker();
    const file = f.get("avatar") as File | null;
    if (!file?.size) throw new AppError("Choose a profile photo.");
    await uploadWorkerAvatar(u, file);
    revalidatePath("/worker/profile");
    revalidatePath(`/providers/${u.id}`);
    return { ok: "Profile photo updated." };
  });
}
export async function removeWorkerAvatarAction(): Promise<FormState> {
  return wrap(async () => {
    const u = await requireWorker();
    await removeWorkerAvatar(u);
    revalidatePath("/worker/profile");
    revalidatePath(`/providers/${u.id}`);
    return { ok: "Profile photo removed." };
  });
}
export async function adminCreditWalletAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const admin = await requireAdmin();
    const userId = str(f, "userId").trim();
    const amountPkr = Number(f.get("amountPkr"));
    const kindRaw = str(f, "kind").trim();
    const kind = (["topup", "promo_credit", "admin_adjustment"].includes(kindRaw) ? kindRaw : "promo_credit") as
      | "topup"
      | "promo_credit"
      | "admin_adjustment";
    const note = str(f, "note").trim() || "Admin credit adjustment";
    if (!userId) throw new AppError("Provider user ID is required.");
    const newBal = await creditProviderWallet(admin.id, userId, amountPkr, kind, note);
    revalidatePath("/admin");
    revalidatePath("/worker/profile");
    return { ok: `Wallet credited! New balance: Rs ${newBal.toLocaleString("en-PK")}.` };
  });
}
export async function getUnreadChatCountsAction(jobId: string): Promise<Record<string, number>> {
  const u = await getUser();
  if (!u) return {};
  const isPg = await isPostgresAvailable();
  if (!isPg) {
    return store.unreadChatCountsForJob(jobId, u.id);
  }
  try {
    const rows = await q<{ thread_key: string; unread_count: number }>(
      `SELECT COALESCE(thread_worker_id::text, sender_id::text, 'general') AS thread_key,
              count(*)::int AS unread_count
       FROM listing_inquiries
       WHERE listing_id = $1 AND read_at IS NULL AND (sender_id IS NULL OR sender_id <> $2)
       GROUP BY 1`,
      [jobId, u.id],
    );
    const out: Record<string, number> = {};
    for (const r of rows) out[r.thread_key] = r.unread_count;
    return out;
  } catch {
    return {};
  }
}
export async function identityAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const u = await requireWorker();
    await submitIdentity(u, f);
    revalidatePath("/worker/profile");
    return { ok: "Submitted for manual review. This is not a NADRA check." };
  });
}
export async function markReadAction(_?: FormState): Promise<FormState> {
  return wrap(async () => {
    const u = await requireUser();
    if (!(await isPostgresAvailable())) {
      store.markNotificationsRead(u.id);
    } else {
      await q("UPDATE notifications SET read_at=now() WHERE user_id=$1 AND read_at IS NULL", [u.id]);
    }
    revalidatePath("/", "layout");
    return { ok: "Marked all as read." };
  });
}

// ---------- admin (each re-checks admin role server-side) ----------
export async function moderateAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    await moderate(await requireAdmin(), f);
    revalidatePath("/admin");
    return { ok: "Action recorded." };
  });
}
export async function reportNoteAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    await addReportNote(await requireAdmin(), str(f, "reportId"), str(f, "note"));
    revalidatePath("/admin");
    return { ok: "Note added." };
  });
}
export async function appealCloseAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    await closeAppeal(await requireAdmin(), str(f, "id"));
    revalidatePath("/admin");
    return { ok: "Appeal closed." };
  });
}
export async function reinstateAndCloseAppealAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const admin = await requireAdmin();
    const appealId = str(f, "id");
    const userId = str(f, "userId");
    const reason = str(f, "reason").trim() || "Reinstated following appeal review.";
    const modForm = new FormData();
    modForm.set("action", "reinstate");
    modForm.set("targetType", "user");
    modForm.set("targetId", userId);
    modForm.set("reason", reason.length >= 5 ? reason : "Reinstated following appeal review.");
    await moderate(admin, modForm);
    await closeAppeal(admin, appealId);
    revalidatePath("/admin");
    return { ok: "User reinstated and appeal closed." };
  });
}
export async function identityDecisionAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    const a = await requireAdmin();
    const reason = str(f, "reason").trim();
    if (reason.length < 5) throw new AppError("A reason is required.");
    const d = str(f, "decision");
    if (!["verified", "rejected", "needs_resubmission"].includes(d)) throw new AppError("Invalid decision.");
    await decideIdentity(a, str(f, "userId"), d as "verified", reason);
    revalidatePath("/admin");
    return { ok: "Decision recorded." };
  });
}
export async function settingsAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    await updateSettings(await requireAdmin(), f);
    revalidatePath("/admin");
    return { ok: "Settings saved." };
  });
}
export async function expandJobAction(_: FormState, f: FormData): Promise<FormState> {
  return wrap(async () => {
    await adminExpandJob(await requireAdmin(), str(f, "jobId"));
    revalidatePath("/admin");
    return { ok: "Matching widened and new workers notified." };
  });
}
