import { q, one, tx, Db, isPostgresAvailable } from "./db";
import { SessionUser } from "./auth";
import { AppError, assertTransition, JobStatus, CONTACT_VISIBLE } from "./state";
import { jobSchema, editJobSchema, parseOrThrow } from "./validation";
import { emitRealtimeEvent } from "./events";
import { rateLimit } from "./ratelimit";
import { getSettings, identityStatuses } from "./settings";
import { eligibleSql, matchAndNotify, roundApproxDistanceKm } from "./matching";
import { putPrivate, deletePrivate } from "./storage";
import { parseKarachiLocal } from "./format";
import { MAX_PHOTO_BYTES, MAX_PHOTOS_PER_JOB, photoUploadEnabled, ACTIVE_CITY_SLUG } from "./config";
import { audit } from "./audit";
import { log } from "./logger";
import { store, getCategories, getAreas } from "./store";

export async function logStatus(db: Db, jobId: string, from: JobStatus | null, to: JobStatus, actorId: string | null, note?: string) {
  if (await isPostgresAvailable()) {
    await q(`INSERT INTO job_status_log (job_id, from_status, to_status, actor_id, note) VALUES ($1,$2,$3,$4,$5)`,
      [jobId, from, to, actorId, note ?? null], db);
  }
}

/** Creates a DRAFT (private to the customer). Nothing is visible to workers until publishJob(). */
export async function createDraft(user: SessionUser, form: FormData): Promise<string> {
  await rateLimit(`job_create:${user.id}`, 5, 86400);
  const raw = Object.fromEntries(
    ["categoryId","areaId","title","description","budgetMin","budgetMax","preferredAt","addressText","landmark","contactNote","lat","lng","ack","listingType","pricingModel","price","itemCondition"].map((k) => [k, form.get(k) ?? undefined]),
  );
  const v = parseOrThrow(jobSchema, { ...raw, asap: form.get("asap") === "on" || form.get("asap") === "true" || raw.listingType === "item_sale" });

  let preferred: Date | null = null;
  if (!v.asap && v.preferredAt) {
    preferred = v.preferredAt.length === 16 ? parseKarachiLocal(v.preferredAt) : new Date(v.preferredAt);
    if (!preferred || isNaN(preferred.getTime())) {
      throw new AppError("Enter a valid preferred date and time.");
    }
    if (preferred.getTime() < Date.now() - 3600_000) {
      throw new AppError("Preferred time must be in the future.");
    }
  }

  if (!(await isPostgresAvailable())) {
    const openCount = store.listCustomerJobs(user.id).filter(j => ["draft", "open"].includes(j.status)).length;
    if (openCount >= 10) throw new AppError("You have too many open jobs. Close or cancel one first.");
    const resolvedAddress =
      v.addressText && v.addressText.trim().length >= 5
        ? v.addressText.trim()
        : v.landmark
        ? `Near ${v.landmark.trim()} (Exact house details provided upon hiring)`
        : "General area selected (Exact house address provided upon hiring)";

    return store.createDraft(user.id, {
      categoryId: v.categoryId,
      areaId: v.areaId,
      title: v.title,
      description: v.description,
      budgetMin: v.budgetMin ?? undefined,
      budgetMax: v.budgetMax ?? undefined,
      asap: v.asap,
      preferredAt: preferred,
      addressText: resolvedAddress,
      contactNote: v.contactNote,
      lat: v.lat ? Number(v.lat) : undefined,
      lng: v.lng ? Number(v.lng) : undefined,
      listingType: v.listingType as any,
      pricingModel: v.pricingModel as any,
      price: v.price ?? null,
      itemCondition: v.itemCondition as any,
    });
  }

  const open = await one<{ n: number }>(`SELECT count(*)::int n FROM jobs WHERE customer_id=$1 AND status IN ('draft','open')`, [user.id]);
  if ((open?.n ?? 0) >= 10) throw new AppError("You have too many open jobs. Close or cancel one first.");

  const ok = await one(
    `SELECT 1 FROM service_categories c, service_areas a JOIN cities ci ON ci.id=a.city_id
     WHERE c.id=$1 AND c.active AND a.id=$2 AND a.active AND ci.active AND ci.slug=$3`,
    [v.categoryId, v.areaId, ACTIVE_CITY_SLUG],
  );
  if (!ok) throw new AppError("Choose an available category and a Lahore area.");

  const files = (form.getAll("photos") as File[]).filter((f) => f && f.size > 0);
  if (files.length > MAX_PHOTOS_PER_JOB) throw new AppError(`You can add up to ${MAX_PHOTOS_PER_JOB} photos.`);
  if (files.length && !photoUploadEnabled())
    throw new AppError("Photo uploads aren't enabled on this deployment. Post without photos.");
  const stored: { key: string; mime: string }[] = [];
  for (const f of files) stored.push(await putPrivate("job-photos", Buffer.from(await f.arrayBuffer()), MAX_PHOTO_BYTES));

  const s = await getSettings();
  try {
    return await tx(async (c) => {
      const j = await one<{ id: string }>(
        `INSERT INTO jobs (customer_id, category_id, area_id, title, description, budget_min, budget_max, asap, preferred_at,
                           status, match_radius_km, expires_at, listing_type, pricing_model, price, item_condition)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'draft',$10, now() + ($11 || ' days')::interval, $12, $13, $14, $15) RETURNING id`,
        [user.id, v.categoryId, v.areaId, v.title, v.description, v.budgetMin, v.budgetMax, v.asap, preferred, s.matchRadiusKm, String(s.jobExpiryDays), v.listingType, v.pricingModel, v.price, v.itemCondition || null],
        c,
      );
      const id = j!.id;
      const hasPin = v.lat && v.lng;
      const resolvedAddress =
        v.addressText && v.addressText.trim().length >= 5
          ? v.addressText.trim()
          : v.landmark
          ? `Near ${v.landmark.trim()} (Exact house details provided upon hiring)`
          : "General area selected (Exact house address provided upon hiring)";

      await q(
        `INSERT INTO job_private (job_id, address_text, contact_note, precise_point)
         VALUES ($1,$2,$3, CASE WHEN $4::float8 IS NULL THEN NULL ELSE ST_SetSRID(ST_MakePoint($5::float8,$4::float8),4326)::geography END)`,
        [id, resolvedAddress, v.contactNote || null, hasPin ? Number(v.lat) : null, hasPin ? Number(v.lng) : null],
        c,
      );
      for (const p of stored)
        await q(`INSERT INTO job_photos (job_id, owner_id, storage_key, mime_type) VALUES ($1,$2,$3,$4)`, [id, user.id, p.key, p.mime], c);
      await logStatus(c, id, null, "draft", user.id);
      await audit(user.id, "job.draft_created", "job", id, { photos: stored.length }, c);
      return id;
    });
  } catch (err) {
    // Clean up any files written to storage before the failed transaction so nothing is orphaned
    for (const p of stored) await deletePrivate(p.key).catch(() => undefined);
    throw err;
  }
}

