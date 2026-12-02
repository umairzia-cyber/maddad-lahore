import test from "node:test";
import assert from "node:assert/strict";
import { store, getCategoryById } from "../src/lib/store";
import { detectSmartCategory } from "../src/lib/smartCategory";
import { jobSchema } from "../src/lib/validation";

test("Regression 1: Booking cancellation works while awarded, blocked once in_progress or by strangers", () => {
  const customerId = "u-demo-customer";
  const workerId = "u-demo-worker-elec";

  const jobId = store.createDraft(customerId, {
    categoryId: 2,
    areaId: 1,
    title: "Install surge protector on main board",
    description: "Need an electrician to install a 3-phase surge protector on the ground floor DB.",
    asap: true,
    addressText: "House 44, Street 2, Gulberg III",
  });
  store.publishJob(customerId, jobId);
  store.submitBid(workerId, jobId, {
    amount: 2200,
    timingText: "Tomorrow 11 AM",
    message: "Can install and test voltage cutoff.",
    inclusions: "Labour",
    exclusions: "Unit cost",
  });
  const bid = store.listBidsForCustomer(customerId, jobId).find((b) => b.worker_id === workerId)!;
  const { bookingId } = store.acceptBid(customerId, bid.id);

  // Stranger cannot cancel (IDOR-safe not_found)
  assert.throws(
    () => store.progressBooking("u-stranger", bookingId, "cancel"),
    /Booking not found/i
  );

  // Cancelling job directly via cancelJob is blocked while awarded (prevents job/booking desync)
  assert.throws(
    () => store.cancelJob(customerId, jobId),
    /active booking|Cancel the booking/i
  );

  // Customer cancels awarded booking cleanly -> both booking and job become cancelled
  store.progressBooking(customerId, bookingId, "cancel");
  assert.equal(store.bookings.get(bookingId)?.status, "cancelled");
  assert.equal(store.jobs.get(jobId)?.status, "cancelled");

  // Second booking started to in_progress cannot be cancelled via progressBooking("cancel")
  const jobId2 = store.createDraft(customerId, {
    categoryId: 2,
    areaId: 1,
    title: "Ceiling fan capacitor replacement",
    description: "Bedroom ceiling fan runs very slowly and needs a new capacitor fitted today.",
    asap: true,
    addressText: "House 44, Street 2, Gulberg III",
  });
  store.publishJob(customerId, jobId2);
  store.submitBid(workerId, jobId2, {
    amount: 900,
    timingText: "Within 1 hour",
    message: "Bringing capacitor and ladder.",
    inclusions: "Labour",
    exclusions: "Capacitor",
  });
  const bid2 = store.listBidsForCustomer(customerId, jobId2).find((b) => b.worker_id === workerId)!;
  const { bookingId: bookingId2 } = store.acceptBid(customerId, bid2.id);
  store.progressBooking(workerId, bookingId2, "start");

  assert.throws(
    () => store.progressBooking(customerId, bookingId2, "cancel"),
    /not allowed|isn't allowed|in_progress/i
  );
});

test("Regression 2: reportProblem validates details, sets disputed status, and uses valid report category", () => {
  const customerId = "u-demo-customer";
  const workerId = "u-demo-worker-elec";

  const jobId = store.createDraft(customerId, {
    categoryId: 2,
    areaId: 1,
    title: "UPS battery wiring check in DHA",
    description: "UPS switches off immediately on WAPDA outage; need battery terminal inspection.",
    asap: true,
    addressText: "House 19, Street 9, Gulberg",
  });
  store.publishJob(customerId, jobId);
  store.submitBid(workerId, jobId, {
    amount: 1500,
    timingText: "Today 3 PM",
    message: "Will check inverter and battery terminals.",
    inclusions: "Diagnostics",
    exclusions: "Battery",
  });
  const bid = store.listBidsForCustomer(customerId, jobId).find((b) => b.worker_id === workerId)!;
  const { bookingId } = store.acceptBid(customerId, bid.id);
  store.progressBooking(workerId, bookingId, "start");

  assert.throws(
    () => store.reportProblem(customerId, bookingId, "bad"),
    /at least 5 characters/i
  );

  store.reportProblem(customerId, bookingId, "Technician left work unfinished after opening the main board.");
  assert.equal(store.bookings.get(bookingId)?.status, "disputed");
  assert.equal(store.jobs.get(jobId)?.status, "disputed");

  const report = Array.from(store.reports.values()).find(
    (r) => r.target_type === "booking" && r.target_id === bookingId
  );
  assert.ok(report, "Dispute report must be logged");
  assert.equal(report?.category, "other", "Report category must match valid Postgres report_category enum");
  assert.match(report?.details || "", /^\[Booking dispute\]/);
});

