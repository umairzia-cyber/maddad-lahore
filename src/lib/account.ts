import { q, one, tx, isPostgresAvailable } from "./db";
import { SessionUser, logout } from "./auth";
import { AppError } from "./state";
import { workerProfileSchema, parseOrThrow } from "./validation";
import { putPrivate, deletePrivate } from "./storage";
import { identityUploadEnabled, MAX_PHOTO_BYTES, MAX_WORKER_PHOTOS, photoUploadEnabled } from "./config";
import { audit } from "./audit";
import { rateLimit } from "./ratelimit";
import { store } from "./store";

export async function saveWorkerProfile(user: SessionUser | { id: string }, form: FormData): Promise<void> {
  const rawPauseMode = form.get("pauseMode");
  const hasPauseMode = typeof rawPauseMode === "string" && ["active", "24h", "72h", "indefinite"].includes(rawPauseMode);
  const rawAccepting = form.get("acceptingBids");

  const v = parseOrThrow(workerProfileSchema, {
    displayName: form.get("displayName") ?? undefined,
    bio: form.get("bio") ?? "",
    experienceYears: form.get("experienceYears") ?? 0,
    categoryIds: form.getAll("categoryIds"),
    areaIds: form.getAll("areaIds"),
    acceptingBids: rawAccepting === null ? true : rawAccepting === "on" || rawAccepting === "true",
    pauseMode: hasPauseMode ? rawPauseMode : undefined,
    hideAvatarPublicly: form.get("hideAvatarPublicly") === "on" || form.get("hideAvatarPublicly") === "true",
  });

  // Resolve always-on availability + timed snooze
  let acceptingBids = v.acceptingBids;
  let pausedUntil: Date | null = null;
  if (v.pauseMode === "active") {
    acceptingBids = true;
    pausedUntil = null;
  } else if (v.pauseMode === "24h") {
    acceptingBids = true;
    pausedUntil = new Date(Date.now() + 24 * 3600 * 1000);
  } else if (v.pauseMode === "72h") {
    acceptingBids = true;
    pausedUntil = new Date(Date.now() + 72 * 3600 * 1000);
  } else if (v.pauseMode === "indefinite") {
    acceptingBids = false;
    pausedUntil = null;
  }

  if (!(await isPostgresAvailable())) {
    store.saveWorkerProfile(user.id, {
      displayName: v.displayName,
      bio: v.bio,
      experienceYears: v.experienceYears,
      categoryIds: v.categoryIds,
      areaIds: v.areaIds,
      acceptingBids,
      pausedUntil,
      hideAvatarPublicly: v.hideAvatarPublicly,
    });
    return;
  }

  await tx(async (c) => {
    const okCats = await one<{ n: number }>("SELECT count(*)::int n FROM service_categories WHERE id = ANY($1::int[]) AND active", [v.categoryIds], c);
    const okAreas = await one<{ n: number }>(
      "SELECT count(*)::int n FROM service_areas a JOIN cities ci ON ci.id=a.city_id WHERE a.id = ANY($1::int[]) AND a.active AND ci.active", [v.areaIds], c);
    if (okCats!.n !== new Set(v.categoryIds).size || okAreas!.n !== new Set(v.areaIds).size) throw new AppError("Choose from the available services and Lahore areas.");
    await q("UPDATE users SET display_name=$2, is_worker=true, updated_at=now() WHERE id=$1", [user.id, v.displayName], c);
    await q(
      `INSERT INTO worker_profiles (user_id, bio, experience_years, accepting_bids, paused_until, hide_avatar_publicly)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (user_id) DO UPDATE SET
         bio=EXCLUDED.bio,
         experience_years=EXCLUDED.experience_years,
         accepting_bids=EXCLUDED.accepting_bids,
         paused_until=EXCLUDED.paused_until,
         hide_avatar_publicly=EXCLUDED.hide_avatar_publicly,
         updated_at=now()`,
      [user.id, v.bio, v.experienceYears, acceptingBids, pausedUntil, v.hideAvatarPublicly], c);
    await q("DELETE FROM worker_categories WHERE user_id=$1", [user.id], c);
    await q("DELETE FROM worker_areas WHERE user_id=$1", [user.id], c);
    for (const id of new Set(v.categoryIds)) await q("INSERT INTO worker_categories VALUES ($1,$2)", [user.id, id], c);
    for (const id of new Set(v.areaIds)) await q("INSERT INTO worker_areas VALUES ($1,$2)", [user.id, id], c);
    await audit(user.id, "worker.profile_saved", "user", user.id, {}, c);
  });
}

