import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { getUser } from "@/lib/auth";
import { getCustomerJob, getEligibleJob, getPrivateDetails, getPublicJob, isValidUuid } from "@/lib/jobs";
import { listBidsForCustomer } from "@/lib/bids";
import { getBookingByJob, codeForCustomer } from "@/lib/bookings";
import { reviewStateForBooking } from "@/lib/reviews";
import { q, isPostgresAvailable } from "@/lib/db";
import { store } from "@/lib/store";
import { pkr, dt, budgetText, statusLabel } from "@/lib/format";
import { ActionForm, Submit } from "@/components/ActionForm";
import { PaymentNotice, Stars, IdentityBadge, DemoPill } from "@/components/ui";
import { BookingStepper } from "@/components/BookingStepper";
import { RealtimeListener } from "@/components/RealtimeListener";
import { JobEditDrawer, JobChatTrigger, QuickBidForm } from "@/components/JobRoomEnhancements";
import {
  acceptBidAction,
  cancelJobAction,
  withdrawBidAction,
  progressAction,
  reportProblemAction,
  reviewAction,
  reportAction,
} from "../../actions";

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const job = await getPublicJob(params.id).catch(() => null);
  if (!job) return { title: "Request Details" };
  return {
    title: `${job.title} (${job.category} in ${job.area})`,
    description: job.description.slice(0, 160),
    openGraph: {
      title: `${job.title} · Madadgaar Lahore`,
      description: `Request in ${job.area}, Lahore. Category: ${job.category}. Compare private quotes on Madadgaar.`,
    },
  };
}