test("Regression 3: Smart category detector IDs align 1:1 with canonical store category slugs", () => {
  const samples: Array<{ text: string; expectedId: number; expectedSlug: string }> = [
    { text: "Plumber needed for bathroom pipe leak", expectedId: 1, expectedSlug: "plumbing" },
    { text: "Electrician needed for UPS wiring", expectedId: 2, expectedSlug: "electrical" },
    { text: "AC gas refill and fridge cooling repair", expectedId: 4, expectedSlug: "appliances" },
    { text: "Carpenter needed for wooden wardrobe lock", expectedId: 5, expectedSlug: "carpentry" },
    { text: "Painter for distemper wall paint", expectedId: 6, expectedSlug: "painting" },
    { text: "Home salon mehndi and bridal makeup artist", expectedId: 9, expectedSlug: "beauty-salon" },
    { text: "Need house maid for cooking and cleaning", expectedId: 10, expectedSlug: "home-care" },
  ];

  for (const s of samples) {
    const detected = detectSmartCategory(s.text);
    assert.ok(detected, `Should detect category for: ${s.text}`);
    assert.equal(detected?.categoryId, s.expectedId, `ID mismatch for: ${s.text}`);
    assert.equal(detected?.categorySlug, s.expectedSlug, `Slug mismatch for: ${s.text}`);
    const canonical = getCategoryById(detected!.categoryId);
    assert.equal(canonical?.slug, s.expectedSlug, `store category ${detected!.categoryId} must have slug ${s.expectedSlug}`);
  }
});

test("Regression 4: jobSchema description length matches Postgres CHECK constraint (20..2000) and supports landmark", () => {
  const base = {
    categoryId: 1,
    areaId: 1,
    title: "Leaking kitchen pipe repair",
    description: "Too short text",
    asap: true,
    addressText: "House 10, Street 2, Gulberg",
    landmark: "Near Liberty Market",
  };

  // < 20 chars rejected
  assert.equal(jobSchema.safeParse(base).success, false);

  // > 2000 chars rejected
  assert.equal(
    jobSchema.safeParse({ ...base, description: "a".repeat(2001) }).success,
    false
  );

  // Valid 20..2000 chars with landmark accepted
  const parsed = jobSchema.safeParse({
    ...base,
    description: "Kitchen sink pipe is leaking continuously under the cabinet and needs replacement.",
  });
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.landmark, "Near Liberty Market");
  }
});

test("Regression 5: Fallback job messaging persists inquiries and notifies the customer", () => {
  const customerId = "u-demo-customer";
  const jobId = store.createDraft(customerId, {
    categoryId: 4,
    areaId: 2,
    title: "Split AC master service needed",
    description: "1.5 ton inverter AC needs indoor and outdoor pressure wash service in DHA.",
    asap: true,
    addressText: "House 5, Street 1, DHA Phase 5",
  });
  store.publishJob(customerId, jobId);

  const beforeNotifs = store.listNotifications(customerId).length;
  const saved = store.sendJobMessage(
    jobId,
    "guest:+923001119999",
    "[Offer: Rs 2,000] Do you have water connection near the outdoor unit?",
    "worker",
    "Interested User"
  );
  assert.ok(saved.id);
  const msgs = store.getJobMessages(jobId);
  assert.ok(msgs.some((m) => m.id === saved.id));
  assert.equal(store.listNotifications(customerId).length, beforeNotifs + 1);
});
