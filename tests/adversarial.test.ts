import test from "node:test";
import assert from "node:assert/strict";
import { normalizePkPhone, maskSensitiveContact } from "../src/lib/phone";
import { parseKarachiLocal } from "../src/lib/format";
import { looksLikePhone, LAHORE_BBOX, jobSchema, bidSchema, reportSchema } from "../src/lib/validation";
import { canTransition } from "../src/lib/state";
import { sniffImage, putPrivate, getPrivate, deletePrivate } from "../src/lib/storage";
import { redact } from "../src/lib/logger";
import { detectSmartCategory } from "../src/lib/smartCategory";
import { store, haversineDistanceKm, completionCodeForJob, getAreas } from "../src/lib/store";
import { completionCode } from "../src/lib/bids";

// =========================================================================
// 1. INPUT & VALIDATION EDGE CASES
// =========================================================================

test("ADV-01: normalizePkPhone rejects malformed, landline, empty, Urdu-digit, and boundary inputs", () => {
  assert.equal(normalizePkPhone(""), null);
  assert.equal(normalizePkPhone("   "), null);
  assert.equal(normalizePkPhone("04235761234"), null);
  assert.equal(normalizePkPhone("0300123456"), null);
  assert.equal(normalizePkPhone("030012345678"), null);
  assert.equal(normalizePkPhone("02001234567"), null);
  assert.equal(normalizePkPhone("+923001234567; DROP TABLE users;--"), null);
  assert.equal(normalizePkPhone("0300\x001234567"), null);
  assert.equal(normalizePkPhone("9203001234567"), null);
  assert.equal(normalizePkPhone("009203001234567"), null);

  assert.equal(normalizePkPhone("03001234567"), "+923001234567");
  assert.equal(normalizePkPhone("0092 300-1234567"), "+923001234567");
  assert.equal(normalizePkPhone("3001234567"), "+923001234567");
  assert.equal(normalizePkPhone("+92 (300) 123.4567"), "+923001234567");
});

test("ADV-02: maskSensitiveContact blocks all common Pakistani phone evasion formats & Urdu numerals", () => {
  const bypassCases = [
    { label: "dash-grouped 0300-123-4567", input: "Call me on 0300-123-4567 please" },
    { label: "space-grouped 0300 123 4567", input: "Call me on 0300 123 4567 please" },
    { label: "dot-grouped 0300.123.4567", input: "Call me on 0300.123.4567 please" },
    { label: "parenthesized (0300) 1234567", input: "Call me on (0300) 1234567 please" },
    { label: "international dash +92-300-123-4567", input: "WhatsApp +92-300-123-4567" },
    { label: "slash-separated 0300/1234567", input: "Call 0300/1234567" },
    { label: "Urdu numerals ۰۳۰۰۱۲۳۴۵۶۷", input: "رابطہ ۰۳۰۰۱۲۳۴۵۶۷" },
  ];

  for (const c of bypassCases) {
    const out = maskSensitiveContact(c.input);
    assert.ok(out.includes("Masked"), `Failed to mask ${c.label}: "${out}"`);
  }

  // Benign PKR text stays untouched
  const benign = "Budget is 2500 PKR for 2 pipes in Gulberg 3.";
  assert.equal(maskSensitiveContact(benign), benign);
});

test("ADV-03: looksLikePhone catches evasion formats without false positives on benign repair text", () => {
  const phones = ["0300  123  4567", "0300/123/4567", "۰۳۰۰۱۲۳۴۵۶۷", "0300-123-4567", "+92 (300) 1234567"];
  for (const p of phones) {
    assert.equal(looksLikePhone(p), true, `Expected phone detected for: ${p}`);
  }

  const benignTexts = [
    "Need AC repair for 2024 1500 model",
    "Budget around 2025 3500 rupees for plumbing",
    "House built in 2018, 2500 sqft roof leakage",
  ];
  for (const t of benignTexts) {
    assert.equal(looksLikePhone(t), false, `False positive phone detection on: ${t}`);
  }
});

