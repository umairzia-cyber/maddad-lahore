import { test } from "node:test";
import assert from "node:assert/strict";
import { verifyOtpWithToken, getUserFromToken, loginAsDemoUserWithToken } from "../src/lib/auth";
import { buildExpoPushMessages, isValidExpoPushToken, registerPushToken, unregisterPushToken } from "../src/lib/notify";
import { store } from "../src/lib/store";
import { detectSmartCategory, formatPkr, formatDistanceLabel, categoryEmoji } from "../shared";

test("Mobile API: Bearer token session created by verifyOtpWithToken resolves via getUserFromToken", async () => {
  const prevDev = process.env.ENABLE_DEV_OTP;
  process.env.ENABLE_DEV_OTP = "true";
  try {
    const { requestOtp } = await import("../src/lib/auth");
    const otp = await requestOtp("0312 4567890", "whatsapp");
    assert.ok(otp.devCode && otp.devCode.length === 6);

    const { user, token } = await verifyOtpWithToken("0312 4567890", otp.devCode!, { setCookie: false });
    assert.ok(token.length === 64, "Session token must be 64-char hex");
    assert.equal(user.phone, "+923124567890");

    const resolved = await getUserFromToken(token);
    assert.equal(resolved?.id, user.id);
    assert.equal(resolved?.phone, "+923124567890");
    assert.equal(await getUserFromToken("deadbeef"), null);
  } finally {
    if (prevDev !== undefined) process.env.ENABLE_DEV_OTP = prevDev;
    else delete process.env.ENABLE_DEV_OTP;
  }
});

test("Mobile API: Demo persona Bearer login works in non-production and returns raw token", async () => {
  const { user, token } = await loginAsDemoUserWithToken("+923001112233", { setCookie: false });
  assert.ok(token.length === 64);
  assert.equal(user.phone, "+923001112233");
  const resolved = await getUserFromToken(token);
  assert.equal(resolved?.id, user.id);
});

test("Mobile Push: Token validation, register/unregister lifecycle, and privacy-safe deep-link payload", async () => {
  assert.equal(isValidExpoPushToken("ExponentPushToken[abcdefghijklmnop123456]"), true);
  assert.equal(isValidExpoPushToken("ExpoPushToken[xyz9876543210abcdef]"), true);
  assert.equal(isValidExpoPushToken("not-a-valid-token"), false);

  const uid = "u-demo-worker-plumb";
  const tok = "ExponentPushToken[madadgaarTestDevice001]";
  await registerPushToken(uid, tok, "android", "Redmi Note 13");
  assert.equal(store.listActivePushTokens(uid).some((t) => t.expo_push_token === tok), true);

  const msgs = buildExpoPushMessages([tok], "New Mehndi request in Gulberg", "Open to send your quote.", {
    jobId: "job-123",
    notificationType: "job_match",
  }) as any[];
  assert.equal(msgs.length, 1);
  assert.equal(msgs[0].to, tok);
  assert.equal(msgs[0].data.screen, "job");
  assert.equal(msgs[0].data.jobId, "job-123");

  await unregisterPushToken(uid, tok);
  assert.equal(store.listActivePushTokens(uid).some((t) => t.expo_push_token === tok), false);
});

test("Shared package: pure cross-platform helpers work identically without Next/Node dependencies", () => {
  const res = detectSmartCategory("Kal shaam DHA mein bridal mehndi chahiye");
  assert.equal(res?.categorySlug, "beauty-salon");
  assert.equal(res?.suggestedUrgency, "tomorrow");
  assert.equal(formatPkr(3500), "Rs 3,500");
  assert.equal(formatDistanceLabel(2, "en"), "Within 2 km");
  assert.equal(formatDistanceLabel(5, "en"), "~5 km away");
  assert.equal(categoryEmoji("tailoring"), "🪡");
});
