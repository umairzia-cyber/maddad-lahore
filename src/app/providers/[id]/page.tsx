import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { getPublicProviderProfile } from "@/lib/account";
import { IdentityBadge } from "@/components/ui";
import { dt } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const profile = await getPublicProviderProfile(params.id);
  if (!profile) return { title: "Provider Not Found" };
  return {
    title: `${profile.display_name} — Lahore Service Provider`,
    description: profile.bio || `${profile.display_name} offers ${profile.categories.join(", ")} in Lahore.`,
  };
}

export default async function PublicProviderProfilePage({ params }: { params: { id: string } }) {
  const cookieLocale = cookies().get("maddad_locale")?.value;
  const locale = cookieLocale === "ur" ? "ur" : "en";

  const profile = await getPublicProviderProfile(params.id);
  if (!profile) notFound();

  const initials = profile.display_name
    .replace(/^\[DEMO\]\s*/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("") || "P";

  return (
    <div style={{ maxWidth: 780, margin: "0 auto" }} className="stack">
      <div className="row" style={{ gap: 8 }}>
        <Link href="/" className="btn btn-ghost btn-sm">
          &larr; {locale === "ur" ? "مارکیٹ پلیس" : "Back to Lahore Marketplace"}
        </Link>
      </div>

      {/* Header Card */}
      <section className="card">
        <div className="row" style={{ gap: 16, alignItems: "flex-start", flexWrap: "wrap" }}>
          {profile.has_public_avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/files/worker-avatar/${profile.user_id}`}
              alt={profile.display_name}
              style={{
                width: 84,
                height: 84,
                borderRadius: "50%",
                objectFit: "cover",
                border: "2px solid var(--emerald-700)",
                flexShrink: 0,
              }}
            />
          ) : (
            <div
              aria-hidden="true"
              style={{
                width: 84,
                height: 84,
                borderRadius: "50%",
                background: "var(--emerald-soft)",
                border: "2px solid var(--emerald-line)",
                color: "var(--emerald-700)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 800,
                fontSize: "1.5rem",
                flexShrink: 0,
              }}
            >
              {initials}
            </div>
          )}

          <div style={{ flex: 1, minWidth: 220 }}>
            <div className="row" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <h1 style={{ margin: 0, fontSize: "1.5rem" }}>{profile.display_name}</h1>
              <IdentityBadge status={profile.identity_status} />
            </div>
            <p className="meta" style={{ marginTop: 6 }}>
              {profile.experience_years != null && profile.experience_years > 0
                ? locale === "ur"
                  ? `${profile.experience_years} سال کا تجربہ`
                  : `${profile.experience_years} years experience`
                : locale === "ur"
                ? "مقامی لاہور سروس فراہم کنندہ"
                : "Local Lahore Service Provider"}
              {" · "}
              {locale === "ur"
                ? `${profile.rep.completed_as_worker} مکمل کام`
                : `${profile.rep.completed_as_worker} completed job${profile.rep.completed_as_worker === 1 ? "" : "s"}`}
              {profile.rep.rating_avg != null && (
                <>
                  {" · "}
                  <strong>★ {profile.rep.rating_avg.toFixed(1)}</strong> ({profile.rep.rating_count})
                </>
              )}
            </p>
            {profile.hide_avatar_publicly && (
              <p className="hint" style={{ marginTop: 4 }}>
                {locale === "ur"
                  ? "رازداری کی خاطر تصویر عوامی طور پر پوشیدہ ہے — صرف تصدیقی بیج دکھایا جا رہا ہے۔"
                  : "Profile photo kept private by provider choice — verified badge shown instead."}
              </p>
            )}
          </div>

          <Link href="/jobs/new" className="btn btn-primary btn-sm">
            {locale === "ur" ? "مفت درخواست پوسٹ کریں" : "Post a Free Request"}
          </Link>
        </div>

        {profile.bio && (
          <p style={{ marginTop: 14, marginBottom: 0, lineHeight: 1.6 }}>{profile.bio}</p>
        )}

        <div className="grid grid-2" style={{ marginTop: 16, gap: 14 }}>
          <div>
            <strong style={{ display: "block", fontSize: "0.86rem", marginBottom: 6 }}>
              {locale === "ur" ? "پیش کردہ خدمات" : "Services Offered"}
            </strong>
            <div className="chips">
              {profile.categories.length > 0 ? (
                profile.categories.map((c) => (
                  <span key={c} className="pill">{c}</span>
                ))
              ) : (
                <span className="meta">—</span>
              )}
            </div>
          </div>

          <div>
            <strong style={{ display: "block", fontSize: "0.86rem", marginBottom: 6 }}>
              {locale === "ur" ? "لاہور کے سروس ایریاز" : "Lahore Areas Covered"}
            </strong>
            <div className="chips">
              {profile.areas.length > 0 ? (
                profile.areas.map((a) => (
                  <span key={a} className="pill">{a}</span>
                ))
              ) : (
                <span className="meta">Lahore</span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Work Samples / Portfolio */}
      {profile.photo_ids.length > 0 && (
        <section className="card">
          <h2 style={{ marginTop: 0 }}>{locale === "ur" ? "کام کے نمونے / پورٹ فولیو" : "Work Samples & Portfolio"}</h2>
          <div className="photos">
            {profile.photo_ids.map((pid) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={pid} src={`/files/worker-photo/${pid}`} alt={`${profile.display_name} work sample`} />
            ))}
          </div>
        </section>
      )}

      {/* Client Reviews */}
      <section className="card">
        <h2 style={{ marginTop: 0 }}>
          {locale === "ur"
            ? `کسٹمرز کی آراء (${profile.reviews.length})`
            : `Verified Client Reviews (${profile.reviews.length})`}
        </h2>
        {profile.reviews.length === 0 ? (
          <p className="meta">
            {locale === "ur"
              ? "ابھی تک کوئی شائع شدہ رائے موجود نہیں۔ کام مکمل ہونے اور دونوں اطراف کے جائزے کے بعد آراء ظاہر ہوتی ہیں۔"
              : "No revealed reviews yet. Reviews appear once both parties review a completed booking or after 7 days."}
          </p>
        ) : (
          <div className="stack">
            {profile.reviews.map((rev) => (
              <div key={rev.id} className="card-subtle">
                <div className="row-between">
                  <strong>{rev.reviewer_name || "Lahore Customer"}</strong>
                  <span className="meta">
                    {"★".repeat(rev.stars)}{"☆".repeat(5 - rev.stars)} · {dt(rev.created_at)}
                  </span>
                </div>
                {rev.comment && <p style={{ margin: "6px 0 0", lineHeight: 1.5 }}>{rev.comment}</p>}
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="notice">
        <strong>{locale === "ur" ? "رازداری اور اعتماد:" : "Privacy & Safety:"}</strong>{" "}
        {locale === "ur"
          ? "مددگار نادرا سے منسلک نہیں ہے۔ فون نمبر اور پتہ صرف اس وقت ظاہر ہوتا ہے جب آپ کسی سروس فراہم کنندہ کا ریٹ قبول کرتے ہیں۔"
          : "Phone numbers are never listed publicly — direct contact unlocks only after you accept a quote on your request. ID Review is an internal manual check, not a NADRA lookup."}
      </div>
    </div>
  );
}