test("ADV-04: parseKarachiLocal rejects impossible calendar dates without silent Date rollover", () => {
  assert.equal(parseKarachiLocal(""), null);
  assert.equal(parseKarachiLocal("2026-06-15"), null);
  assert.equal(parseKarachiLocal("2026-13-01T10:00"), null);
  assert.equal(parseKarachiLocal("2026-06-15T25:00"), null);
  assert.equal(parseKarachiLocal("2026-02-31T10:00"), null);
  assert.equal(parseKarachiLocal("2026-02-29T10:00"), null);

  const leap = parseKarachiLocal("2024-02-29T10:00");
  assert.equal(leap?.toISOString(), "2024-02-29T05:00:00.000Z");
});

test("ADV-05: jobSchema & bidSchema enforce boundaries, control-char stripping, and Lahore geo bbox", () => {
  const validJob = {
    categoryId: 1,
    areaId: 1,
    title: "Fix kitchen sink pipe",
    description: "Water pipe under the kitchen basin is leaking steadily and needs repair.",
    asap: true,
    addressText: "House 10, Gulberg",
  };

  assert.equal(jobSchema.safeParse({ ...validJob, title: "\x00\x01\x02abc" }).success, false);
  assert.equal(jobSchema.safeParse({ ...validJob, description: "a".repeat(19) }).success, false);
  assert.equal(jobSchema.safeParse({ ...validJob, description: "a".repeat(20) }).success, true);
  assert.equal(jobSchema.safeParse({ ...validJob, description: "a".repeat(2000) }).success, true);
  assert.equal(jobSchema.safeParse({ ...validJob, description: "a".repeat(2001) }).success, false);
  assert.equal(jobSchema.safeParse({ ...validJob, budgetMin: 0 }).success, false);
  assert.equal(jobSchema.safeParse({ ...validJob, budgetMin: -100 }).success, false);
  assert.equal(jobSchema.safeParse({ ...validJob, budgetMin: 1500.5 }).success, false);
  assert.equal(jobSchema.safeParse({ ...validJob, budgetMin: 3000, budgetMax: 2000 }).success, false);
  assert.equal(jobSchema.safeParse({ ...validJob, lat: "31.5", lng: "" }).success, false);
  assert.equal(jobSchema.safeParse({ ...validJob, lat: "31.1999", lng: "74.3" }).success, false);
  assert.equal(jobSchema.safeParse({ ...validJob, lat: "31.2", lng: "74.1" }).success, true);

  assert.equal(bidSchema.safeParse({ amount: 99, timingText: "Today", message: "Can come now" }).success, false);
  assert.equal(bidSchema.safeParse({ amount: 100, timingText: "Today", message: "Can come now" }).success, true);
  assert.equal(bidSchema.safeParse({ amount: 150.5, timingText: "Today", message: "Can come now" }).success, false);
});

test("ADV-06: reportSchema accepts both Postgres UUIDs and fallback DomainStore IDs", () => {
  assert.equal(
    reportSchema.safeParse({
      targetType: "user",
      targetId: "u-demo-worker-plumb",
      category: "no_show",
      details: "Did not arrive on time.",
    }).success,
    true
  );
  assert.equal(
    reportSchema.safeParse({
      targetType: "job",
      targetId: "550e8400-e29b-41d4-a716-446655440000",
      category: "spam",
      details: "Duplicate post.",
    }).success,
    true
  );
  assert.equal(
    reportSchema.safeParse({
      targetType: "user",
      targetId: "",
      category: "spam",
    }).success,
    false
  );
});

// =========================================================================
// 2. ALGORITHMIC & MATHEMATICAL VERIFICATION
// =========================================================================

