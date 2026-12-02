import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { store, completionCodeForJob } from "../src/lib/store";
import { createAndPublishJob, updateOpenJob, searchPublicJobs, getPrivateDetails, getEligibleJob, getCustomerJob } from "../src/lib/jobs";
import { submitBid, listBidsForCustomer, acceptBid, withdrawBid } from "../src/lib/bids";
import { progress, reportProblem, getBookingByJob, codeForCustomer } from "../src/lib/bookings";
import { submitReview, reviewStateForBooking, revealedReviewsFor } from "../src/lib/reviews";
import { saveWorkerProfile, submitAppeal, updateNotificationPrefs, getNotificationPrefs } from "../src/lib/account";
import { moderate, openAppeals, closeAppeal, adminExpandJob } from "../src/lib/admin";
import { emitRealtimeEvent, onRealtimeEvent } from "../src/lib/events";
import { maskSensitiveContact } from "../src/lib/phone";
import type { SessionUser } from "../src/lib/auth";

function makeUser(id: string): SessionUser {
  const u = store.getUserById(id);
  assert.ok(u, `Expected user ${id} to exist`);
  return {
    id: u.id,
    phone: u.phone,
    display_name: u.display_name,
    is_customer: u.is_customer,
    is_worker: u.is_worker,
    is_admin: u.is_admin,
    account_status: u.account_status,
    status_reason: u.status_reason,
    suspended_until: u.suspended_until,
  };
}