export async function publishJob(user: SessionUser, jobId: string): Promise<void> {
  if (!(await isPostgresAvailable())) {
    store.publishJob(user.id, jobId);
    return;
  }
  const listingType = await tx(async (c) => {
    const j = await one<{ status: JobStatus; listing_type: string | null }>(
      `SELECT status, listing_type::text AS listing_type FROM jobs WHERE id=$1 AND customer_id=$2 FOR UPDATE`,
      [jobId, user.id],
      c,
    );
    if (!j) throw new AppError("Job not found.", "not_found");
    assertTransition(j.status, "open", "customer");
    const s = await getSettings();
    await q(`UPDATE jobs SET status='open', published_at=now(), expires_at = now() + ($2 || ' days')::interval, updated_at=now() WHERE id=$1`,
      [jobId, String(s.jobExpiryDays)], c);
    await logStatus(c, jobId, j.status, "open", user.id);
    await audit(user.id, "job.published", "job", jobId, {}, c);
    return j.listing_type;
  });
  if (listingType !== "service_offer") {
    await matchAndNotify(jobId);
  }
}

export async function createAndPublishJob(user: SessionUser, form: FormData): Promise<string> {
  const jobId = await createDraft(user, form);
  await publishJob(user, jobId);
  return jobId;
}

export async function cancelJob(user: SessionUser, jobId: string): Promise<void> {
  if (!(await isPostgresAvailable())) {
    store.cancelJob(user.id, jobId);
    return;
  }
  await tx(async (c) => {
    const j = await one<{ status: JobStatus }>(`SELECT status FROM jobs WHERE id=$1 AND customer_id=$2 FOR UPDATE`, [jobId, user.id], c);
    if (!j) throw new AppError("Job not found.", "not_found");
    if (!["draft", "open"].includes(j.status)) {
      throw new AppError("This job already has an active booking. Cancel the booking instead.");
    }
    assertTransition(j.status, "cancelled", "customer");
    await q(`UPDATE jobs SET status='cancelled', updated_at=now() WHERE id=$1`, [jobId], c);
    await q(`UPDATE bids SET status='rejected', updated_at=now() WHERE job_id=$1 AND status='active'`, [jobId], c);
    await logStatus(c, jobId, j.status, "cancelled", user.id);
  });
  emitRealtimeEvent({ type: "job", jobId });
}