export async function uploadWorkerAvatar(user: SessionUser, file: File): Promise<void> {
  if (!photoUploadEnabled()) throw new AppError("Photo uploads aren't enabled on this deployment.");
  const p = await putPrivate("worker-photos", Buffer.from(await file.arrayBuffer()), MAX_PHOTO_BYTES);

  if (!(await isPostgresAvailable())) {
    const wp = store.workerProfiles.get(user.id);
    if (!wp) {
      await deletePrivate(p.key).catch(() => undefined);
      throw new AppError("Create your provider profile first.");
    }
    const oldKey = wp.avatar_storage_key;
    wp.avatar_storage_key = p.key;
    wp.avatar_mime_type = p.mime;
    wp.updated_at = new Date();
    if (oldKey) await deletePrivate(oldKey).catch(() => undefined);
    store.audit(user.id, "worker.avatar_updated", "user", user.id);
    return;
  }

  const prev = await one<{ avatar_storage_key: string | null }>(
    "SELECT avatar_storage_key FROM worker_profiles WHERE user_id=$1",
    [user.id],
  );
  if (!prev) {
    await deletePrivate(p.key).catch(() => undefined);
    throw new AppError("Create your provider profile first.");
  }
  await q(
    "UPDATE worker_profiles SET avatar_storage_key=$2, avatar_mime_type=$3, updated_at=now() WHERE user_id=$1",
    [user.id, p.key, p.mime],
  );
  if (prev.avatar_storage_key) await deletePrivate(prev.avatar_storage_key).catch(() => undefined);
  await audit(user.id, "worker.avatar_updated", "user", user.id);
}

export async function removeWorkerAvatar(user: SessionUser): Promise<void> {
  if (!(await isPostgresAvailable())) {
    const wp = store.workerProfiles.get(user.id);
    if (wp?.avatar_storage_key) {
      await deletePrivate(wp.avatar_storage_key).catch(() => undefined);
      wp.avatar_storage_key = null;
      wp.avatar_mime_type = null;
      wp.updated_at = new Date();
    }
    return;
  }
  const prev = await one<{ avatar_storage_key: string | null }>(
    "UPDATE worker_profiles SET avatar_storage_key=NULL, avatar_mime_type=NULL, updated_at=now() WHERE user_id=$1 RETURNING avatar_storage_key",
    [user.id],
  );
  if (prev?.avatar_storage_key) await deletePrivate(prev.avatar_storage_key).catch(() => undefined);
}

export type PublicProviderProfile = {
  user_id: string;
  display_name: string;
  bio: string;
  experience_years: number | null;
  identity_status: string;
  categories: string[];
  areas: string[];
  has_public_avatar: boolean;
  hide_avatar_publicly: boolean;
  photo_ids: string[];
  rep: { rating_count: number; rating_avg: number | null; completed_as_worker: number };
  reviews: Array<{ id: string; stars: number; comment: string | null; created_at: Date; reviewer_name: string | null }>;
  member_since: Date;
};