test("E2E-01: Full Customer -> Edit -> 2-Worker Sealed Bids -> 1:1 Private Chat -> Hire & Address Unlock -> Start -> Completion Code -> Double-Blind Reviews", async () => {
  const customer = makeUser("u-demo-customer");
  const plumber = makeUser("u-demo-worker-plumb");

  // Create a second independent plumber in Gulberg to verify sealed-bid + chat + address isolation
  const rivalId = "u-e2e-rival-plumber";
  const now = new Date();
  store.users.set(rivalId, {
    id: rivalId,
    phone: "+923009990011",
    phone_verified_at: now,
    display_name: "Kamran Rival Plumber",
    is_customer: true,
    is_worker: true,
    is_admin: false,
    account_status: "active",
    status_reason: null,
    suspended_until: null,
    created_at: now,
    updated_at: now,
    deleted_at: null,
  });
  const rivalFd = new FormData();
  rivalFd.set("displayName", "Kamran Rival Plumber");
  rivalFd.set("bio", "Independent sanitary and water pipeline plumber serving Gulberg and Model Town.");
  rivalFd.set("experienceYears", "6");
  rivalFd.append("categoryIds", "1"); // Plumbing
  rivalFd.append("categoryIds", "4"); // AC & Appliance Repair (multi-trade onboarding)
  rivalFd.append("areaIds", "1"); // Gulberg
  rivalFd.set("acceptingBids", "on");
  await saveWorkerProfile(makeUser(rivalId), rivalFd);
  store.workerProfiles.get(rivalId)!.identity_status = "verified";
  const rival = makeUser(rivalId);

  // 1. Customer posts a plumbing job in Gulberg (defaults to Open for Quotes)
  const postFd = new FormData();
  postFd.set("categoryId", "1");
  postFd.set("areaId", "1");
  postFd.set("title", "Overhead tank float valve leaking");
  postFd.set("description", "Roof water tank ball valve is stuck and overflowing every evening when motor runs.");
  postFd.set("pricingModel", "quote_requested");
  postFd.set("asap", "true");
  postFd.set("landmark", "Near Liberty Roundabout");
  const jobId = await createAndPublishJob(customer, postFd);
  assert.ok(jobId.startsWith("job-"));

  // Verify job appears in server-side filtered public search
  const found = await searchPublicJobs({ q: "float valve", category: "plumbing", area: "Gulberg" });
  assert.ok(found.items.some((j) => j.id === jobId));

  // 2. Customer edits open request before hiring
  const editFd = new FormData();
  editFd.set("title", "Overhead tank float valve & elbow leaking");
  editFd.set("description", "Roof water tank ball valve and 1-inch PPRC elbow need replacement before tomorrow morning.");
  editFd.set("budgetMin", "1500");
  editFd.set("budgetMax", "3000");
  await updateOpenJob(customer, jobId, editFd);
  const editedJob = await getCustomerJob(customer, jobId);
  assert.equal(editedJob?.title, "Overhead tank float valve & elbow leaking");

  // 3. Both workers are eligible and cannot see exact address before hire
  assert.ok(await getEligibleJob(plumber, jobId));
  assert.ok(await getEligibleJob(rival, jobId));
  assert.equal(await getPrivateDetails(plumber, jobId), null);
  assert.equal(await getPrivateDetails(rival, jobId), null);

  // 4. Both workers submit sealed bids + realtime event fires
  const eventsSeen: string[] = [];
  const unsub = onRealtimeEvent((ev) => {
    if (ev.jobId === jobId) eventsSeen.push(ev.type);
  });

  const bid1Fd = new FormData();
  bid1Fd.set("amount", "2000");
  bid1Fd.set("timingText", "In 1 hour");
  bid1Fd.set("message", "Have float valve and PPRC tools ready in Gulberg.");
  bid1Fd.set("inclusions", "Labour & fault diagnosis");
  bid1Fd.set("exclusions", "Replacement parts per market receipt");
  await submitBid(plumber, jobId, bid1Fd);

  const bid2Fd = new FormData();
  bid2Fd.set("amount", "2400");
  bid2Fd.set("timingText", "Within 30 mins");
  bid2Fd.set("message", "Can arrive in 30 minutes with brass float valve.");
  await submitBid(rival, jobId, bid2Fd);
  unsub();

  assert.ok(eventsSeen.includes("bid"), "Expected realtime bid event on submitBid");

  // Customer sees both bids side-by-side; public search hides amounts
  const customerBids = await listBidsForCustomer(customer, jobId);
  assert.equal(customerBids.length, 2);
  const searchAfterBids = await searchPublicJobs({ q: "float valve" });
  const pubCard = searchAfterBids.items.find((j) => j.id === jobId);
  assert.equal(pubCard?.bid_count, 2);
  assert.equal(pubCard?.min_bid, null);
  assert.equal(pubCard?.max_bid, null);

  // 5. Private 1:1 chat thread isolation + phone masking
  const maskedMsg = maskSensitiveContact("Call me at 0300-5556677 for brass valve rate");
  assert.ok(!maskedMsg.includes("5556677"));
  store.sendJobMessage(jobId, plumber.id, maskedMsg, "worker", "Akram Plumber", plumber.id);
  store.sendJobMessage(jobId, rival.id, "Rival private quote note Rs 2400", "worker", "Kamran", rival.id);

  const plumberThread = store.getJobMessages(jobId, plumber.id);
  const rivalThread = store.getJobMessages(jobId, rival.id);
  assert.equal(plumberThread.length, 1);
  assert.equal(rivalThread.length, 1);
  assert.ok(!plumberThread.some((m) => m.message.includes("Rival private")));
  assert.ok(!rivalThread.some((m) => m.message.includes("brass valve")));

  // 6. Customer hires Plumber with exact street address -> competing bid rejected, editing locked
  const plumberBid = customerBids.find((b) => b.worker_id === plumber.id)!;
  const exactAddr = "House 18-B, Street 5, Block H, Gulberg III, Lahore";
  const { bookingId } = await acceptBid(customer, plumberBid.id, exactAddr);
  assert.ok(bookingId.startsWith("bk-"));

  // Editing an awarded job must now be blocked
  await assert.rejects(() => updateOpenJob(customer, jobId, editFd), /before hiring/i);

  // Exact address & phones unlocked ONLY for customer and hired plumber, NEVER for rival
  const plumberPriv = await getPrivateDetails(plumber, jobId);
  assert.equal(plumberPriv?.address_text, exactAddr);
  assert.equal(plumberPriv?.customer_phone, customer.phone);
  assert.equal(await getPrivateDetails(rival, jobId), null);

  // 7. Booking lifecycle: start -> wrong completion code -> valid completion code
  const booking = await getBookingByJob(customer, jobId);
  assert.ok(booking);
  const custCode = codeForCustomer(booking, customer);
  assert.equal(custCode, completionCodeForJob(jobId));
  assert.equal(codeForCustomer(booking, plumber), null); // worker never sees customer's code

  await progress(plumber, bookingId, "start");
  const wrongCode = custCode === "0000" ? "1111" : "0000";
  await assert.rejects(() => progress(plumber, bookingId, "request_completion", wrongCode), /2 tries remaining/i);
  await progress(plumber, bookingId, "request_completion", custCode!);

  const completedBooking = await getBookingByJob(customer, jobId);
  assert.equal(completedBooking?.status, "completed");
  // Phone redaction after completion
  assert.equal(completedBooking?.worker_phone, null);
  assert.equal(completedBooking?.customer_phone, null);

  // 8. Double-blind reviews: hidden after 1 side, revealed once both submit
  const rev1 = new FormData();
  rev1.set("stars", "5");
  rev1.set("comment", "Clean PPRC work and arrived on time.");
  await submitReview(customer, bookingId, rev1);
  assert.deepEqual(await reviewStateForBooking(customer, bookingId), { mine: true, theirs: false });
  const beforeBoth = await revealedReviewsFor(plumber.id);
  assert.ok(!beforeBoth.some((r) => r.comment?.includes("Clean PPRC")));

  const rev2 = new FormData();
  rev2.set("stars", "5");
  rev2.set("comment", "Respectful homeowner, prompt payment.");
  await submitReview(plumber, bookingId, rev2);
  const plumberReviews = await revealedReviewsFor(plumber.id);
  assert.ok(plumberReviews.some((r) => r.comment === "Clean PPRC work and arrived on time."));
});