test("ALG-01: Independent spherical Law of Cosines matches haversineDistanceKm across all 400 area pairs", () => {
  const refDistKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    if (lat1 === lat2 && lon1 === lon2) return 0;
    const toRad = (d: number) => (d * Math.PI) / 180;
    const p1 = toRad(lat1), p2 = toRad(lat2), dl = toRad(lon2 - lon1);
    const cosVal = Math.min(1, Math.max(-1, Math.sin(p1) * Math.sin(p2) + Math.cos(p1) * Math.cos(p2) * Math.cos(dl)));
    return 6371 * Math.acos(cosVal);
  };

  assert.equal(haversineDistanceKm(31.512, 74.344, 31.512, 74.344), 0);
  assert.ok(Math.abs(haversineDistanceKm(0, 0, 0, 180) - Math.PI * 6371) < 1e-6);

  const areas = getAreas();
  assert.equal(areas.length, 20);
  for (const a of areas) {
    assert.ok(
      a.lat >= LAHORE_BBOX.minLat && a.lat <= LAHORE_BBOX.maxLat &&
      a.lng >= LAHORE_BBOX.minLng && a.lng <= LAHORE_BBOX.maxLng
    );
    for (const b of areas) {
      const d1 = haversineDistanceKm(a.lat, a.lng, b.lat, b.lng);
      const d2 = haversineDistanceKm(b.lat, b.lng, a.lat, a.lng);
      const ref = refDistKm(a.lat, a.lng, b.lat, b.lng);
      assert.ok(Math.abs(d1 - d2) < 1e-12);
      assert.ok(Math.abs(d1 - ref) < 1e-4);
    }
  }
});

test("ALG-02: Exhaustive 324-case state machine matrix matches specification", () => {
  const statuses = ["draft", "open", "awarded", "in_progress", "completion_requested", "completed", "disputed", "cancelled", "expired"] as const;
  const actors = ["customer", "worker", "admin", "system"] as const;
  const allowed = new Set([
    "draft->open:customer", "draft->cancelled:customer",
    "open->awarded:customer", "open->cancelled:customer", "open->cancelled:admin",
    "open->expired:system", "open->expired:admin",
    "awarded->in_progress:worker", "awarded->cancelled:customer", "awarded->cancelled:worker", "awarded->cancelled:admin",
    "awarded->disputed:customer", "awarded->disputed:worker",
    "in_progress->completion_requested:worker", "in_progress->disputed:customer", "in_progress->disputed:worker", "in_progress->cancelled:admin",
    "completion_requested->completed:customer", "completion_requested->disputed:customer", "completion_requested->in_progress:customer",
    "disputed->completed:admin", "disputed->cancelled:admin",
  ]);
  for (const from of statuses) {
    for (const to of statuses) {
      for (const actor of actors) {
        assert.equal(canTransition(from, to, actor), allowed.has(`${from}->${to}:${actor}`));
      }
    }
  }
});

test("ALG-03: completionCode parity and 2000-sample decile uniformity", () => {
  const buckets = new Array(10).fill(0);
  for (let i = 0; i < 2000; i++) {
    const id = `job-adv-${i}`;
    const c1 = completionCode(id);
    const c2 = completionCodeForJob(id);
    assert.equal(c1, c2);
    assert.match(c1, /^\d{4}$/);
    buckets[Math.floor(Number(c1) / 1000)]++;
  }
  for (let d = 0; d < 10; d++) {
    assert.ok(buckets[d] >= 130 && buckets[d] <= 270);
  }
});

test("ALG-04: reputationFor decimal rounding matches Postgres round(::numeric, 1) on 71/20 = 3.55", () => {
  const workerId = "u-adv-rep-worker";
  const now = new Date();
  store.users.set(workerId, {
    id: workerId, phone: "+923009991111", phone_verified_at: now, display_name: "Rep Worker",
    is_customer: true, is_worker: true, is_admin: false, account_status: "active",
    status_reason: null, suspended_until: null, created_at: now, updated_at: now, deleted_at: null,
  });
  const oldDate = new Date(Date.now() - 10 * 86400 * 1000);
  [...Array(11).fill(4), ...Array(9).fill(3)].forEach((stars, idx) => {
    store.reviews.set(`rev-adv-fp-${idx}`, {
      id: `rev-adv-fp-${idx}`, booking_id: `bk-adv-fp-${idx}`,
      reviewer_id: "u-demo-customer", reviewee_id: workerId,
      stars, comment: "ok", status: "visible", hidden_reason: null, created_at: oldDate,
    });
  });
  const rep = store.reputationFor([workerId]).get(workerId)!;
  assert.equal(rep.rating_count, 20);
  assert.equal(rep.rating_avg, 3.6);
});