export async function getPublicProviderProfile(providerId: string): Promise<PublicProviderProfile | null> {
  if (!(await isPostgresAvailable())) {
    return store.getPublicProviderProfile(providerId);
  }
  if (!/^[0-9a-f-]{36}$/i.test(providerId)) return null;
  const row = await one<{
    user_id: string;
    display_name: string | null;
    bio: string;
    experience_years: number | null;
    identity_status: string;
    has_public_avatar: boolean;
    hide_avatar_publicly: boolean;
    member_since: Date;
    categories: string[];
    areas: string[];
    photo_ids: string[];
  }>(
    `SELECT u.id AS user_id, u.display_name, wp.bio, wp.experience_years, wp.identity_status::text,
            (wp.avatar_storage_key IS NOT NULL AND NOT wp.hide_avatar_publicly) AS has_public_avatar,
            wp.hide_avatar_publicly,
            u.created_at AS member_since,
            COALESCE((SELECT array_agg(c.name ORDER BY c.sort_order) FROM worker_categories wc JOIN service_categories c ON c.id=wc.category_id WHERE wc.user_id=u.id), '{}') AS categories,
            COALESCE((SELECT array_agg(a.name ORDER BY a.name) FROM worker_areas wa JOIN service_areas a ON a.id=wa.area_id WHERE wa.user_id=u.id), '{}') AS areas,
            COALESCE((SELECT array_agg(p.id::text ORDER BY p.created_at) FROM worker_photos p WHERE p.user_id=u.id), '{}') AS photo_ids
     FROM users u
     JOIN worker_profiles wp ON wp.user_id = u.id
     WHERE u.id = $1 AND u.deleted_at IS NULL AND u.account_status = 'active'`,
    [providerId],
  );
  if (!row) return null;

  const repRow = await one<{ rating_count: number; rating_avg: number | null; completed_as_worker: number }>(
    `SELECT
       COALESCE((SELECT count(*)::int FROM reviews r WHERE r.reviewee_id=$1 AND r.status='visible'
                 AND (EXISTS (SELECT 1 FROM reviews o WHERE o.booking_id=r.booking_id AND o.id<>r.id) OR r.created_at <= now() - interval '7 days')), 0) AS rating_count,
       (SELECT round(avg(r.stars)::numeric, 1)::float8 FROM reviews r WHERE r.reviewee_id=$1 AND r.status='visible'
                 AND (EXISTS (SELECT 1 FROM reviews o WHERE o.booking_id=r.booking_id AND o.id<>r.id) OR r.created_at <= now() - interval '7 days')) AS rating_avg,
       COALESCE((SELECT count(*)::int FROM bookings b WHERE b.worker_id=$1 AND b.status='completed'), 0) AS completed_as_worker`,
    [providerId],
  );

  const reviews = await q<{ id: string; stars: number; comment: string | null; created_at: Date; reviewer_name: string | null }>(
    `SELECT r.id, r.stars, r.comment, r.created_at, u.display_name AS reviewer_name
     FROM reviews r JOIN users u ON u.id = r.reviewer_id
     WHERE r.reviewee_id = $1 AND r.status = 'visible'
       AND (EXISTS (SELECT 1 FROM reviews o WHERE o.booking_id=r.booking_id AND o.id<>r.id) OR r.created_at <= now() - interval '7 days')
     ORDER BY r.created_at DESC LIMIT 20`,
    [providerId],
  );

  return {
    user_id: row.user_id,
    display_name: row.display_name || "Lahore Provider",
    bio: row.bio,
    experience_years: row.experience_years,
    identity_status: row.identity_status,
    categories: row.categories,
    areas: row.areas,
    has_public_avatar: row.has_public_avatar,
    hide_avatar_publicly: row.hide_avatar_publicly,
    photo_ids: row.photo_ids,
    rep: {
      rating_count: repRow?.rating_count ?? 0,
      rating_avg: repRow?.rating_avg ?? null,
      completed_as_worker: repRow?.completed_as_worker ?? 0,
    },
    reviews,
    member_since: row.member_since,
  };
}

export async function addWorkerPhoto(user: SessionUser, file: File): Promise<void> {
  if (!photoUploadEnabled()) throw new AppError("Photo uploads aren't enabled on this deployment.");
  if (!(await isPostgresAvailable())) {
    throw new AppError("Photo uploads require a persistent database connection.");
  }
  const n = await one<{ n: number }>("SELECT count(*)::int n FROM worker_photos WHERE user_id=$1", [user.id]);
  if ((n?.n ?? 0) >= MAX_WORKER_PHOTOS) throw new AppError(`You can add up to ${MAX_WORKER_PHOTOS} work photos.`);
  const p = await putPrivate("worker-photos", Buffer.from(await file.arrayBuffer()), MAX_PHOTO_BYTES);
  await q("INSERT INTO worker_photos (user_id, storage_key, mime_type) VALUES ($1,$2,$3)", [user.id, p.key, p.mime]);
}

export async function removeWorkerPhoto(user: SessionUser, id: string): Promise<void> {
  if (!(await isPostgresAvailable())) return;
  const r = await one<{ storage_key: string }>("DELETE FROM worker_photos WHERE id=$1 AND user_id=$2 RETURNING storage_key", [id, user.id]);
  if (r) await deletePrivate(r.storage_key);
}

/**
 * CNIC images → PRIVATE storage only, and only when identityUploadEnabled() (local dev with the
 * local private driver). No NADRA lookup exists. No CNIC number is collected.
 */
