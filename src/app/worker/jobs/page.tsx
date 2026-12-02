import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { browseJobsForWorker } from "@/lib/jobs";
import { pkr, dt, budgetText } from "@/lib/format";
import { DemoPill } from "@/components/ui";

export const metadata: Metadata = { title: "Find Local Requests" };

function distanceBadgeText(km: number | null | undefined): string | null {
  if (km == null) return null;
  return km <= 2 ? "Within 2 km" : `~${km} km away`;
}

export default async function WorkerJobsPage() {
  const user = await requireUser();

  if (!user.is_worker) {
    return (
      <div className="card">
        <h1>Provider Profile Required</h1>
        <p>To browse nearby Lahore requests and send quotes, please set up your service provider profile first.</p>
        <Link className="btn btn-primary" href="/worker/profile">Set up provider profile</Link>
      </div>
    );
  }

  const jobs = await browseJobsForWorker(user);

  return (
    <div>
      <div className="row" style={{ marginBottom: 16 }}>
        <h1 style={{ margin: 0, marginInlineEnd: "auto" }}>Nearby Requests in Lahore</h1>
        <Link className="btn btn-ghost btn-sm" href="/worker/profile">My provider profile</Link>
      </div>

      <p className="lead">
        Open requests matching your categories within your Lahore coverage radius (starting at 6 km). Only approximate neighbourhoods and rounded distances are shown until hired.
      </p>

      {jobs.length === 0 ? (
        <div className="card empty">
          <p>No matching open requests near your areas right now.</p>
          <p className="hint">
            Make sure your request alerts are active (not paused) and that your categories and Lahore neighbourhoods cover active areas.
          </p>
          <Link className="btn btn-ghost btn-sm" href="/worker/profile">Edit profile &amp; areas</Link>
        </div>
      ) : (
        <div className="grid">
          {jobs.map((j) => {
            const distText = distanceBadgeText(j.approx_distance_km);
            return (
              <div key={j.id} className="card">
                <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                  <h2 style={{ margin: 0, fontSize: "1.2rem", marginInlineEnd: "auto" }}>
                    <Link href={`/jobs/${j.id}`}>{j.title}</Link>
                  </h2>
                  {distText && (
                    <span className="pill pill-ok" title="Approximate rounded distance from your nearest Lahore area">
                      {distText}
                    </span>
                  )}
                  {j.my_bid_status && (
                    <span className="pill pill-warn">Quote {j.my_bid_status}</span>
                  )}
                  {"is_demo" in j && (j as { is_demo?: boolean }).is_demo && <DemoPill />}
                </div>

                <p className="meta" style={{ margin: "4px 0 8px" }}>
                  {j.category} · {j.area}, Lahore · {j.asap ? "Urgent / ASAP" : dt(j.preferred_at)}
                </p>

                <p style={{ margin: "8px 0", color: "var(--ink)" }}>
                  {j.description.length > 200 ? j.description.slice(0, 200) + "…" : j.description}
                </p>

                {j.bid_count >= 2 && j.market_lowest_bid != null && (
                  <div className="notice notice-info" style={{ padding: "8px 12px", marginBlock: 8, fontSize: "0.86rem" }}>
                    <strong>Market signal:</strong> {j.bid_count} quotes sent · Lowest so far: <strong>{pkr(j.market_lowest_bid)}</strong> (identities private)
                  </div>
                )}

                <div className="row" style={{ marginTop: 12 }}>
                  <span className="price" style={{ fontSize: "1.1rem" }}>
                    Budget: {budgetText(j.budget_min, j.budget_max)}
                  </span>
                  <span className="meta" style={{ marginInlineStart: "auto" }}>
                    {j.bid_count} quote{j.bid_count === 1 ? "" : "s"} · Posted {dt(j.created_at)}
                  </span>
                </div>

                <div style={{ marginTop: 12 }}>
                  <Link className="btn btn-primary btn-sm" href={`/jobs/${j.id}`}>
                    {j.my_bid_status ? "View / Edit my quote" : "View details & Send Quote"}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