test("ALG-05: smartCategory uses word boundaries and avoids substring false positives", () => {
  const traps = [
    "Need help stacking boxes and sorting heavy cartons in the back room",
    "Looking for a personal assistant for final office documentation",
    "Fix crack in backyard boundary concrete wall",
  ];
  for (const t of traps) {
    const res = detectSmartCategory(t);
    assert.equal(res, null, `Unexpected match on "${t}": ${JSON.stringify(res)}`);
  }
});

// =========================================================================
// 3. SECURITY, STORAGE & DOMAIN INTEGRITY ADVERSARIAL TESTS
// =========================================================================

test("SEC-01: storage.ts blocks XSS payloads, JPEG/PNG/WebP EXIF metadata, and path traversal", async () => {
  assert.equal(sniffImage(Buffer.from("<script>alert(1)</script>")), null);
  assert.equal(sniffImage(Buffer.alloc(0)), null);

  const jpgWithExif = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe1]), Buffer.from("Exif\x00\x00GPS"), Buffer.alloc(32)]);
  const pngWithExif = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from("eXIfGPS"), Buffer.alloc(16)]);
  const webpWithExif = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP"), Buffer.from("EXIFGPS"), Buffer.alloc(16)]);

  await assert.rejects(() => putPrivate("job-photos", jpgWithExif, 1_500_000), /location metadata/i);
  await assert.rejects(() => putPrivate("job-photos", pngWithExif, 1_500_000), /location metadata/i);
  await assert.rejects(() => putPrivate("job-photos", webpWithExif, 1_500_000), /location metadata/i);

  await assert.rejects(() => getPrivate("../../package.json"), /Invalid file/i);
  await assert.rejects(() => getPrivate("..\\..\\package.json"), /Invalid file/i);
  await assert.rejects(() => deletePrivate("../.env.local"), /Invalid file/i);
});

test("SEC-02: logger.redact truncates deep objects instead of leaking nested sensitive keys", () => {
  const payload = { a: { b: { c: { d: { e: { phone: "+923001234567", token: "super-secret-token" } } } } } };
  const redacted = JSON.stringify(redact(payload));
  assert.ok(!redacted.includes("3001234567"));
  assert.ok(!redacted.includes("super-secret-token"));
  assert.ok(redacted.includes("[TRUNCATED]"));
});

test("SEC-03: Per-bidder 1:1 chat thread isolation prevents rival workers seeing each other's negotiations", () => {
  const customerId = "u-demo-customer";
  const workerA = "u-demo-worker-elec";
  const workerB = "u-demo-worker-plumb";

  const jobId = store.createDraft(customerId, {
    categoryId: 1,
    areaId: 1,
    title: "Water pump pressure switch repair",
    description: "Automatic pressure switch on main water pump keeps clicking continuously.",
    asap: true,
    addressText: "House 1, Gulberg",
  });
  store.publishJob(customerId, jobId);

  store.sendJobMessage(jobId, workerA, "I can do this for Rs 2,200 cash only.", "worker", "Worker A", workerA);
  store.sendJobMessage(jobId, customerId, "Can you do 2,000?", "customer", "Customer", workerA);
  store.sendJobMessage(jobId, workerB, "My estimate is Rs 2,800.", "worker", "Worker B", workerB);

  const threadA = store.getJobMessages(jobId, workerA);
  const threadB = store.getJobMessages(jobId, workerB);

  assert.equal(threadA.length, 2);
  assert.ok(threadA.every((m) => !m.message.includes("2,800")), "Worker A must not see Worker B's thread");
  assert.equal(threadB.length, 1);
  assert.ok(threadB.every((m) => !m.message.includes("2,200")), "Worker B must not see Worker A's thread");
});

