import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { store, getCategories } from "../src/lib/store";
import { detectSmartCategory } from "../src/lib/smartCategory";
import { searchPublicJobs, updateOpenJob } from "../src/lib/jobs";
import { FallbackOtpProvider, OtpProvider, OtpChannel } from "../src/lib/otp/provider";
import { emitRealtimeEvent, onRealtimeEvent } from "../src/lib/events";
import { updateNotificationPrefs, getNotificationPrefs } from "../src/lib/account";
import type { SessionUser } from "../src/lib/auth";

const demoCustomer: SessionUser = {
  id: "u-demo-customer",
  phone: "+923001112233",
  display_name: "[DEMO] Tariq Customer",
  is_customer: true,
  is_worker: false,
  is_admin: false,
  account_status: "active",
  status_reason: null,
  suspended_until: null,
};

const demoWorker: SessionUser = {
  id: "u-demo-worker-plumb",
  phone: "+923007778899",
  display_name: "[DEMO] Akram Plumber",
  is_customer: true,
  is_worker: true,
  is_admin: false,
  account_status: "active",
  status_reason: null,
  suspended_until: null,
};

test("All 16 Pakistan-centric service categories include Lahore typical rate ranges and balanced sort order", () => {
  const cats = getCategories();
  assert.equal(cats.length, 16);
  // Everyday lifestyle/general categories appear upfront rather than only plumbing/electrical
  assert.equal(cats[0].slug, "beauty-salon");
  assert.equal(cats[1].slug, "home-care");
  assert.equal(cats[2].slug, "tailoring");
  for (const c of cats) {
    assert.ok(typeof c.typical_min_pkr === "number" && c.typical_min_pkr >= 500, `missing min benchmark for ${c.slug}`);
    assert.ok(typeof c.typical_max_pkr === "number" && c.typical_max_pkr > c.typical_min_pkr, `invalid max benchmark for ${c.slug}`);
  }
});

test("Smart category detection recognizes Pakistan-centric everyday services (darzi, shifting, tuition, events, auto, IT)", () => {
  assert.equal(detectSmartCategory("Need ladies darzi for Eid suit stitching in Johar Town")?.categorySlug, "tailoring");
  assert.equal(detectSmartCategory("Suzuki loader and 2 helpers for house shifting DHA to Gulberg")?.categorySlug, "moving-delivery");
  assert.equal(detectSmartCategory("Looking for O-Level Maths home tutor and Quran qari")?.categorySlug, "education");
  assert.equal(detectSmartCategory("Dholki stage decor and biryani daig catering for 80 guests")?.categorySlug, "events-catering");
  assert.equal(detectSmartCategory("Doorstep car wash and bike tuning in Model Town")?.categorySlug, "auto-mechanics");
  assert.equal(detectSmartCategory("Laptop windows install and CCTV wifi setup")?.categorySlug, "digital-tech");
});

test("searchPublicJobs filters by category, area, search query, and paginates safely", async () => {
  const all = await searchPublicJobs({ limit: 10, offset: 0 });
  assert.ok(all.total >= 3);
  assert.ok(all.items.length <= 10);

  const plumbingOnly = await searchPublicJobs({ category: "plumbing" });
  assert.ok(plumbingOnly.items.length >= 1);
  assert.ok(plumbingOnly.items.every((j) => j.category.toLowerCase() === "plumbing"));

  const dhaOnly = await searchPublicJobs({ area: "DHA Phase 5" });
  assert.ok(dhaOnly.items.length >= 1);
  assert.ok(dhaOnly.items.every((j) => j.area === "DHA Phase 5"));

  const paged = await searchPublicJobs({ limit: 1, offset: 0 });
  assert.equal(paged.items.length, 1);
  assert.equal(paged.hasMore, paged.total > 1);
});

