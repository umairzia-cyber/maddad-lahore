import { q, isPostgresAvailable } from "./db";
import { getSettings } from "./settings";
import { expandJob } from "./matching";
import { purgeIdentityDocuments } from "./admin";
import { log } from "./logger";

/**
 * Periodic maintenance (run every ~15 min via `npm run maintenance` or GET /api/cron/maintenance):
 *  1. expire open jobs past expires_at (and expire their active bids)
 *  2. widen matching in stages for jobs with too few bids (never auto-selects anyone)
 *  3. purge identity documents past retention
 */
export async function runMaintenance() {
  if (!(await isPostgresAvailable())) {
    const skipped = { skipped: true, reason: "postgres_unavailable", expired: 0, expanded: 0, purged: 0, sessionsPurged: 0 };
    log.warn("maintenance_skipped", skipped);
    return skipped;
  }
  const s = await getSettings();
  const expired = await q<{ id: string }>(
    `UPDATE jobs SET status='expired', updated_at=now() WHERE status='open' AND expires_at <= now() RETURNING id`);
  for (const j of expired) {
    await q(`UPDATE bids SET status='expired', updated_at=now() WHERE job_id=$1 AND status='active'`, [j.id]);
    await q(`INSERT INTO job_status_log (job_id, from_status, to_status, note) VALUES ($1,'open','expired','system: expiry')`, [j.id]);
  }
  // Urgency-aware radius expansion:
  // - Urgent/ASAP jobs expand faster (default every 20 mins: 6 km -> 10 km -> 15 km -> All Lahore)
  // - Scheduled/Flexible jobs expand every expandAfterHours (default 2 hours)
  // - Skips service_offer ads (client-facing listings, not provider bidding requests)
  const lowBid = await q<{ id: string }>(
    `SELECT j.id FROM jobs j
     WHERE j.status='open' AND j.hidden_at IS NULL
       AND COALESCE(j.listing_type::text, 'service_request') <> 'service_offer'
       AND (
         (j.asap = true AND COALESCE(j.last_expanded_at, j.published_at) <= now() - ($1 || ' minutes')::interval)
         OR
         (j.asap = false AND COALESCE(j.last_expanded_at, j.published_at) <= now() - ($2 || ' hours')::interval)
       )
       AND (SELECT count(*) FROM bids b WHERE b.job_id=j.id AND b.status='active') < $3`,
    [String(s.expandUrgentMinutes), String(s.expandAfterHours), s.minBidsTarget]);
  let expanded = 0;
  for (const j of lowBid) if (await expandJob(j.id)) expanded++;
  const purged = await purgeIdentityDocuments();
  await q(`DELETE FROM rate_limits WHERE window_start < now() - interval '2 days'`);
  await q(`DELETE FROM otp_codes WHERE expires_at < now() - interval '1 day'`);
  const sessionsPurged = await q(`DELETE FROM sessions WHERE expires_at < now() RETURNING id`);
  const result = { expired: expired.length, expanded, purged, sessionsPurged: sessionsPurged.length };
  log.info("maintenance_done", result);
  return result;
}