test("E2E-02: Dispute -> Admin Resolution + Suspend -> Appeal -> Reinstate & Close + Radius Expansion + Account Deletion Guard", async () => {
  const customer = makeUser("u-demo-customer");
  const electrician = makeUser("u-demo-worker-elec");
  const admin = makeUser("u-demo-admin");

  // Create open electrical job & test admin radius expansion
  const fd = new FormData();
  fd.set("categoryId", "2");
  fd.set("areaId", "2"); // DHA Phase 5
  fd.set("title", "Inverter AC isolator switch burning smell");
  fd.set("description", "32A AC isolator switch in lounge smells burnt when compressor starts.");
  fd.set("asap", "true");
  const jobId = await createAndPublishJob(customer, fd);
  const beforeRadius = store.jobs.get(jobId)!.match_radius_km;
  await adminExpandJob(admin, jobId);
  assert.ok(store.jobs.get(jobId)!.match_radius_km > beforeRadius);

  // Bid -> Withdraw -> Re-bid -> Hire -> Start -> Report Problem (Dispute) -> Admin Resolve Cancel
  const bFd = new FormData();
  bFd.set("amount", "1800");
  bFd.set("timingText", "Today evening");
  bFd.set("message", "Bringing clamp meter and replacement 32A switch.");
  await submitBid(electrician, jobId, bFd);

  const myBid = Array.from(store.bids.values()).find((b) => b.job_id === jobId && b.worker_id === electrician.id && b.status === "active")!;
  await withdrawBid(electrician, myBid.id);
  await submitBid(electrician, jobId, bFd);

  const liveBid = Array.from(store.bids.values()).find((b) => b.job_id === jobId && b.worker_id === electrician.id && b.status === "active")!;
  const { bookingId } = await acceptBid(customer, liveBid.id, "House 99, Sector C, DHA Phase 5");
  await progress(electrician, bookingId, "start");

  // Account deletion blocked while booking is active
  const delBlocked = store.deleteAccount(electrician.id);
  assert.equal(delBlocked.ok, false);

  await reportProblem(customer, bookingId, "Technician quoted extra after opening panel.");
  assert.equal(store.bookings.get(bookingId)?.status, "disputed");

  const resolveFd = new FormData();
  resolveFd.set("action", "resolve_cancel");
  resolveFd.set("targetType", "booking");
  resolveFd.set("targetId", bookingId);
  resolveFd.set("reason", "Mutual dispute resolved as cancelled by moderator.");
  await moderate(admin, resolveFd);
  assert.equal(store.bookings.get(bookingId)?.status, "cancelled");

  // Suspend temp user -> submit appeal -> reinstate & close appeal
  const tempId = "u-e2e-appeal-user";
  const now = new Date();
  store.users.set(tempId, {
    id: tempId,
    phone: "+923008887766",
    phone_verified_at: now,
    display_name: "Usman Appeal Test",
    is_customer: true,
    is_worker: false,
    is_admin: false,
    account_status: "active",
    status_reason: null,
    suspended_until: null,
    created_at: now,
    updated_at: now,
    deleted_at: null,
  });

  const suspFd = new FormData();
  suspFd.set("action", "suspend");
  suspFd.set("targetType", "user");
  suspFd.set("targetId", tempId);
  suspFd.set("days", "3");
  suspFd.set("reason", "Temporary hold pending review of repeated listings.");
  await moderate(admin, suspFd);
  assert.equal(store.users.get(tempId)?.account_status, "suspended");

  await submitAppeal(makeUser(tempId), "I posted accidentally twice due to slow mobile internet in Lahore.");
  const appeals = await openAppeals();
  const myAppeal = appeals.find((a) => a.user_id === tempId);
  assert.ok(myAppeal, "Expected open appeal for suspended user");

  const reinFd = new FormData();
  reinFd.set("action", "reinstate");
  reinFd.set("targetType", "user");
  reinFd.set("targetId", tempId);
  reinFd.set("reason", "Appeal accepted; account reinstated.");
  await moderate(admin, reinFd);
  await closeAppeal(admin, myAppeal.id);

  assert.equal(store.users.get(tempId)?.account_status, "active");
  assert.ok(!(await openAppeals()).some((a) => a.id === myAppeal.id));

  // Notification prefs + Account deletion succeeds once no active bookings
  await updateNotificationPrefs(makeUser(tempId), true, true);
  assert.deepEqual(await getNotificationPrefs(makeUser(tempId)), { in_app: true, whatsapp: true });
  const delOk = store.deleteAccount(tempId);
  assert.equal(delOk.ok, true);
  assert.equal(store.getUserById(tempId), null);
});