export default async function JobPage({ params }: { params: { id: string } }) {
  if (!params.id || typeof params.id !== "string" || params.id.length < 3) notFound();
  if ((await isPostgresAvailable()) && !isValidUuid(params.id)) notFound();

  const cookieLocale = cookies().get("maddad_locale")?.value;
  const locale = cookieLocale === "ur" ? "ur" : "en";

  const user = await getUser();
  const jobId = params.id;

  const customerJob = user ? await getCustomerJob(user, jobId) : null;
  const isCustomer = Boolean(customerJob);

  const booking = user ? await getBookingByJob(user, jobId) : null;
  const isSelectedWorker = Boolean(booking && booking.worker_id === user?.id);

  let eligibleJob = null;
  if (!isCustomer && !isSelectedWorker && user?.is_worker) {
    eligibleJob = await getEligibleJob(user, jobId);
  }

  let adminJob = null;
  if (!isCustomer && !isSelectedWorker && !eligibleJob && user?.is_admin) {
    if (!(await isPostgresAvailable())) {
      const sj = store.jobs.get(jobId);
      if (sj) {
        adminJob = {
          id: sj.id,
          title: sj.title,
          description: sj.description,
          category: store.getPublicJobs().find((pj) => pj.id === sj.id)?.category ?? "Service",
          area: store.getPublicJobs().find((pj) => pj.id === sj.id)?.area ?? "Lahore",
          status: sj.status,
          budget_min: sj.budget_min,
          budget_max: sj.budget_max,
          asap: sj.asap,
          preferred_at: sj.preferred_at,
          created_at: sj.created_at,
          expires_at: sj.expires_at,
          customer_id: sj.customer_id,
          is_demo: sj.is_demo,
        };
      }
    } else {
      adminJob = (
        await q<{
          id: string;
          title: string;
          description: string;
          category: string;
          area: string;
          status: string;
          budget_min: number | null;
          budget_max: number | null;
          asap: boolean;
          preferred_at: Date | null;
          created_at: Date;
          expires_at: Date;
          customer_id: string;
          is_demo: boolean;
        }>(
          `SELECT j.id, j.title, j.description, c.name AS category, a.name AS area, j.status::text,
                  j.budget_min, j.budget_max, j.asap, j.preferred_at, j.created_at, j.expires_at,
                  j.customer_id, j.is_demo
           FROM jobs j
           JOIN service_categories c ON c.id=j.category_id
           JOIN service_areas a ON a.id=j.area_id
           WHERE j.id = $1`,
          [jobId],
        )
      )[0];
    }
  }

  const publicJob = !customerJob && !isSelectedWorker && !eligibleJob && !adminJob ? await getPublicJob(jobId) : null;

  if (!customerJob && !isSelectedWorker && !eligibleJob && !adminJob && !publicJob) {
    notFound();
  }

  const job = customerJob || eligibleJob || adminJob || publicJob || {
    id: booking!.job_id,
    title: booking!.title,
    description: "",
    category: "",
    area: "",
    status: booking!.status,
    budget_min: null,
    budget_max: null,
    asap: false,
    preferred_at: null,
    created_at: booking!.selected_at,
    expires_at: booking!.selected_at,
  };

  const photos = !(await isPostgresAvailable())
    ? []
    : await q<{ id: string }>(`SELECT id FROM job_photos WHERE job_id = $1 ORDER BY created_at`, [jobId]);

  const priv = user ? await getPrivateDetails(user, jobId) : null;
  const custCode = booking && user ? codeForCustomer(booking, user) : null;
  const bids = isCustomer && user && job.status === "open" ? await listBidsForCustomer(user, jobId) : [];
  const reviewState = booking && user && booking.status === "completed" ? await reviewStateForBooking(user, booking.id) : null;

  // Per-thread unread chat counts (for badges on quote cards)
  const unreadChatCounts: Record<string, number> = {};
  if (user && (isCustomer || booking)) {
    if (!(await isPostgresAvailable())) {
      Object.assign(unreadChatCounts, store.unreadChatCountsForJob(jobId, user.id));
    } else {
      const unreadRows = await q<{ thread_key: string; unread_count: number }>(
        `SELECT COALESCE(thread_worker_id::text, sender_id::text, 'general') AS thread_key,
                count(*)::int AS unread_count
         FROM listing_inquiries
         WHERE listing_id = $1 AND read_at IS NULL AND (sender_id IS NULL OR sender_id <> $2)
         GROUP BY 1`,
        [jobId, user.id],
      ).catch(() => []);
      for (const r of unreadRows) unreadChatCounts[r.thread_key] = r.unread_count;
    }
  }

  const workerExistingBid = user?.is_worker
    ? !(await isPostgresAvailable())
      ? Array.from(store.bids.values()).find(
          (b) => b.job_id === jobId && b.worker_id === user.id && ["active", "accepted"].includes(b.status),
        ) || null
      : (
          await q<{ id: string; amount: number; timing_text: string; message: string; inclusions: string; exclusions: string; status: string }>(
            `SELECT id, amount, timing_text, message, inclusions, exclusions, status::text
             FROM bids WHERE job_id = $1 AND worker_id = $2 AND status IN ('active', 'accepted')`,
            [jobId, user.id],
          )
        )[0] || null
    : null;

  const areaLabel = "area" in job && job.area ? job.area : "Lahore";

  return (
    <div style={{ maxWidth: 800, marginInline: "auto" }}>
      <RealtimeListener enabled={Boolean(user)} jobId={jobId} />

      <div className="row" style={{ marginBottom: 12, gap: 8, flexWrap: "wrap" }}>
        <h1 dir="auto" style={{ margin: 0, marginInlineEnd: "auto" }}>
          {job.title}
        </h1>
        {eligibleJob?.approx_distance_km != null && (
          <span className="pill pill-ok">
            {eligibleJob.approx_distance_km <= 2 ? "Within 2 km" : `~${eligibleJob.approx_distance_km} km away`}
          </span>
        )}
        <span className="pill pill-status">{statusLabel(job.status)}</span>
        {"is_demo" in job && job.is_demo && <DemoPill />}
      </div>

      {/* Booking Milestone Stepper + 4-Digit Completion Code */}
      {booking && (
        <div style={{ marginBottom: 16 }}>
          <BookingStepper status={booking.status} completionCode={custCode} isCustomer={isCustomer} />
        </div>
      )}

      <PaymentNotice />

      {/* Main Job Card */}
      <article className="card">
        <p className="meta">
          {"category" in job && job.category ? `${job.category} · ` : ""}
          {areaLabel}, Lahore · {job.asap ? "As soon as possible" : dt(job.preferred_at)}
        </p>

        {"description" in job && job.description && (
          <p dir="auto" style={{ whiteSpace: "pre-wrap", marginBlock: 8, color: "var(--text)" }}>
            {job.description}
          </p>
        )}

        <p style={{ margin: 0 }}>
          <strong>Budget: </strong>
          {budgetText(job.budget_min, job.budget_max)}
        </p>

        {photos.length > 0 && (
          <div>
            <strong>Job photos:</strong>
            <div className="photos" style={{ marginTop: 8 }}>
              {photos.map((p) => (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img key={p.id} src={`/files/job-photo/${p.id}`} alt="Job detail" />
              ))}
            </div>
          </div>
        )}

        <p className="hint" style={{ margin: 0 }}>
          Posted {dt(job.created_at)}
        </p>

        {isCustomer && ["draft", "open"].includes(job.status) && (
          <div>
            <JobEditDrawer
              jobId={jobId}
              title={job.title}
              description={"description" in job ? job.description : ""}
              budgetMin={job.budget_min}
              budgetMax={job.budget_max}
            />
            <div style={{ marginTop: 10 }}>
              <ActionForm
                action={cancelJobAction}
                confirm="Cancel this request? All active quotes will be declined."
              >
                <input type="hidden" name="jobId" value={jobId} />
                <Submit className="btn btn-ghost btn-sm">Cancel this request</Submit>
              </ActionForm>
            </div>
          </div>
        )}
      </article>

      {/* Private Details Box (Strictly unlocked ONLY during CONTACT_VISIBLE booking states) */}
      {priv && (
        <section className="card" style={{ borderColor: "var(--emerald-line)", background: "var(--ok-soft)" }}>
          <h2 style={{ marginTop: 0, color: "var(--ok-text)" }}>Booking &amp; Private Contact Details</h2>
          <p className="hint" style={{ marginTop: 0 }}>
            Visible exclusively to the client and the hired provider for this active booking.
          </p>

          <div className="grid grid-2" style={{ marginTop: 8 }}>
            <div>
              <strong>Exact street address:</strong>
              <p dir="auto" style={{ margin: "4px 0", color: "var(--text)" }}>
                {priv.address_text}
              </p>
              {priv.contact_note && (
                <p className="meta" style={{ margin: 0 }}>
                  Access note: {priv.contact_note}
                </p>
              )}
              <div style={{ marginTop: 8 }}>
                <a
                  href={
                    priv.lat && priv.lng
                      ? `https://www.google.com/maps/search/?api=1&query=${priv.lat},${priv.lng}`
                      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${priv.address_text}, Lahore, Pakistan`)}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm"
                >
                  Open in Google Maps
                </a>
              </div>
            </div>

            <div>
              {isCustomer ? (
                <>
                  <strong>Hired provider:</strong>
                  <p style={{ margin: "4px 0", color: "var(--text)" }}>{priv.worker_name || "Service Provider"}</p>
                  <p style={{ margin: 0 }}>
                    <a href={`tel:${priv.worker_phone}`} dir="ltr" className="ltr-value" style={{ fontWeight: 700 }}>
                      {priv.worker_phone}
                    </a>
                  </p>
                </>
              ) : (
                <>
                  <strong>Customer contact:</strong>
                  <p style={{ margin: "4px 0", color: "var(--text)" }}>{priv.customer_name || "Customer"}</p>
                  <p style={{ margin: 0 }}>
                    <a href={`tel:${priv.customer_phone}`} dir="ltr" className="ltr-value" style={{ fontWeight: 700 }}>
                      {priv.customer_phone}
                    </a>
                  </p>
                </>
              )}

              {(() => {
                const rawPhone = isCustomer ? priv.worker_phone : priv.customer_phone;
                const clean = rawPhone.replace(/[^0-9]/g, "");
                const waNumber = clean.startsWith("0") ? `92${clean.slice(1)}` : clean;
                const waText = encodeURIComponent(
                  isCustomer
                    ? `Assalam-o-Alaikum ${priv.worker_name || ""}, I have hired you on Madadgaar for "${job.title}". My address is: ${priv.address_text}.`
                    : `Assalam-o-Alaikum ${priv.customer_name || ""}, I am ${priv.worker_name || "your provider"} from Madadgaar for "${job.title}". I am on my way.`,
                );
                return (
                  <div className="row" style={{ marginTop: 10 }}>
                    <a
                      href={`tel:${rawPhone}`}
                      className="btn btn-sm"
                    >
                      Call directly
                    </a>
                    <a
                      href={`https://wa.me/${waNumber}?text=${waText}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-primary btn-sm"
                    >
                      Chat on WhatsApp
                    </a>
                  </div>
                );
              })()}
            </div>
          </div>
        </section>
      )}

      {/* Booking Actions & Reviews */}
      {booking && (
        <section className="card">
          <div className="row-between">
            <h2 style={{ margin: 0 }}>Agreed Amount: {pkr(booking.amount)}</h2>
            <JobChatTrigger
              jobId={jobId}
              jobTitle={job.title}
              area={areaLabel}
              isCustomer={isCustomer}
              counterpartWorkerId={booking.worker_id}
              counterpartName={isCustomer ? booking.worker_name || "Service Provider" : booking.customer_name || "Customer"}
              quotedAmount={booking.amount}
              user={user}
              label="In-App Chat"
            />
          </div>

          {isSelectedWorker && (
            <div>
              {booking.status === "awarded" && (
                <div style={{ marginTop: 8 }}>
                  <p>You have been hired! Mark arrival when you arrive or begin work.</p>
                  <ActionForm action={progressAction}>
                    <input type="hidden" name="bookingId" value={booking.id} />
                    <input type="hidden" name="jobId" value={jobId} />
                    <input type="hidden" name="action" value="start" />
                    <Submit>Mark arrival / Start work</Submit>
                  </ActionForm>
                </div>
              )}

              {booking.status === "in_progress" && (
                <div style={{ marginTop: 8 }}>
                  <p>Work is in progress. When finished, request completion from the customer.</p>
                  <ActionForm action={progressAction}>
                    <input type="hidden" name="bookingId" value={booking.id} />
                    <input type="hidden" name="jobId" value={jobId} />
                    <input type="hidden" name="action" value="request_completion" />
                    <div className="field" style={{ marginBottom: 12 }}>
                      <label htmlFor="code">
                        {locale === "ur" ? "اختیاری: کسٹمر کا 4 ہندسوں کا کوڈ" : "Optional: Customer's 4-digit completion code"}
                      </label>
                      <input
                        id="code"
                        name="code"
                        type="text"
                        inputMode="numeric"
                        dir="ltr"
                        pattern="\d{4}"
                        maxLength={4}
                        placeholder="1234"
                        style={{ maxWidth: 160 }}
                      />
                      <p className="hint">
                        {locale === "ur"
                          ? "اگر کسٹمر اپنا 4 ہندسوں کا کوڈ دیں تو فوری تکمیل کے لیے درج کریں۔"
                          : "If the customer reads you their 4-digit code after inspection, enter it to complete immediately."}
                      </p>
                    </div>
                    <Submit>Request completion</Submit>
                  </ActionForm>
                </div>
              )}

              {booking.status === "completion_requested" && (
                <div className="notice">Completion requested. Waiting for the customer to confirm.</div>
              )}
            </div>
          )}

          {isCustomer && (
            <div>
              {booking.status === "completion_requested" && (
                <div style={{ marginTop: 8 }} className="stack-sm">
                  <p className="notice">
                    The provider marked this work complete. Review the result and confirm completion.
                  </p>
                  <div className="row">
                    <ActionForm action={progressAction}>
                      <input type="hidden" name="bookingId" value={booking.id} />
                      <input type="hidden" name="jobId" value={jobId} />
                      <input type="hidden" name="action" value="confirm" />
                      <Submit>Confirm completion</Submit>
                    </ActionForm>
                    <ActionForm action={progressAction}>
                      <input type="hidden" name="bookingId" value={booking.id} />
                      <input type="hidden" name="jobId" value={jobId} />
                      <input type="hidden" name="action" value="not_finished" />
                      <Submit className="btn">Not finished yet</Submit>
                    </ActionForm>
                  </div>
                </div>
              )}

              {booking.status === "awarded" && (
                <div style={{ marginTop: 8 }}>
                  <ActionForm action={progressAction} confirm="Cancel this booking before work starts?">
                    <input type="hidden" name="bookingId" value={booking.id} />
                    <input type="hidden" name="jobId" value={jobId} />
                    <input type="hidden" name="action" value="cancel" />
                    <Submit className="btn btn-ghost btn-sm">Cancel booking</Submit>
                  </ActionForm>
                </div>
              )}
            </div>
          )}

          {(booking.status === "awarded" || booking.status === "in_progress" || booking.status === "completion_requested") && (
            <details style={{ marginTop: 12 }}>
              <summary style={{ color: "var(--bad-text)" }}>
                Dispute / Report a problem with this booking
              </summary>
              <div style={{ marginTop: 10 }}>
                <ActionForm action={reportProblemAction} confirm="Mark this booking disputed and alert moderators?">
                  <input type="hidden" name="bookingId" value={booking.id} />
                  <input type="hidden" name="jobId" value={jobId} />
                  <div className="field" style={{ marginBottom: 10 }}>
                    <label htmlFor="details">Describe the problem</label>
                    <textarea id="details" name="details" dir="auto" required minLength={5} maxLength={1500} />
                  </div>
                  <Submit className="btn btn-danger btn-sm">Mark disputed and report problem</Submit>
                </ActionForm>
              </div>
            </details>
          )}

          {booking.status === "disputed" && (
            <p className="msg msg-error">This booking is marked disputed and is in the moderator queue for review.</p>
          )}

          {booking.status === "completed" && (
            <div id="reviews" style={{ marginTop: 14, borderTop: "1px solid var(--line)", paddingTop: 14 }}>
              <h3 style={{ marginBottom: 8 }}>Ratings &amp; Reviews</h3>
              {reviewState?.mine ? (
                <p className="msg msg-ok">
                  Review submitted! Reviews appear once both sides review, or after 7 days.
                </p>
              ) : (
                <ActionForm action={reviewAction}>
                  <input type="hidden" name="bookingId" value={booking.id} />
                  <input type="hidden" name="jobId" value={jobId} />
                  <div className="stack-sm">
                    <div className="field">
                      <label htmlFor="stars">Rating (1 to 5 stars)</label>
                      <select id="stars" name="stars" required defaultValue="5" style={{ maxWidth: 220 }}>
                        <option value="5">★★★★★ 5 - Excellent</option>
                        <option value="4">★★★★☆ 4 - Good</option>
                        <option value="3">★★★☆☆ 3 - Average</option>
                        <option value="2">★★☆☆☆ 2 - Poor</option>
                        <option value="1">★☆☆☆☆ 1 - Terrible</option>
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="comment">{locale === "ur" ? "تحریری تبصرہ (اختیاری)" : "Written review (optional)"}</label>
                      <textarea id="comment" name="comment" dir="auto" maxLength={1000} placeholder="Share helpful, honest feedback…" />
                    </div>
                    <div>
                      <Submit>Submit review</Submit>
                    </div>
                  </div>
                </ActionForm>
              )}
            </div>
          )}
        </section>
      )}

      {/* Customer: Bids Comparison Section */}
      {isCustomer && job.status === "open" && (
        <section aria-labelledby="bids-section" style={{ marginTop: 24 }}>
          <h2 id="bids-section">Received Quotes ({bids.length})</h2>
          {bids.length === 0 ? (
            <div className="card empty">
              <p>No quotes yet. Nearby providers in {areaLabel} have been notified — this page updates automatically.</p>
            </div>
          ) : (
            <div className="quotes-comparison-list">
              {bids.map((b) => (
                <div key={b.id} className="quote-card">
                  <div className="row-between" style={{ alignItems: "flex-start" }}>
                    <div className="row" style={{ gap: 12, alignItems: "flex-start" }}>
                      {b.has_avatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={`/files/worker-avatar/${b.worker_id}`}
                          alt={b.worker_name || "Provider"}
                          style={{ width: 44, height: 44, borderRadius: "50%", objectFit: "cover", border: "1px solid var(--emerald-line)", flexShrink: 0 }}
                        />
                      ) : (
                        <div
                          aria-hidden="true"
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: "50%",
                            background: "var(--emerald-soft)",
                            color: "var(--emerald-700)",
                            border: "1px solid var(--emerald-line)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontWeight: 800,
                            fontSize: "0.95rem",
                            flexShrink: 0,
                          }}
                        >
                          {(b.worker_name || "P").replace(/^\[DEMO\]\s*/i, "").slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <h3 style={{ margin: 0 }}>
                          <Link href={`/providers/${b.worker_id}`} style={{ textDecoration: "underline", textUnderlineOffset: 3 }}>
                            {b.worker_name || "Local Provider"}
                          </Link>
                        </h3>
                        <p className="meta" style={{ margin: "2px 0 6px" }}>
                          {b.experience_years ? `${b.experience_years} yrs exp · ` : ""}
                          {b.categories.join(", ")}
                        </p>
                        <div className="row" style={{ gap: 8 }}>
                          <Stars avg={b.rep?.rating_avg} count={b.rep?.rating_count ?? 0} />
                          <span className="meta">· {b.rep?.completed_as_worker ?? 0} completed</span>
                          <IdentityBadge status={b.identity_status} />
                        </div>
                      </div>
                    </div>
                    <div style={{ textAlign: "end" }}>
                      <div className="quote-price-tag">{pkr(b.amount)}</div>
                      <span className="hint">Quoted rate</span>
                    </div>
                  </div>

                  <p style={{ margin: 0 }}>
                    <strong>Availability:</strong> {b.timing_text}
                  </p>
                  <p dir="auto" style={{ whiteSpace: "pre-wrap", margin: 0, color: "var(--text)" }}>
                    {b.message}
                  </p>
                  {b.inclusions && <p className="hint" style={{ margin: 0 }}><strong>Includes:</strong> {b.inclusions}</p>}
                  {b.exclusions && <p className="hint" style={{ margin: 0 }}><strong>Excludes:</strong> {b.exclusions}</p>}

                  <div className="row" style={{ marginTop: 4, gap: 10 }}>
                    <JobChatTrigger
                      jobId={jobId}
                      jobTitle={job.title}
                      area={areaLabel}
                      isCustomer={true}
                      counterpartWorkerId={b.worker_id}
                      counterpartName={b.worker_name || "Provider"}
                      quotedAmount={b.amount}
                      user={user}
                      label={
                        unreadChatCounts[b.worker_id]
                          ? `Chat with ${b.worker_name || "Provider"} (${unreadChatCounts[b.worker_id]} new)`
                          : `Chat with ${b.worker_name || "Provider"}`
                      }
                    />
                    <Link href={`/providers/${b.worker_id}`} className="btn btn-ghost btn-sm">
                      View Profile
                    </Link>
                  </div>

                  <div style={{ padding: "12px 14px", borderRadius: "var(--r-sm)", background: "var(--graphite-1)", border: "1px solid var(--line)" }}>
                    <ActionForm
                      action={acceptBidAction}
                      confirm={`Hire ${b.worker_name || "this provider"} for ${pkr(b.amount)}? Other quotes will be declined and your exact address will be revealed exclusively to them.`}
                    >
                      <input type="hidden" name="bidId" value={b.id} />
                      <input type="hidden" name="jobId" value={jobId} />
                      <div className="field" style={{ marginBottom: 10 }}>
                        <label htmlFor={`exactAddress-${b.id}`}>
                          Your exact street address (unlocked ONLY for {b.worker_name || "this provider"}):
                        </label>
                        <input
                          type="text"
                          dir="auto"
                          id={`exactAddress-${b.id}`}
                          name="exactAddress"
                          required
                          minLength={5}
                          maxLength={300}
                          placeholder={locale === "ur" ? "مثلاً: مکان نمبر 42، گلی 7، سیکٹر سی" : "e.g., House 42, Street 7, Sector C"}
                        />
                      </div>
                      <Submit className="btn btn-primary btn-sm">Accept quote &amp; hire</Submit>
                    </ActionForm>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Guest CTA */}
      {!user && job.status === "open" && (
        <section className="card" style={{ marginTop: 20, borderColor: "var(--emerald-line)" }}>
          <h2 style={{ marginTop: 0 }}>
            {locale === "ur" ? "کیا آپ لاہور میں سروس فراہم کرتے ہیں؟" : "Can you help with this request in Lahore?"}
          </h2>
          <p>
            {locale === "ur"
              ? "اپنے موبائل نمبر سے لاگ ان کریں اور اس درخواست پر اپنا ریٹ بھیجیں۔"
              : "Sign in with your Pakistani mobile number to send a private quote for this listing."}
          </p>
          <div className="row">
            <Link href={`/login?next=/jobs/${jobId}`} className="btn btn-primary">
              {locale === "ur" ? "ریٹ بھیجنے کے لیے لاگ ان کریں" : "Sign in to send a quote"}
            </Link>
            <Link href={`/signup?role=worker&next=/jobs/${jobId}`} className="btn">
              {locale === "ur" ? "بطور سروس فراہم کنندہ رجسٹر ہوں" : "Register as a provider"}
            </Link>
          </div>
        </section>
      )}

      {/* Logged-in customer viewing someone else's job */}
      {user && !user.is_worker && !isCustomer && job.status === "open" && (
        <section className="card" style={{ marginTop: 20 }}>
          <h3 style={{ marginTop: 0 }}>
            {locale === "ur" ? "کیا آپ کو بھی لاہور میں کسی کام میں مدد چاہیے؟" : "Need help with something similar in Lahore?"}
          </h3>
          <p className="meta">Post your request for free and compare private quotes from local providers.</p>
          <div>
            <Link href="/jobs/new" className="btn btn-primary btn-sm">
              {locale === "ur" ? "نئی درخواست پوسٹ کریں" : "Post a request for free"}
            </Link>
          </div>
        </section>
      )}

      {/* Ineligible worker notice */}
      {!isCustomer && user?.is_worker && !eligibleJob && !workerExistingBid && job.status === "open" && (
        <section className="card" style={{ marginTop: 20 }}>
          <h2 style={{ marginTop: 0 }}>
            {locale === "ur" ? "آپ فی الحال اس درخواست پر ریٹ نہیں بھیج سکتے" : "Not eligible to quote on this request"}
          </h2>
          <p className="hint">
            This request does not match your selected service categories, Lahore coverage areas, availability toggle, or identity policy.
          </p>
          <div>
            <Link href="/worker/profile" className="btn btn-sm">
              Update provider profile
            </Link>
          </div>
        </section>
      )}

      {/* Eligible Worker: Quick Bid Form + 1:1 Private Chat */}
      {!isCustomer && user?.is_worker && (eligibleJob || workerExistingBid) && job.status === "open" && (
        <section aria-labelledby="bid-form-section" style={{ marginTop: 24 }}>
          <div className="row-between" style={{ marginBottom: 10 }}>
            <h2 id="bid-form-section" style={{ margin: 0 }}>
              {workerExistingBid ? "Your Quote" : "Submit a Quote"}
            </h2>
            <JobChatTrigger
              jobId={jobId}
              jobTitle={job.title}
              area={areaLabel}
              isCustomer={false}
              counterpartWorkerId={user.id}
              counterpartName={`Customer (${areaLabel})`}
              quotedAmount={workerExistingBid?.amount ?? null}
              user={user}
              label={locale === "ur" ? "کسٹمر سے سوال پوچھیں" : "Ask Customer a Question"}
            />
          </div>

          {workerExistingBid && (
            <div className="card">
              <div className="row-between">
                <span className="price">{pkr(workerExistingBid.amount)}</span>
                <span className="pill pill-status">{statusLabel(workerExistingBid.status)}</span>
              </div>
              <p style={{ margin: 0 }}><strong>Arrival:</strong> {workerExistingBid.timing_text}</p>
              <p dir="auto" style={{ whiteSpace: "pre-wrap", margin: 0 }}>{workerExistingBid.message}</p>
              {workerExistingBid.inclusions && <p className="hint" style={{ margin: 0 }}><strong>Includes:</strong> {workerExistingBid.inclusions}</p>}
              {workerExistingBid.exclusions && <p className="hint" style={{ margin: 0 }}><strong>Excludes:</strong> {workerExistingBid.exclusions}</p>}
              <div style={{ marginTop: 8 }}>
                <ActionForm action={withdrawBidAction} confirm="Withdraw your quote?">
                  <input type="hidden" name="bidId" value={workerExistingBid.id} />
                  <input type="hidden" name="jobId" value={jobId} />
                  <Submit className="btn btn-ghost btn-sm">Withdraw quote</Submit>
                </ActionForm>
              </div>
            </div>
          )}

          <div className="card">
            {eligibleJob && eligibleJob.bid_count >= 2 && eligibleJob.market_lowest_bid != null && (
              <div className="notice notice-info" style={{ marginBottom: 14 }}>
                <strong>{locale === "ur" ? "مارکیٹ اشارہ:" : "Market signal:"}</strong>{" "}
                {eligibleJob.bid_count} {locale === "ur" ? "کوٹیشنز موصول · اب تک کم ترین:" : "quotes sent · Lowest so far:"}{" "}
                <strong>{pkr(eligibleJob.market_lowest_bid)}</strong>{" "}
                <span className="meta">
                  ({locale === "ur" ? "شناخت خفیہ" : "identities private"})
                </span>
              </div>
            )}
            <h3 style={{ marginTop: 0 }}>{workerExistingBid ? "Update Your Quote" : "15-Second Quote Sheet"}</h3>
            <QuickBidForm jobId={jobId} existingBid={workerExistingBid} />
          </div>
        </section>
      )}

      {/* Report Section */}
      <section style={{ marginTop: 28 }}>
        <details>
          <summary>{locale === "ur" ? "اس کام کے بارے میں شکایت درج کریں" : "Report an issue or violation regarding this request"}</summary>
          <div className="card" style={{ marginTop: 8 }}>
            <ActionForm action={reportAction}>
              <input type="hidden" name="targetType" value="job" />
              <input type="hidden" name="targetId" value={jobId} />
              <div className="stack-sm">
                <div className="field">
                  <label htmlFor="category">Reason for report</label>
                  <select id="category" name="category" required defaultValue="spam">
                    <option value="spam">Spam or fake post</option>
                    <option value="misleading_price">Misleading price</option>
                    <option value="harassment">Harassment</option>
                    <option value="suspected_fraud">Suspected fraud</option>
                    <option value="unsafe_conduct">Unsafe conduct</option>
                    <option value="inappropriate_content">Inappropriate content</option>
                    <option value="other">Other issue</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="reportDetails">Details</label>
                  <textarea id="reportDetails" name="details" dir="auto" maxLength={1500} placeholder="Provide specific details…" />
                </div>
                <div>
                  <Submit className="btn btn-sm">Submit report to moderators</Submit>
                </div>
              </div>
            </ActionForm>
          </div>
        </details>
      </section>
    </div>
  );
}