export async function submitIdentity(user: SessionUser, form: FormData): Promise<void> {
  if (!identityUploadEnabled())
    throw new AppError("Identity upload is disabled: secure private storage isn't configured for this deployment.");
  await rateLimit(`identity:${user.id}`, 6, 86400);

  if (!(await isPostgresAvailable())) {
    const wp = store.getWorkerProfile(user.id);
    if (!wp) throw new AppError("Create your worker profile first.");
    if (wp.identity_status === "verified") throw new AppError("Your identity review is already complete.");
    const front = form.get("cnic_front") as File | null, back = form.get("cnic_back") as File | null;
    if (!front?.size || !back?.size) throw new AppError("Please add both the front and back photos.");
    const realWp = store.workerProfiles.get(user.id);
    if (realWp) {
      realWp.identity_status = "pending_review";
      realWp.updated_at = new Date();
    }
    store.audit(user.id, "identity.submitted", "user", user.id);
    return;
  }

  const wp = await one<{ identity_status: string }>("SELECT identity_status::text FROM worker_profiles WHERE user_id=$1", [user.id]);
  if (!wp) throw new AppError("Create your provider profile first.");
  if (wp.identity_status === "verified") throw new AppError("Your identity review is already complete.");
  const front = form.get("cnic_front") as File | null;
  const back = form.get("cnic_back") as File | null;
  const selfie = form.get("selfie_with_cnic") as File | null;
  if (!front?.size || !back?.size) throw new AppError("Please add both the front and back CNIC photos.");
  const stored = [
    { type: "cnic_front", ...(await putPrivate("identity", Buffer.from(await front.arrayBuffer()), 2_500_000)) },
    { type: "cnic_back", ...(await putPrivate("identity", Buffer.from(await back.arrayBuffer()), 2_500_000)) },
  ];
  if (selfie?.size) {
    stored.push({
      type: "selfie_with_cnic",
      ...(await putPrivate("identity", Buffer.from(await selfie.arrayBuffer()), 2_500_000)),
    });
  }
  let old: { id: string; storage_key: string }[] = [];
  try {
    old = await tx(async (c) => {
      const prev = await q<{ id: string; storage_key: string }>(
        "SELECT id, storage_key FROM identity_documents WHERE user_id=$1 AND deleted_at IS NULL AND storage_key IS NOT NULL", [user.id], c);
      await q("UPDATE identity_documents SET storage_key=NULL, deleted_at=now() WHERE user_id=$1 AND deleted_at IS NULL", [user.id], c);
      for (const s of stored)
        await q("INSERT INTO identity_documents (user_id, storage_key, document_type, mime_type) VALUES ($1,$2,$3,$4)", [user.id, s.key, s.type, s.mime], c);
      await q("UPDATE worker_profiles SET identity_status='pending_review', updated_at=now() WHERE user_id=$1", [user.id], c);
      await audit(user.id, "identity.submitted", "user", user.id, {}, c);
      return prev;
    });
  } catch (err) {
    // Ensure raw CNIC files are never orphaned in storage without DB retention tracking
    for (const s of stored) await deletePrivate(s.key).catch(() => undefined);
    throw err;
  }
  for (const o of old) await deletePrivate(o.storage_key); // superseded uploads are securely removed
}

export async function updateNotificationPrefs(user: SessionUser, inApp: boolean, whatsapp = false, push = true) {
  if (!(await isPostgresAvailable())) {
    store.notificationPrefs.set(user.id, { in_app: inApp, whatsapp, push });
    return;
  }
  await q("UPDATE users SET notification_prefs = $2::jsonb WHERE id=$1", [
    user.id,
    JSON.stringify({ in_app: inApp, whatsapp, push, sms: false }),
  ]);
}

export async function getNotificationPrefs(user: SessionUser): Promise<{ in_app: boolean; whatsapp: boolean }> {
  if (!(await isPostgresAvailable())) {
    const p = store.notificationPrefs.get(user.id);
    return {
      in_app: p ? p.in_app !== false : true,
      whatsapp: p?.whatsapp === true,
    };
  }
  const row = await one<{ notification_prefs: { in_app?: boolean; whatsapp?: boolean } | null }>(
    "SELECT notification_prefs FROM users WHERE id=$1",
    [user.id],
  );
  return {
    in_app: row?.notification_prefs?.in_app !== false,
    whatsapp: row?.notification_prefs?.whatsapp === true,
  };
}

export async function getMobileNotificationPrefs(user: SessionUser): Promise<{ in_app: boolean; whatsapp: boolean; push: boolean }> {
  if (!(await isPostgresAvailable())) {
    const p = store.notificationPrefs.get(user.id);
    return {
      in_app: p ? p.in_app !== false : true,
      whatsapp: p?.whatsapp === true,
      push: p ? p.push !== false : true,
    };
  }
  const row = await one<{ notification_prefs: { in_app?: boolean; whatsapp?: boolean; push?: boolean } | null }>(
    "SELECT notification_prefs FROM users WHERE id=$1",
    [user.id],
  );
  return {
    in_app: row?.notification_prefs?.in_app !== false,
    whatsapp: row?.notification_prefs?.whatsapp === true,
    push: row?.notification_prefs?.push !== false,
  };
}