test("SEC-04: myBookings & getBookingByJob redact counterpart phones once booking is cancelled or completed", () => {
  const customerId = "u-demo-customer";
  const workerId = "u-demo-worker-elec";
  const jobId = store.createDraft(customerId, {
    categoryId: 2,
    areaId: 1,
    title: "Install bathroom exhaust fan",
    description: "Need new 8-inch exhaust fan installed in master bathroom vent opening.",
    asap: true,
    addressText: "House 22, Gulberg II",
  });
  store.publishJob(customerId, jobId);
  store.submitBid(workerId, jobId, {
    amount: 1200, timingText: "Today", message: "Will install neatly", inclusions: "Labour", exclusions: "Fan",
  });
  const bid = store.listBidsForCustomer(customerId, jobId).find((b: any) => b.worker_id === workerId)!;
  const { bookingId } = store.acceptBid(customerId, bid.id);

  // While awarded (CONTACT_VISIBLE), phones are visible
  assert.ok(store.getBookingByJob(workerId, jobId)?.customer_phone);

  // After cancellation, phones MUST be nulled in both getBookingByJob and myBookings
  store.progressBooking(customerId, bookingId, "cancel");
  assert.equal(store.getBookingByJob(workerId, jobId)?.customer_phone, null);
  assert.equal(store.getBookingByJob(customerId, jobId)?.worker_phone, null);
  const listed = store.myBookings(workerId).find((b) => b.id === bookingId);
  assert.equal(listed?.customer_phone, null);
});

test("SEC-05: store.acceptBid blocks suspended workers and hidden bids", () => {
  const customerId = "u-demo-customer";
  const phone = "+923009993344";
  store.recordOtp(phone, "h", 5);
  const wId = store.consumeOtp(phone, "123456", () => "h");
  store.saveWorkerProfile(wId, {
    displayName: "Soon Suspended",
    bio: "Experienced electrician working across Gulberg and Model Town.",
    experienceYears: 4,
    categoryIds: [2],
    areaIds: [1],
    acceptingBids: true,
  });

  const jobId = store.createDraft(customerId, {
    categoryId: 2,
    areaId: 1,
    title: "Fix lounge dimmer switch",
    description: "Lounge ceiling fan dimmer switch sparks when turned on and needs replacement.",
    asap: true,
    addressText: "House 3, Gulberg III",
  });
  store.publishJob(customerId, jobId);
  store.submitBid(wId, jobId, {
    amount: 800, timingText: "Today", message: "Can replace in 20 mins", inclusions: "Labour", exclusions: "Dimmer",
  });
  const bid = Array.from(store.bids.values()).find((b) => b.job_id === jobId && b.worker_id === wId)!;

  store.moderate("u-demo-admin", "suspend", "user", wId, undefined, "Safety violation suspension", 7);
  assert.throws(() => store.acceptBid(customerId, bid.id), /restricted/i);
});

test("SEC-06: Fallback appeals work end-to-end without self-report error", () => {
  const uId = "u-adv-appeal-user";
  const now = new Date();
  store.users.set(uId, {
    id: uId, phone: "+923009994455", phone_verified_at: now, display_name: "Appealing User",
    is_customer: true, is_worker: false, is_admin: false, account_status: "suspended",
    status_reason: "Test", suspended_until: new Date(Date.now() + 86400_000),
    created_at: now, updated_at: now, deleted_at: null,
  });
  const appealId = store.submitAppeal(uId, "Please review my suspension honestly.");
  assert.ok(store.openAppeals().some((a) => a.id === appealId));
  store.closeAppeal("u-demo-admin", appealId);
  assert.ok(!store.openAppeals().some((a) => a.id === appealId));
});

