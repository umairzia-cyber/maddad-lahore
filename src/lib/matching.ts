import { q, one, Db } from "./db";
import { getSettings, identityStatuses } from "./settings";
import { notify, deliverExternalNotification } from "./notify";
import { emitRealtimeEvent } from "./events";
import { log } from "./logger";

/**
 * Lahore-calibrated radius expansion stages (km added to base 6 km radius).
 * Stage 0: 6 km -> Stage 1: 10 km (+4) -> Stage 2: 15 km (+9) -> Stage 3: 30 km (All Lahore, +24).
 */
const STAGE_RADII_ADD = [0, 4, 9, 24];
export const MAX_STAGE = STAGE_RADII_ADD.length - 1;

/**
 * Privacy-safe approximate distance rounding (never returns sub-km precision that could
 * trilaterate a customer's street address).
 */
export function roundApproxDistanceKm(rawKm: number | null | undefined): number | null {
  if (rawKm == null || !isFinite(rawKm) || rawKm < 0) return null;
  if (rawKm <= 2) return 2;
  return Math.round(rawKm);
}

/**
 * SQL predicate: provider (param $W) may SEE a request (alias j). Public data only is selected by
 * callers. Distance uses the private pin server-side but never returns it.
 * - Strictly excludes `service_offer` (only `service_request` and `job_opportunity` enter provider bidding).
 * - Account must be active; category offered; area served or within the job's radius;
 *   not currently snoozed (`paused_until IS NULL OR paused_until <= now()`);
 *   identity status allowed by policy (param $P is a text[]).
 */
export const eligibleSql = (w: string, p: string) => `
  COALESCE(j.listing_type::text, 'service_request') <> 'service_offer'
  AND EXISTS (SELECT 1 FROM users wu JOIN worker_profiles wp ON wp.user_id = wu.id
          WHERE wu.id = ${w} AND wu.deleted_at IS NULL AND wu.account_status = 'active'
            AND wp.identity_status::text = ANY(${p}::text[])
            AND (wp.paused_until IS NULL OR wp.paused_until <= now()))
  AND EXISTS (SELECT 1 FROM worker_categories wc WHERE wc.user_id = ${w} AND wc.category_id = j.category_id)
  AND EXISTS (
    SELECT 1 FROM worker_areas wa
    JOIN service_areas sa ON sa.id = wa.area_id
    JOIN service_areas ja ON ja.id = j.area_id
    LEFT JOIN job_private jp ON jp.job_id = j.id
    WHERE wa.user_id = ${w}
      AND (wa.area_id = j.area_id
           OR ST_DWithin(sa.centroid, COALESCE(jp.precise_point, ja.centroid), j.match_radius_km * 1000)))
`;

/**
 * Notify newly eligible providers (active & not paused) of an open service request in a single bulk CTE round-trip.
 * Skips `service_offer` ads (which are client-facing classifieds, not provider bidding requests).
 * Each provider is notified at most once per listing.
 */
export async function matchAndNotify(jobId: string, db?: Db): Promise<number> {
  const s = await getSettings();
  const job = await one<{ category: string; area: string; stage: number; radius: string; customer_id: string; listing_type: string | null }>(
    `SELECT c.name AS category, a.name AS area, j.match_stage AS stage, j.match_radius_km::text AS radius,
            j.customer_id, j.listing_type::text AS listing_type
     FROM jobs j JOIN service_categories c ON c.id=j.category_id JOIN service_areas a ON a.id=j.area_id
     WHERE j.id=$1 AND j.status='open' AND j.hidden_at IS NULL`,
    [jobId],
    db,
  );
  if (!job || job.listing_type === "service_offer") return 0;

  // Only category + public area: no title/description (customer free text) and nothing private.
  const title = `New ${job.category} request in ${job.area}`;
  const body = `Someone near ${job.area} is looking for ${job.category}. Open the request to send your quote.`;

  const inserted = await q<{ worker_id: string }>(
    `WITH eligible AS (
       SELECT wu.id AS worker_id,
              ((wu.notification_prefs->>'in_app')::boolean IS NOT FALSE) AS want_in_app
       FROM users wu
       JOIN worker_profiles wp ON wp.user_id = wu.id
       JOIN jobs j ON j.id = $1
       WHERE wp.accepting_bids AND (wp.paused_until IS NULL OR wp.paused_until <= now())
         AND wu.id <> j.customer_id AND ${eligibleSql("wu.id", "$2")}
     ),
     ins_match AS (
       INSERT INTO match_events (job_id, worker_id, stage, radius_km)
       SELECT $1, e.worker_id, $3, $4::numeric FROM eligible e
       ON CONFLICT (job_id, worker_id) DO NOTHING
       RETURNING worker_id
     ),
     ins_notif AS (
       INSERT INTO notifications (user_id, type, title, body, ref_type, ref_id)
       SELECT im.worker_id, 'job_match', $5, $6, 'job', $1
       FROM ins_match im
       JOIN eligible e ON e.worker_id = im.worker_id
       WHERE e.want_in_app
       RETURNING user_id
     )
     SELECT worker_id FROM ins_match`,
    [jobId, identityStatuses(s.identityPolicy), job.stage, job.radius, title, body],
    db,
  );

  for (const row of inserted) {
    emitRealtimeEvent({ type: "notification", userId: row.worker_id, jobId });
    void deliverExternalNotification(row.worker_id, title, body, {
      templateParams: [job.category, job.area],
      jobId,
    }).catch(() => undefined);
  }

  log.info("job_matched", { jobId, stage: job.stage, notified: inserted.length });
  return inserted.length;
}

/** Widen the matching radius by one stage, notify newly eligible providers, and reassure the client. */
export async function expandJob(jobId: string, db?: Db): Promise<boolean> {
  const s = await getSettings();
  const j = await one<{ match_stage: number; customer_id: string; title: string; listing_type: string | null }>(
    "SELECT match_stage, customer_id, title, listing_type::text AS listing_type FROM jobs WHERE id=$1 AND status='open'",
    [jobId],
    db,
  );
  if (!j || j.listing_type === "service_offer" || j.match_stage >= MAX_STAGE) return false;
  const next = j.match_stage + 1;
  const nextRadius = s.matchRadiusKm + STAGE_RADII_ADD[next];
  const radiusLabel = next >= MAX_STAGE ? "all of Lahore" : `${nextRadius} km`;
  await q(
    `UPDATE jobs SET match_stage=$2, match_radius_km=$3, last_expanded_at=now(), updated_at=now() WHERE id=$1`,
    [jobId, next, nextRadius],
    db,
  );
  const newlyMatched = await matchAndNotify(jobId, db);
  await notify(
    j.customer_id,
    "job_expanded",
    "We expanded your search radius",
    newlyMatched > 0
      ? `We widened your request to ${radiusLabel} and alerted ${newlyMatched} additional nearby provider${newlyMatched === 1 ? "" : "s"} for "${j.title}".`
      : `We widened your search to ${radiusLabel} to reach more nearby providers for "${j.title}".`,
    { type: "job", id: jobId },
    db,
  );
  return true;
}

export function baseRadius(s: { matchRadiusKm: number }) {
  return s.matchRadiusKm;
}
