import { test } from "node:test";
import assert from "node:assert/strict";
import { store, getAreas } from "../src/lib/store";
import { roundApproxDistanceKm } from "../src/lib/matching";
import { buildWhatsAppPayload } from "../src/lib/notify";
import { calculateHireFeePkr } from "../src/lib/wallet";
import { detectSmartCategory, detectUrgency } from "../src/lib/smartCategory";
import { saveWorkerProfile } from "../src/lib/account";
import { workerProfileSchema } from "../src/lib/validation";

function makeTestUser(id: string, phone: string, name: string, isWorker = false) {
  const now = new Date();
  store.users.set(id, {
    id,
    phone,
    phone_verified_at: now,
    display_name: name,
    is_customer: true,
    is_worker: isWorker,
    is_admin: false,
    account_status: "active",
    status_reason: null,
    suspended_until: null,
    created_at: now,
    updated_at: now,
    deleted_at: null,
  });
  return store.users.get(id)!;
}

test("Wave 1: roundApproxDistanceKm enforces 2 km privacy floor and whole-km rounding", () => {
  assert.equal(roundApproxDistanceKm(0), 2);
  assert.equal(roundApproxDistanceKm(0.4), 2);
  assert.equal(roundApproxDistanceKm(1.9), 2);
  assert.equal(roundApproxDistanceKm(2.0), 2);
  assert.equal(roundApproxDistanceKm(4.6), 5);
  assert.equal(roundApproxDistanceKm(null), null);
  assert.equal(roundApproxDistanceKm(-1), null);
});

test("Wave 1: 6 km Haversine publishJob matching notifies nearby adjacent-area providers", () => {
  const areas = getAreas();
  const gulberg = areas.find((a) => a.name === "Gulberg")!; // (31.512, 74.344)
  const gardenTown = areas.find((a) => a.name === "Garden Town")!; // ~2.0 km from Gulberg
  const bahriaTown = areas.find((a) => a.name === "Bahria Town")!; // ~22 km from Gulberg

  const custId = "u-v2-cust-radius";
  const nearWorkerId = "u-v2-near-worker";
  const farWorkerId = "u-v2-far-worker";
  makeTestUser(custId, "+923010000101", "Radius Customer");
  makeTestUser(nearWorkerId, "+923010000102", "Garden Town Mehndi", true);
  makeTestUser(farWorkerId, "+923010000103", "Bahria Mehndi", true);

  store.saveWorkerProfile(nearWorkerId, {
    displayName: "Garden Town Mehndi",
    bio: "Mehndi specialist",
    experienceYears: 4,
    categoryIds: [9], // Home Salon & Mehndi
    areaIds: [gardenTown.id],
    acceptingBids: true,
  });
  store.workerProfiles.get(nearWorkerId)!.identity_status = "verified";

  store.saveWorkerProfile(farWorkerId, {
    displayName: "Bahria Mehndi",
    bio: "Bahria specialist",
    experienceYears: 3,
    categoryIds: [9],
    areaIds: [bahriaTown.id],
    acceptingBids: true,
  });
  store.workerProfiles.get(farWorkerId)!.identity_status = "verified";

  const jobId = store.createDraft(custId, {
    categoryId: 9,
    areaId: gulberg.id,
    title: "Bridal mehndi artist needed in Gulberg",
    description: "Need experienced female mehndi artist in Gulberg this Friday evening.",
    asap: true,
    addressText: "Near Liberty Market, Gulberg",
    listingType: "service_request",
    pricingModel: "quote_requested",
  });
  assert.equal(store.jobs.get(jobId)!.match_radius_km, 6);

  store.publishJob(custId, jobId);

  const nearNotifs = store.listNotifications(nearWorkerId).filter((n) => n.ref_id === jobId);
  const farNotifs = store.listNotifications(farWorkerId).filter((n) => n.ref_id === jobId);
  assert.equal(nearNotifs.length, 1, "Provider ~2 km away in Garden Town must be alerted within 6 km radius");
  assert.equal(farNotifs.length, 0, "Provider ~22 km away in Bahria Town must NOT be alerted at initial 6 km stage");

  const eligible = store.getEligibleJob(nearWorkerId, jobId);
  assert.ok(eligible, "Nearby provider should see job in eligible browse");
  assert.equal(eligible.approx_distance_km, 2, "Privacy floor rounds <=2 km to 2");
});