test("SEC-07: Wrong completion code on first attempt still notifies customer of completion_requested", () => {
  const customerId = "u-demo-customer";
  const workerId = "u-demo-worker-elec";
  const jobId = store.createDraft(customerId, {
    categoryId: 2,
    areaId: 1,
    title: "Repair porch outdoor LED floodlight",
    description: "Porch floodlight stopped working after rain; needs wiring and waterproof seal.",
    asap: true,
    addressText: "House 88, Gulberg III",
  });
  store.publishJob(customerId, jobId);
  store.submitBid(workerId, jobId, {
    amount: 1400, timingText: "Today", message: "Will inspect and seal", inclusions: "Labour", exclusions: "Light",
  });
  const bid = store.listBidsForCustomer(customerId, jobId).find((b: any) => b.worker_id === workerId)!;
  const { bookingId } = store.acceptBid(customerId, bid.id);
  store.progressBooking(workerId, bookingId, "start");

  const before = store.listNotifications(customerId).filter(
    (n) => n.type === "booking_completion_requested" && n.ref_id === jobId
  ).length;

  assert.throws(() => store.progressBooking(workerId, bookingId, "request_completion", "9999"), /Incorrect completion code/i);
  assert.equal(store.bookings.get(bookingId)?.status, "completion_requested");

  const after = store.listNotifications(customerId).filter(
    (n) => n.type === "booking_completion_requested" && n.ref_id === jobId
  ).length;
  assert.equal(after, before + 1);
});

test("SEC-08: store.moderate blocks suspended admins, unknown actions, and non-integer suspension days", () => {
  const fakeAdminId = "u-adv-suspended-admin";
  const now = new Date();
  store.users.set(fakeAdminId, {
    id: fakeAdminId, phone: "+923009996677", phone_verified_at: now, display_name: "Suspended Admin",
    is_customer: true, is_worker: false, is_admin: true, account_status: "suspended",
    status_reason: "Compromised", suspended_until: new Date(Date.now() + 86400_000),
    created_at: now, updated_at: now, deleted_at: null,
  });

  assert.throws(() => store.moderate(fakeAdminId, "warn", "user", "u-demo-customer", undefined, "Malicious"), /Forbidden/i);
  assert.throws(() => store.moderate("u-demo-admin", "bogus_action", "user", "u-demo-customer", undefined, "Bogus"), /Unknown action/i);
  assert.throws(() => store.moderate("u-demo-admin", "suspend", "user", "u-demo-customer", undefined, "Float days", 3.5), /whole days/i);
});

test("SEC-09: store.createDraft rejects nonexistent categoryId or areaId", () => {
  assert.throws(
    () =>
      store.createDraft("u-demo-customer", {
        categoryId: 99999,
        areaId: 1,
        title: "Ghost category job test",
        description: "Testing invalid category rejection in fallback DomainStore.",
        asap: true,
        addressText: "House 1, Gulberg",
      }),
    /available category and a Lahore area/i
  );
  assert.throws(
    () =>
      store.createDraft("u-demo-customer", {
        categoryId: 1,
        areaId: 99999,
        title: "Ghost area job test",
        description: "Testing invalid area rejection in fallback DomainStore.",
        asap: true,
        addressText: "House 1, Nowhere",
      }),
    /available category and a Lahore area/i
  );
});

test("SEC-10: store.deleteAccount anonymises user and purges open jobs, private addresses, bids, and worker profile", () => {
  const phone = "+923009995511";
  store.recordOtp(phone, "h", 5);
  const uid = store.consumeOtp(phone, "123456", () => "h");
  store.saveWorkerProfile(uid, {
    displayName: "Delete Me",
    bio: "Experienced handyman ready to test full account anonymisation.",
    experienceYears: 3,
    categoryIds: [1],
    areaIds: [1],
    acceptingBids: true,
  });

  const jobId = store.createDraft(uid, {
    categoryId: 1,
    areaId: 1,
    title: "Test job to be cancelled on delete",
    description: "This open job and its private exact address must be purged on deletion.",
    asap: true,
    addressText: "Secret House 99, Gulberg III",
  });
  store.publishJob(uid, jobId);

  const res = store.deleteAccount(uid);
  assert.equal(res.ok, true);
  assert.equal(store.users.get(uid)?.display_name, null);
  assert.match(store.users.get(uid)?.phone || "", /^deleted:/);
  assert.equal(store.jobs.get(jobId)?.status, "cancelled");
  assert.equal(store.jobPrivates.has(jobId), false, "Private exact address must be deleted");
  assert.equal(store.workerProfiles.get(uid)?.available, false);
  assert.equal(store.workerProfiles.get(uid)?.bio, "");
});