/** Allows the customer to refine title, description, or budget while the job is still draft/open. */
export async function updateOpenJob(user: SessionUser, jobId: string, form: FormData): Promise<void> {
  await rateLimit(`job_edit:${user.id}`, 20, 3600);
  const v = parseOrThrow(editJobSchema, {
    title: form.get("title") ?? undefined,
    description: form.get("description") ?? undefined,
    budgetMin: form.get("budgetMin") ?? undefined,
    budgetMax: form.get("budgetMax") ?? undefined,
  });

  if (!(await isPostgresAvailable())) {
    store.updateOpenJob(user.id, jobId, v);
    return;
  }

  await tx(async (c) => {
    const j = await one<{ status: JobStatus }>(
      `SELECT status FROM jobs WHERE id=$1 AND customer_id=$2 FOR UPDATE`,
      [jobId, user.id],
      c,
    );
    if (!j) throw new AppError("Job not found.", "not_found");
    if (!["draft", "open"].includes(j.status)) {
      throw new AppError("You can only edit a request before hiring a technician.");
    }
    await q(
      `UPDATE jobs SET title=$2, description=$3, budget_min=$4, budget_max=$5, updated_at=now() WHERE id=$1`,
      [jobId, v.title, v.description, v.budgetMin, v.budgetMax],
      c,
    );
    await audit(user.id, "job.updated", "job", jobId, {}, c);
  });
  emitRealtimeEvent({ type: "job", jobId });
}