test("Wave 1: service_offer is excluded from provider matching, browseJobsForWorker, and bidding", () => {
  const custId = "u-v2-offer-poster";
  const workerId = "u-v2-offer-worker";
  makeTestUser(custId, "+923010000201", "Darzi Shop");
  makeTestUser(workerId, "+923010000202", "Other Darzi", true);

  store.saveWorkerProfile(workerId, {
    displayName: "Other Darzi",
    bio: "",
    experienceYears: 5,
    categoryIds: [11],
    areaIds: [1],
    acceptingBids: true,
  });
  store.workerProfiles.get(workerId)!.identity_status = "verified";

  const offerId = store.createDraft(custId, {
    categoryId: 11,
    areaId: 1,
    title: "Ladies darzi home pickup stitching service in Gulberg",
    description: "Offering neat lawn and formal suit stitching with home measurement pickup in Gulberg.",
    asap: true,
    addressText: "Gulberg III",
    listingType: "service_offer",
    pricingModel: "fixed",
    price: 1800,
  });
  store.publishJob(custId, offerId);

  const notifs = store.listNotifications(workerId).filter((n) => n.ref_id === offerId);
  assert.equal(notifs.length, 0, "service_offer must never alert other providers as a bidding request");
  assert.equal(store.getEligibleJob(workerId, offerId), null, "service_offer must not appear in worker bidding feed");
  assert.throws(
    () =>
      store.submitBid(workerId, offerId, {
        amount: 1500,
        timingText: "Today",
        message: "Trying to bid on offer",
        inclusions: "",
        exclusions: "",
      }),
    /service offer/i,
  );
});

test("Wave 1: Anonymous market_lowest_bid reveals ONLY to eligible bidders at >=2 quotes while public feed stays sealed", () => {
  const custId = "u-v2-mkt-cust";
  const w1 = "u-v2-mkt-w1";
  const w2 = "u-v2-mkt-w2";
  const w3 = "u-v2-mkt-w3";
  makeTestUser(custId, "+923010000301", "Market Customer");
  for (const [id, ph, nm] of [
    [w1, "+923010000302", "Tutor A"],
    [w2, "+923010000303", "Tutor B"],
    [w3, "+923010000304", "Tutor C"],
  ] as const) {
    makeTestUser(id, ph, nm, true);
    store.saveWorkerProfile(id, {
      displayName: nm,
      bio: "O-Level tutor",
      experienceYears: 3,
      categoryIds: [7],
      areaIds: [5],
      acceptingBids: true,
    });
    store.workerProfiles.get(id)!.identity_status = "verified";
  }

  const jobId = store.createDraft(custId, {
    categoryId: 7,
    areaId: 5,
    title: "O-Level Maths home tutor needed in Model Town",
    description: "Looking for an experienced Maths tutor 5 days a week in Model Town.",
    asap: true,
    addressText: "Model Town Block C",
    listingType: "service_request",
    pricingModel: "quote_requested",
  });
  store.publishJob(custId, jobId);

  // 0 bids -> null
  assert.equal(store.getEligibleJob(w3, jobId)?.market_lowest_bid, null);

  // 1 bid -> still null (prevents revealing a single bidder's quote)
  store.submitBid(w1, jobId, { amount: 15000, timingText: "Tomorrow 5 PM", message: "5 years O-Level experience", inclusions: "", exclusions: "" });
  assert.equal(store.getEligibleJob(w3, jobId)?.market_lowest_bid, null);

  // 2 bids -> lowest active bid visible to eligible bidder, STILL null on public feed!
  store.submitBid(w2, jobId, { amount: 12500, timingText: "Today evening", message: "LUMS graduate tutor", inclusions: "", exclusions: "" });
  assert.equal(store.getEligibleJob(w3, jobId)?.market_lowest_bid, 12500);
  const pub = store.getPublicJobs().find((j) => j.id === jobId);
  assert.equal(pub?.min_bid, null, "Public guest feed must never leak bid amounts");
  assert.equal(pub?.max_bid, null, "Public guest feed must never leak bid amounts");
});