test("updateOpenJob allows owner edits on open jobs, blocks phone numbers, and blocks non-owners", async () => {
  const jobId = store.createDraft(demoCustomer.id, {
    categoryId: 1,
    areaId: 1,
    title: "Kitchen sink pipe dripping slowly",
    description: "Water leaks steadily under the kitchen sink cabinet whenever the tap runs.",
    asap: true,
    addressText: "Near Main Market Gulberg",
  });
  store.publishJob(demoCustomer.id, jobId);

  // Non-owner blocked
  const badOwnerForm = new FormData();
  badOwnerForm.set("title", "Hijacked job title attempt");
  badOwnerForm.set("description", "Trying to modify another user's open service request in Lahore.");
  await assert.rejects(() => updateOpenJob(demoWorker, jobId, badOwnerForm), /not found/i);

  // Phone number in edit blocked
  const phoneForm = new FormData();
  phoneForm.set("title", "Call me at 0300-1234567 for leak");
  phoneForm.set("description", "Water leaks steadily under the kitchen sink cabinet whenever the tap runs.");
  await assert.rejects(() => updateOpenJob(demoCustomer, jobId, phoneForm), /phone/i);

  // Valid owner edit succeeds
  const validForm = new FormData();
  validForm.set("title", "Updated kitchen sink PPRC pipe leak");
  validForm.set("description", "Need urgent diagnostic and joint replacement under kitchen sink cabinet.");
  validForm.set("budgetMin", "1500");
  validForm.set("budgetMax", "3000");
  await updateOpenJob(demoCustomer, jobId, validForm);

  const updated = store.jobs.get(jobId);
  assert.equal(updated?.title, "Updated kitchen sink PPRC pipe leak");
  assert.equal(updated?.budget_min, 1500);
  assert.equal(updated?.budget_max, 3000);
});

test("FallbackOtpProvider automatically fails over from primary WhatsApp failure to backup Twilio SMS", async () => {
  const calls: string[] = [];
  const failingWhatsApp: OtpProvider = {
    name: "whatsapp_cloud",
    async send() {
      calls.push("whatsapp_cloud");
      throw new Error("Meta Graph API 503");
    },
  };
  const healthyTwilio: OtpProvider = {
    name: "twilio",
    async send(_phone: string, _code: string, channel: OtpChannel = "sms") {
      calls.push(`twilio:${channel}`);
      return { channel };
    },
  };

  const chain = new FallbackOtpProvider([failingWhatsApp, healthyTwilio]);
  const res = await chain.send("+923001112233", "123456", "whatsapp");
  assert.deepEqual(calls, ["whatsapp_cloud", "twilio:sms"]);
  assert.equal(res.channel, "sms");
});

test("Realtime event bus delivers events to subscribers and cleans up on unsubscribe", () => {
  const received: string[] = [];
  const unsub = onRealtimeEvent((ev) => {
    received.push(`${ev.type}:${ev.userId ?? ""}:${ev.jobId ?? ""}`);
  });
  emitRealtimeEvent({ type: "bid", userId: "u-1", jobId: "j-1" });
  unsub();
  emitRealtimeEvent({ type: "chat", userId: "u-1", jobId: "j-1" });

  assert.deepEqual(received, ["bid:u-1:j-1"]);
});

test("Notification preferences persist both in_app and opt-in whatsapp flags in fallback store", async () => {
  await updateNotificationPrefs(demoCustomer, true, true);
  const prefs = await getNotificationPrefs(demoCustomer);
  assert.deepEqual(prefs, { in_app: true, whatsapp: true });

  await updateNotificationPrefs(demoCustomer, false, false);
  const prefs2 = await getNotificationPrefs(demoCustomer);
  assert.deepEqual(prefs2, { in_app: false, whatsapp: false });
});

test("Design system & RTL Bidi static safeguards: no render-blocking @import, LTR phone/number in RTL, daylight-first tokens", () => {
  const css = fs.readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf8");
  assert.ok(!css.includes("@import url("), "globals.css must not contain render-blocking Google Fonts @import");
  assert.ok(css.includes("color-scheme: light;"), "globals.css root must default to daylight-first light color-scheme");
  assert.ok(css.includes('[data-theme="dark"]'), "globals.css must support opt-in dark mode");
  assert.ok(
    /\[dir="rtl"\]\s+input\[type="tel"\]/.test(css) && css.includes("unicode-bidi: isolate"),
    "RTL phone/number inputs must enforce LTR bidi isolation",
  );
  assert.ok(!/input\[type="tel"\][\s\S]{0,60}direction:\s*rtl/.test(css), "input[type='tel'] must never force direction: rtl");

  const adminPage = fs.readFileSync(path.join(process.cwd(), "src/app/admin/page.tsx"), "utf8");
  assert.ok(!adminPage.includes('background: "#fff"'), "admin page must not hardcode #fff backgrounds");
  assert.ok(!adminPage.includes('background: "#fff9f8"'), "admin page must not hardcode #fff9f8 backgrounds");
  assert.ok(!adminPage.includes('background: "#f2f4f3"'), "admin page must not hardcode #f2f4f3 backgrounds");

  const migration0004 = fs.readFileSync(path.join(process.cwd(), "migrations/0004_scale_and_ux.sql"), "utf8");
  assert.ok(migration0004.includes("worker_categories_category_idx"));
  assert.ok(migration0004.includes("notifications_user_unread_idx"));
  assert.ok(migration0004.includes("typical_min_pkr"));
});