export type JobSearchResult = {
  items: PublicJob[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
};

/** Server-side filtered and paginated public job discovery (never leaks private addresses or bids). */
export async function searchPublicJobs(filters: {
  q?: string;
  category?: string;
  area?: string;
  listingType?: string;
  limit?: number;
  offset?: number;
}): Promise<JobSearchResult> {
  const limit = Math.min(Math.max(1, Number(filters.limit) || 24), 50);
  const offset = Math.max(0, Number(filters.offset) || 0);

  if (!(await isPostgresAvailable())) {
    return store.searchPublicJobs({ ...filters, limit, offset });
  }

  const conds: string[] = ["j.status='open'", "j.hidden_at IS NULL", "j.expires_at > now()"];
  const params: unknown[] = [];

  const qStr = (filters.q || "").trim();
  if (qStr) {
    params.push(`%${qStr}%`);
    const pLike = `$${params.length}`;
    params.push(qStr);
    const pTs = `$${params.length}`;
    conds.push(
      `(j.title ILIKE ${pLike} OR j.description ILIKE ${pLike} OR c.name ILIKE ${pLike} OR a.name ILIKE ${pLike} OR to_tsvector('simple', coalesce(j.title,'') || ' ' || coalesce(j.description,'')) @@ plainto_tsquery('simple', ${pTs}))`,
    );
  }
  const catStr = (filters.category || "").trim();
  if (catStr && catStr.toLowerCase() !== "all") {
    params.push(catStr);
    const pCat = `$${params.length}`;
    conds.push(`(lower(c.slug) = lower(${pCat}) OR lower(c.name) = lower(${pCat}) OR c.id::text = ${pCat})`);
  }
  const areaStr = (filters.area || "").trim();
  if (areaStr && areaStr.toLowerCase() !== "all") {
    params.push(areaStr);
    const pArea = `$${params.length}`;
    conds.push(`(lower(a.name) = lower(${pArea}) OR a.id::text = ${pArea})`);
  }
  const ltStr = (filters.listingType || "").trim();
  if (ltStr && ltStr.toLowerCase() !== "all") {
    params.push(ltStr);
    const pLt = `$${params.length}`;
    conds.push(`j.listing_type::text = ${pLt}`);
  }

  const where = conds.join(" AND ");
  const countRow = await one<{ n: number }>(
    `SELECT count(*)::int AS n
     FROM jobs j JOIN service_categories c ON c.id=j.category_id JOIN service_areas a ON a.id=j.area_id
     WHERE ${where}`,
    params,
  );
  const total = countRow?.n ?? 0;

  params.push(limit, offset);
  const items = await q<PublicJob>(
    `SELECT ${PUBLIC_COLS},
       (SELECT count(*)::int FROM bids b WHERE b.job_id=j.id AND b.status IN ('active','accepted')) AS bid_count,
       NULL::int AS min_bid,
       NULL::int AS max_bid,
       NULL::text AS my_bid_status
     FROM jobs j JOIN service_categories c ON c.id=j.category_id JOIN service_areas a ON a.id=j.area_id
     WHERE ${where}
     ORDER BY j.created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );

  return { items, total, limit, offset, hasMore: offset + items.length < total };
}

export type PublicJob = {
  id: string; title: string; description: string; category: string; area: string; status: JobStatus;
  budget_min: number | null; budget_max: number | null; asap: boolean; preferred_at: Date | null;
  created_at: Date; expires_at: Date; bid_count: number;
  min_bid?: number | null; max_bid?: number | null;
  /** Anonymous lowest active quote visible ONLY to eligible bidders once >= 2 quotes exist. Never exposed on public feeds. */
  market_lowest_bid?: number | null;
  /** Privacy-safe rounded approximate distance (km) from the eligible provider's nearest Lahore area. */
  approx_distance_km?: number | null;
  my_bid_status: string | null;
  is_demo?: boolean;
  listing_type?: string | null;
  pricing_model?: string | null;
  price?: number | null;
  item_condition?: string | null;
};

/** Columns safe to show a bidder: NO job_private columns, ever. */
const PUBLIC_COLS = `j.id, j.title, j.description, c.name AS category, a.name AS area, j.status,
  j.budget_min, j.budget_max, j.asap, j.preferred_at, j.created_at, j.expires_at, j.is_demo,
  j.listing_type, j.pricing_model, j.price, j.item_condition`;

/** Safe discovery list for guests and landing page: approximate areas only, NO private details, NO bids */
export async function browsePublicJobs(): Promise<PublicJob[]> {
  if (!(await isPostgresAvailable())) {
    return store.getPublicJobs().map(j => ({ ...j, my_bid_status: null }));
  }
  return q<PublicJob>(
    `SELECT ${PUBLIC_COLS},
       (SELECT count(*)::int FROM bids b WHERE b.job_id=j.id AND b.status IN ('active','accepted')) AS bid_count,
       NULL::int AS min_bid,
       NULL::int AS max_bid,
       NULL::text AS my_bid_status
     FROM jobs j JOIN service_categories c ON c.id=j.category_id JOIN service_areas a ON a.id=j.area_id
     WHERE j.status='open' AND j.hidden_at IS NULL AND j.expires_at > now()
     ORDER BY j.created_at DESC LIMIT 50`,
  );
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isValidUuid(v: string): boolean {
  return UUID_RE.test(v);
}

/** Fetch a single public job by ID if open and not hidden/expired. Safe for guests and search engines. */
export async function getPublicJob(jobId: string): Promise<PublicJob | null> {
  if (!(await isPostgresAvailable())) {
    const sj = store.jobs.get(jobId);
    if (!sj || sj.status !== "open" || sj.hidden_at || sj.expires_at < new Date()) return null;
    const pj = store.getPublicJobs().find((j) => j.id === jobId);
    return pj ? { ...pj, my_bid_status: null } : null;
  }
  if (!isValidUuid(jobId)) return null;
  return one<PublicJob>(
    `SELECT ${PUBLIC_COLS},
       (SELECT count(*)::int FROM bids b WHERE b.job_id=j.id AND b.status IN ('active','accepted')) AS bid_count,
       NULL::int AS min_bid,
       NULL::int AS max_bid,
       NULL::text AS my_bid_status
     FROM jobs j
     JOIN service_categories c ON c.id=j.category_id
     JOIN service_areas a ON a.id=j.area_id
     WHERE j.id=$1 AND j.status='open' AND j.hidden_at IS NULL AND j.expires_at > now()`,
    [jobId],
  );
}

export async function browseJobsForWorker(user: SessionUser): Promise<PublicJob[]> {
  if (!(await isPostgresAvailable())) {
    return store.browseJobsForWorker(user.id);
  }
  const s = await getSettings();
  const rows = await q<PublicJob & { raw_distance_km: number | null }>(
    `SELECT ${PUBLIC_COLS},
       (SELECT count(*)::int FROM bids b WHERE b.job_id=j.id AND b.status IN ('active','accepted')) AS bid_count,
       (SELECT CASE WHEN count(*) >= 2 THEN min(b.amount)::int ELSE NULL END
          FROM bids b WHERE b.job_id=j.id AND b.status='active' AND b.hidden_at IS NULL) AS market_lowest_bid,
       (SELECT MIN(ST_Distance(sa.centroid, COALESCE(jp.precise_point, a.centroid)) / 1000.0)
          FROM worker_areas wa JOIN service_areas sa ON sa.id=wa.area_id
          LEFT JOIN job_private jp ON jp.job_id=j.id
          WHERE wa.user_id=$1) AS raw_distance_km,
       (SELECT b.status::text FROM bids b WHERE b.job_id=j.id AND b.worker_id=$1 ORDER BY b.created_at DESC LIMIT 1) AS my_bid_status
     FROM jobs j JOIN service_categories c ON c.id=j.category_id JOIN service_areas a ON a.id=j.area_id
     WHERE j.status='open' AND j.hidden_at IS NULL AND j.expires_at > now() AND j.customer_id <> $1
       AND ${eligibleSql("$1::uuid", "$2")}
     ORDER BY j.created_at DESC LIMIT 50`,
    [user.id, identityStatuses(s.identityPolicy)],
  );
  return rows.map(({ raw_distance_km, ...rest }) => ({
    ...rest,
    approx_distance_km: roundApproxDistanceKm(raw_distance_km),
  }));
}

/** Authorisation for bidders: returns the public job only if this worker is eligible. */
export async function getEligibleJob(user: SessionUser, jobId: string): Promise<PublicJob | null> {
  if (!(await isPostgresAvailable())) {
    return store.getEligibleJob(user.id, jobId);
  }
  if (!isValidUuid(jobId)) return null;
  const s = await getSettings();
  const row = await one<PublicJob & { raw_distance_km: number | null }>(
    `SELECT ${PUBLIC_COLS},
       (SELECT count(*)::int FROM bids b WHERE b.job_id=j.id AND b.status IN ('active','accepted')) AS bid_count,
       (SELECT CASE WHEN count(*) >= 2 THEN min(b.amount)::int ELSE NULL END
          FROM bids b WHERE b.job_id=j.id AND b.status='active' AND b.hidden_at IS NULL) AS market_lowest_bid,
       (SELECT MIN(ST_Distance(sa.centroid, COALESCE(jp.precise_point, a.centroid)) / 1000.0)
          FROM worker_areas wa JOIN service_areas sa ON sa.id=wa.area_id
          LEFT JOIN job_private jp ON jp.job_id=j.id
          WHERE wa.user_id=$1) AS raw_distance_km,
       (SELECT b.status::text FROM bids b WHERE b.job_id=j.id AND b.worker_id=$1 ORDER BY b.created_at DESC LIMIT 1) AS my_bid_status
     FROM jobs j JOIN service_categories c ON c.id=j.category_id JOIN service_areas a ON a.id=j.area_id
     WHERE j.id=$3 AND j.hidden_at IS NULL AND j.customer_id <> $1 AND j.status='open'
       AND ${eligibleSql("$1::uuid", "$2")}`,
    [user.id, identityStatuses(s.identityPolicy), jobId],
  );
  if (!row) return null;
  const { raw_distance_km, ...rest } = row;
  return {
    ...rest,
    approx_distance_km: roundApproxDistanceKm(raw_distance_km),
  };
}

export type CustomerJob = PublicJob & { customer_id: string; hidden_at: Date | null; photo_ids: string[] };

export async function getCustomerJob(user: SessionUser, jobId: string): Promise<CustomerJob | null> {
  if (!(await isPostgresAvailable())) {
    return store.getCustomerJob(user.id, jobId);
  }
  if (!isValidUuid(jobId)) return null;
  return one<CustomerJob>(
    `SELECT ${PUBLIC_COLS}, j.customer_id, j.hidden_at,
       (SELECT count(*)::int FROM bids b WHERE b.job_id=j.id AND b.status IN ('active','accepted')) AS bid_count,
       NULL::text AS my_bid_status,
       COALESCE((SELECT array_agg(p.id::text ORDER BY p.created_at) FROM job_photos p WHERE p.job_id=j.id), '{}') AS photo_ids
     FROM jobs j JOIN service_categories c ON c.id=j.category_id JOIN service_areas a ON a.id=j.area_id
     WHERE j.id=$1 AND j.customer_id=$2`,
    [jobId, user.id],
  );
}

export async function listCustomerJobs(user: SessionUser) {
  if (!(await isPostgresAvailable())) {
    return store.listCustomerJobs(user.id);
  }
  return q<PublicJob>(
    `SELECT ${PUBLIC_COLS},
       (SELECT count(*)::int FROM bids b WHERE b.job_id=j.id AND b.status IN ('active','accepted')) AS bid_count, NULL::text AS my_bid_status
     FROM jobs j JOIN service_categories c ON c.id=j.category_id JOIN service_areas a ON a.id=j.area_id
     WHERE j.customer_id=$1 ORDER BY j.created_at DESC LIMIT 100`,
    [user.id],
  );
}

export type PrivateDetails = {
  address_text: string;
  contact_note: string | null;
  customer_phone: string;
  customer_name: string | null;
  worker_phone: string;
  worker_name: string | null;
  lat: number | null;
  lng: number | null;
};

/**
 * Exact address + counterpart contact details. Allowed ONLY for the customer or the single selected worker
 * of a booking whose status is in CONTACT_VISIBLE. Everyone else (incl. admins) gets null.
 */
export async function getPrivateDetails(user: SessionUser, jobId: string): Promise<PrivateDetails | null> {
  if (!(await isPostgresAvailable())) {
    return store.getPrivateDetails(user.id, jobId);
  }
  if (!isValidUuid(jobId)) return null;
  const row = await one<PrivateDetails & { status: JobStatus }>(
    `SELECT p.address_text, p.contact_note,
            cu.phone AS customer_phone, cu.display_name AS customer_name,
            wu.phone AS worker_phone, wu.display_name AS worker_name,
            ST_Y(p.precise_point::geometry) AS lat, ST_X(p.precise_point::geometry) AS lng, b.status
     FROM bookings b
     JOIN job_private p ON p.job_id=b.job_id
     JOIN users cu ON cu.id=b.customer_id
     JOIN users wu ON wu.id=b.worker_id
     WHERE b.job_id=$1 AND (b.customer_id=$2 OR b.worker_id=$2)`,
    [jobId, user.id],
  );
  if (!row || !CONTACT_VISIBLE.includes(row.status)) return null;
  const { status: _s, ...d } = row;
  void _s;
  log.info("private_details_viewed", { jobId, viewer: user.id });
  return d;
}

const REF_DATA_TTL_MS = 300_000;
const gRef = globalThis as unknown as {
  __kaamRefCache?: {
    data: {
      categories: { id: number; name: string; slug: string; name_ur?: string; typical_min_pkr?: number | null; typical_max_pkr?: number | null }[];
      areas: { id: number; name: string; name_ur?: string; lat: number; lng: number }[];
    };
    expiresAt: number;
  };
};

export async function categoriesAndAreas() {
  if (!(await isPostgresAvailable())) {
    return {
      categories: getCategories().map(c => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        name_ur: c.name_ur,
        typical_min_pkr: c.typical_min_pkr,
        typical_max_pkr: c.typical_max_pkr,
      })),
      areas: getAreas().map(a => ({ id: a.id, name: a.name, name_ur: a.name_ur, lat: a.lat, lng: a.lng })),
    };
  }
  const cached = gRef.__kaamRefCache;
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }
  const [categories, areas] = await Promise.all([
    q<{ id: number; name: string; slug: string; name_ur?: string; typical_min_pkr?: number | null; typical_max_pkr?: number | null }>(
      `SELECT id, name, slug, name_ur, typical_min_pkr, typical_max_pkr FROM service_categories WHERE active ORDER BY sort_order, name`,
    ),
    q<{ id: number; name: string; name_ur?: string; lat: number; lng: number }>(
      `SELECT a.id, a.name, a.name_ur, ST_Y(a.centroid::geometry) AS lat, ST_X(a.centroid::geometry) AS lng
       FROM service_areas a JOIN cities c ON c.id=a.city_id WHERE a.active AND c.active AND c.slug=$1 ORDER BY a.name`,
      [ACTIVE_CITY_SLUG],
    ),
  ]);
  const data = { categories, areas };
  gRef.__kaamRefCache = { data, expiresAt: Date.now() + REF_DATA_TTL_MS };
  return data;
}