test("Wave 1: WhatsApp payload builder uses approved Meta template when configured and falls back to text", () => {
  const prevTpl = process.env.WHATSAPP_ALERT_TEMPLATE_NAME;
  const prevLang = process.env.WHATSAPP_ALERT_TEMPLATE_LANG;
  try {
    process.env.WHATSAPP_ALERT_TEMPLATE_NAME = "madadgaar_job_alert";
    process.env.WHATSAPP_ALERT_TEMPLATE_LANG = "en";
    const tplPayload = buildWhatsAppPayload("923001234567", "New Mehndi request", "Details", {
      templateParams: ["Home Salon & Mehndi", "DHA Phase 6"],
    }) as any;
    assert.equal(tplPayload.type, "template");
    assert.equal(tplPayload.template.name, "madadgaar_job_alert");
    assert.equal(tplPayload.template.components[0].parameters.length, 2);

    delete process.env.WHATSAPP_ALERT_TEMPLATE_NAME;
    const textPayload = buildWhatsAppPayload("923001234567", "Title", "Body") as any;
    assert.equal(textPayload.type, "text");
    assert.ok(textPayload.text.body.includes("Title"));
  } finally {
    if (prevTpl !== undefined) process.env.WHATSAPP_ALERT_TEMPLATE_NAME = prevTpl;
    else delete process.env.WHATSAPP_ALERT_TEMPLATE_NAME;
    if (prevLang !== undefined) process.env.WHATSAPP_ALERT_TEMPLATE_LANG = prevLang;
    else delete process.env.WHATSAPP_ALERT_TEMPLATE_LANG;
  }
});

test("Wave 2: smartCategory detects category, female provider preference, and urgency in EN/Roman Urdu/Urdu", () => {
  const r1 = detectSmartCategory("Need female mehndi artist urgently in DHA");
  assert.equal(r1?.categorySlug, "beauty-salon");
  assert.equal(r1?.femaleProviderSuggested, true);
  assert.equal(r1?.suggestedUrgency, "asap");

  const r2 = detectSmartCategory("Kal ladies darzi chahiye 3 lawn suits silai");
  assert.equal(r2?.categorySlug, "tailoring");
  assert.equal(r2?.femaleProviderSuggested, true);
  assert.equal(r2?.suggestedUrgency, "tomorrow");

  assert.equal(detectUrgency("Aaj shaam ko shifting karwani hai"), "today");
  assert.equal(detectUrgency("فوری طور پر مدد چاہیے"), "asap");
});

test("Wave 3: Optional bio, timed pause snooze, female-safe avatar privacy & public provider profile", async () => {
  // Optional bio parses cleanly with 0 chars
  const parsed = workerProfileSchema.parse({
    displayName: "Sana Mehndi",
    bio: "",
    experienceYears: 2,
    categoryIds: [9],
    areaIds: [1, 2],
  });
  assert.equal(parsed.acceptingBids, true);
  assert.equal(parsed.bio, "");

  const wId = "u-v2-sana";
  makeTestUser(wId, "+923010000401", "Sana Mehndi", true);

  const fd = new FormData();
  fd.set("displayName", "Sana Mehndi");
  fd.set("bio", "Bridal & Arabic mehndi artist");
  fd.set("experienceYears", "4");
  fd.append("categoryIds", "9");
  fd.append("areaIds", "1");
  fd.set("pauseMode", "24h");
  fd.set("hideAvatarPublicly", "on");
  await saveWorkerProfile({ id: wId }, fd);

  const wp = store.workerProfiles.get(wId)!;
  wp.identity_status = "verified";
  wp.avatar_storage_key = "worker-avatars/demo.jpg";

  // Snoozed provider receives 0 jobs while paused
  assert.equal(store.browseJobsForWorker(wId).length, 0);

  // Public provider profile strictly honors hide_avatar_publicly and never leaks phone
  const pub = store.getPublicProviderProfile(wId)!;
  assert.equal(pub.display_name, "Sana Mehndi");
  assert.equal(pub.hide_avatar_publicly, true);
  assert.equal(pub.has_public_avatar, false);
  assert.equal((pub as any).phone, undefined);

  // When hide_avatar_publicly is off, has_public_avatar turns true
  wp.hide_avatar_publicly = false;
  assert.equal(store.getPublicProviderProfile(wId)!.has_public_avatar, true);
});