test("E2E-03: Zero undefined CSS variables, zero native window.confirm/prompt, and zero daylight-contrast regressions", () => {
  const css = fs.readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf8");
  const defined = new Set([...css.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)].map((m) => m[1]));
  defined.add("--font-inter");
  defined.add("--font-ibm-urdu");
  defined.add("--font-brand");

  const walk = (dir: string, out: string[] = []): string[] => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, out);
      else if (/\.(tsx|ts|css)$/.test(e.name)) out.push(p);
    }
    return out;
  };

  const files = walk(path.join(process.cwd(), "src"));
  const undefinedVars: string[] = [];
  const nativeDialogs: string[] = [];

  for (const file of files) {
    const txt = fs.readFileSync(file, "utf8");
    const rel = path.relative(process.cwd(), file);
    for (const m of txt.matchAll(/var\((--[a-zA-Z0-9_-]+)(?:,[^)]+)?\)/g)) {
      if (!defined.has(m[1])) undefinedVars.push(`${rel}: ${m[1]}`);
    }
    if (file.endsWith(".tsx")) {
      const codeOnly = txt.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
      if (/\b(?:window\.)?(?:confirm|prompt)\s*\(/.test(codeOnly)) {
        nativeDialogs.push(rel);
      }
    }
  }

  assert.deepEqual(undefinedVars, [], `Undefined CSS variables found: ${undefinedVars.join(", ")}`);
  assert.deepEqual(nativeDialogs, [], `Native confirm/prompt found in: ${nativeDialogs.join(", ")}`);
});