export async function updateDisplayName(user: SessionUser, name: string, asCustomer = true) {
  const n = name.replace(/\s+/g, " ").trim();
  if (n.length < 2 || n.length > 60) throw new AppError("Name must be 2–60 characters.");
  if (!(await isPostgresAvailable())) {
    const u = store.users.get(user.id);
    if (u) {
      u.display_name = n;
      u.is_customer = asCustomer;
      u.updated_at = new Date();
    }
    return;
  }
  await q("UPDATE users SET display_name=$2, is_customer=$3, updated_at=now() WHERE id=$1", [user.id, n, asCustomer]);
}

export async function submitAppeal(user: SessionUser, message: string) {
  await rateLimit(`appeal:${user.id}`, 3, 86400);
  const m = message.trim();
  if (m.length < 10 || m.length > 1500) throw new AppError("Please write 10–1500 characters.");
  if (!(await isPostgresAvailable())) {
    store.submitAppeal(user.id, m);
    return;
  }
  await q("INSERT INTO appeals (user_id, message) VALUES ($1,$2)", [user.id, m]);
  await audit(user.id, "appeal.submitted", "user", user.id);
}

/**
 * Account deletion = anonymisation. Blocked while a booking is active. Removes phone, name,
 * identity documents, photos and exact addresses. Bookings/reviews/audit rows are retained with
 * no personal identifiers (operators may need them for disputes and legal obligations).
 */
export async function deleteAccount(user: SessionUser): Promise<{ ok: boolean; message: string }> {
  if (!(await isPostgresAvailable())) {
    const res = store.deleteAccount(user.id);
    if (!res.ok) return res;
    await logout();
    return res;
  }

  const active = await one(
    `SELECT 1 FROM bookings WHERE (customer_id=$1 OR worker_id=$1) AND status IN ('awarded','in_progress','completion_requested','disputed')`, [user.id]);
  if (active) {
    await q("INSERT INTO deletion_requests (user_id, status) VALUES ($1,'blocked_active_booking')", [user.id]);
    return { ok: false, message: "You have an active booking. Finish or cancel it first, then request deletion again." };
  }
  const files = await tx(async (c) => {
    const keys: string[] = [];
    for (const r of await q<{ k: string }>("SELECT storage_key k FROM identity_documents WHERE user_id=$1 AND storage_key IS NOT NULL", [user.id], c)) keys.push(r.k);
    for (const r of await q<{ k: string }>("SELECT storage_key k FROM worker_photos WHERE user_id=$1", [user.id], c)) keys.push(r.k);
    for (const r of await q<{ k: string }>("SELECT storage_key k FROM job_photos WHERE owner_id=$1", [user.id], c)) keys.push(r.k);
    await q("UPDATE identity_documents SET storage_key=NULL, deleted_at=now() WHERE user_id=$1 AND deleted_at IS NULL", [user.id], c);
    await q("DELETE FROM worker_photos WHERE user_id=$1", [user.id], c);
    await q("DELETE FROM job_photos WHERE owner_id=$1", [user.id], c);
    await q("DELETE FROM job_private WHERE job_id IN (SELECT id FROM jobs WHERE customer_id=$1)", [user.id], c);
    await q("UPDATE jobs SET status='cancelled', updated_at=now() WHERE customer_id=$1 AND status IN ('draft','open')", [user.id], c);
    await q("UPDATE bids SET status='withdrawn' WHERE worker_id=$1 AND status='active'", [user.id], c);
    await q("DELETE FROM worker_areas WHERE user_id=$1", [user.id], c);
    await q("DELETE FROM worker_categories WHERE user_id=$1", [user.id], c);
    await q("UPDATE worker_profiles SET bio='', accepting_bids=false WHERE user_id=$1", [user.id], c);
    await q("DELETE FROM notifications WHERE user_id=$1", [user.id], c);
    await q("DELETE FROM sessions WHERE user_id=$1", [user.id], c);
    await q(`UPDATE users SET phone = 'deleted:' || id::text, display_name = NULL, deleted_at = now(), updated_at = now(),
             notification_prefs = '{"in_app":false,"push":false,"sms":false}' WHERE id=$1`, [user.id], c);
    await q("INSERT INTO deletion_requests (user_id, status) VALUES ($1,'completed')", [user.id], c);
    await audit(user.id, "account.deleted", "user", user.id, {}, c);
    return keys;
  });
  for (const k of files) await deletePrivate(k);
  await logout();
  return { ok: true, message: "Your account has been deleted." };
}