test("Wave 4: Provider Credit Wallet — 0% Phase 1 free launch, 5% Phase 2 hire fee, insufficient credit block, auto-refund on cancel", () => {
  assert.equal(calculateHireFeePkr(4000, 0), 0);
  assert.equal(calculateHireFeePkr(4000, 500), 200);

  const custId = "u-v2-wallet-cust";
  const workerId = "u-v2-wallet-worker";
  makeTestUser(custId, "+923010000501", "Wallet Customer");
  makeTestUser(workerId, "+923010000502", "Wallet Provider", true);
  store.saveWorkerProfile(workerId, {
    displayName: "Wallet Provider",
    bio: "Shifting service",
    experienceYears: 5,
    categoryIds: [12],
    areaIds: [1],
    acceptingBids: true,
  });
  store.workerProfiles.get(workerId)!.identity_status = "verified";

  const prevBps = store.appSettings.get("commission_rate_bps");
  try {
    // 1. Phase 1 (0 bps): Rs 0 wallet hires cleanly
    store.appSettings.set("commission_rate_bps", "0");
    const jFree = store.createDraft(custId, {
      categoryId: 12,
      areaId: 1,
      title: "Suzuki loader shifting in Gulberg",
      description: "Need loader + 2 helpers for furniture shifting in Gulberg.",
      asap: true,
      addressText: "Gulberg Block H",
    });
    store.publishJob(custId, jFree);
    store.submitBid(workerId, jFree, { amount: 5000, timingText: "Tomorrow 10 AM", message: "Available with 2 helpers", inclusions: "", exclusions: "" });
    const bFree = Array.from(store.bids.values()).find((b) => b.job_id === jFree)!;
    const { bookingId: bkFree } = store.acceptBid(custId, bFree.id);
    assert.ok(bkFree);
    assert.equal(store.getProviderWallet(workerId).balance_pkr, 0);

    // 2. Phase 2 (500 bps = 5%): Rs 0 wallet blocked when Rs 200 fee required
    store.appSettings.set("commission_rate_bps", "500");
    const jPaid = store.createDraft(custId, {
      categoryId: 12,
      areaId: 1,
      title: "Apartment shifting Gulberg to DHA",
      description: "Need Shezore truck and helpers for 2-bed shifting.",
      asap: true,
      addressText: "Gulberg Block K",
    });
    store.publishJob(custId, jPaid);
    store.submitBid(workerId, jPaid, { amount: 4000, timingText: "Sunday morning", message: "Ready with Shezore", inclusions: "", exclusions: "" });
    const bPaid = Array.from(store.bids.values()).find((b) => b.job_id === jPaid)!;
    assert.throws(() => store.acceptBid(custId, bPaid.id), /enough platform credits/i);

    // Credit Rs 500 -> accept deducts Rs 200 (5% of 4000) -> balance Rs 300
    store.creditProviderWallet("u-demo-admin", workerId, 500, "promo_credit", "Launch bonus");
    const { bookingId: bkPaid } = store.acceptBid(custId, bPaid.id);
    assert.equal(store.getProviderWallet(workerId).balance_pkr, 300);

    // Cancel before work starts -> Rs 200 auto-refunded -> balance back to Rs 500!
    store.progressBooking(custId, bkPaid, "cancel");
    assert.equal(store.getProviderWallet(workerId).balance_pkr, 500);
    const txs = store.getProviderWallet(workerId).transactions;
    assert.ok(txs.some((t) => t.kind === "hire_fee" && t.amount_pkr === -200));
    assert.ok(txs.some((t) => t.kind === "hire_refund" && t.amount_pkr === 200));
  } finally {
    store.appSettings.set("commission_rate_bps", prevBps ?? "0");
  }
});

test("Wave 4: Chat unread counter & markChatThreadRead clear per-worker unread badges", () => {
  const custId = "u-v2-chat-cust";
  const w1 = "u-v2-chat-w1";
  makeTestUser(custId, "+923010000601", "Chat Customer");
  makeTestUser(w1, "+923010000602", "Chat Provider", true);

  const jobId = store.createDraft(custId, {
    categoryId: 10,
    areaId: 1,
    title: "Deep sofa & carpet cleaning in Gulberg",
    description: "Need 7-seater sofa shampooing and carpet cleaning in Gulberg.",
    asap: true,
    addressText: "Gulberg Block D",
  });
  store.publishJob(custId, jobId);

  store.sendJobMessage(jobId, w1, "Assalam-o-Alaikum, what fabric is the sofa?", "worker", "Chat Provider", w1);
  store.sendJobMessage(jobId, w1, "I can bring steam machine today at 3 PM.", "worker", "Chat Provider", w1);

  assert.equal(store.unreadChatCountsForJob(jobId, custId)[w1], 2);
  store.markChatThreadRead(jobId, custId, w1);
  assert.equal(store.unreadChatCountsForJob(jobId, custId)[w1] ?? 0, 0);
});
