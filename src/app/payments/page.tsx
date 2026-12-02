import type { Metadata } from "next";
import Link from "next/link";
import { appName, reviewRevealDays } from "@/lib/config";
import { getSettings } from "@/lib/settings";
import {
  IconBanknote,
  IconBriefcase,
  IconShieldCheck,
  IconLock,
  IconStar,
  IconAlertCircle,
  IconCheck,
  IconArrowRight,
} from "@/components/icons";

export const metadata: Metadata = {
  title: "How It Works, Payments & Trust · Madadgaar Lahore",
  description:
    "See how posting requests, private quotes, direct payment, 4-digit completion codes, and address privacy work on Madadgaar Lahore.",
};

const CUSTOMER_STEPS = [
  {
    num: "01",
    title: "Post in 30 Seconds",
    body: "Describe what you need and pick your Lahore neighbourhood. Your exact street address and phone stay hidden.",
  },
  {
    num: "02",
    title: "Compare Private Quotes",
    body: "Nearby providers send sealed quotes with price and arrival timing — no spam calls or public undercutting.",
  },
  {
    num: "03",
    title: "Hire & Unlock Contact",
    body: "Accept your preferred provider to unlock private phone contact, exact location, and 1:1 in-app chat.",
  },
  {
    num: "04",
    title: "Pay Direct & Confirm",
    body: "Inspect the finished work, pay directly (Cash, Raast, JazzCash, EasyPaisa), share your 4-digit code, and review.",
  },
];

export default async function Payments() {
  const settings = await getSettings();
  const isFreeLaunch = (settings?.commissionRateBps ?? 0) === 0;

  return (
    <div style={{ maxWidth: 920, margin: "28px auto 48px", padding: "0 16px" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        {/* Hero Header */}
        <section
          className="plate-bolted"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 22,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <span className="hero-eyebrow" style={{ margin: 0 }}>
              Lahore · Har kaam, aasaan.
            </span>
            <h1 style={{ fontSize: "clamp(1.65rem, 3vw, 2.2rem)", fontWeight: 800, margin: 0, color: "var(--text)" }}>
              How Madadgaar Works
            </h1>
            <p style={{ color: "var(--text-2)", fontSize: "0.98rem", margin: 0, lineHeight: 1.6, maxWidth: 680 }}>
              An open local marketplace connecting Lahore households and businesses with independent providers — across
              home salon &amp; mehndi, maids, darzi, tutoring, shifting, events, repairs, and local gigs.
            </p>
          </div>

          {/* 4-Step Customer Flow */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(195px, 1fr))",
              gap: 16,
            }}
          >
            {CUSTOMER_STEPS.map((s) => (
              <div
                key={s.num}
                style={{
                  background: "var(--graphite-1)",
                  border: "1px solid var(--line)",
                  borderRadius: "var(--r-md)",
                  padding: "18px 18px 20px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                <span
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    background: "var(--violet-soft)",
                    border: "1px solid var(--violet-line)",
                    color: "var(--violet-400)",
                    fontWeight: 800,
                    fontSize: "0.82rem",
                    display: "inline-grid",
                    placeItems: "center",
                    letterSpacing: "0.02em",
                  }}
                >
                  {s.num}
                </span>
                <strong style={{ color: "var(--text)", fontSize: "0.98rem", lineHeight: 1.3 }}>{s.title}</strong>
                <p style={{ color: "var(--text-2)", fontSize: "0.85rem", margin: 0, lineHeight: 1.55 }}>{s.body}</p>
              </div>
            ))}
          </div>

          {/* Compact Provider Path Banner */}
          <div
            style={{
              background: "var(--graphite-1)",
              border: "1px solid var(--line-strong)",
              borderRadius: "var(--r-md)",
              padding: "18px 20px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 16,
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", gap: 12, flex: "1 1 320px" }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  background: "var(--emerald-soft)",
                  border: "1px solid var(--emerald-line)",
                  color: "var(--ok-text)",
                  display: "grid",
                  placeItems: "center",
                  flexShrink: 0,
                }}
              >
                <IconBriefcase size={19} />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <strong style={{ color: "var(--text)", fontSize: "0.95rem" }}>
                  Offering services in Lahore?{" "}
                  <span style={{ color: "var(--ok-text)", fontWeight: 800 }}>
                    {isFreeLaunch ? "0% Launch Fee" : "Credit Wallet Billing"}
                  </span>
                </strong>
                <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--text-2)", lineHeight: 1.55 }}>
                  Choose your categories &amp; Lahore areas, complete a 1-minute CNIC check, quote nearby requests, and
                  collect payment directly from clients.
                </p>
              </div>
            </div>
            <Link href="/?view=join" className="btn btn-sm" style={{ borderColor: "var(--emerald-line)" }}>
              <IconBriefcase size={14} style={{ color: "var(--ok-text)" }} aria-hidden="true" />
              <span>Offer Services</span>
              <IconArrowRight size={15} className="rtl-flip" />
            </Link>
          </div>
        </section>

        {/* Section 2: Direct Payments & Trust Rules */}
        <section
          className="plate-bolted"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 20,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span className="hero-eyebrow" style={{ margin: 0 }}>
              Payments &amp; Safety
            </span>
            <h2 style={{ fontSize: "1.35rem", fontWeight: 800, margin: 0, color: "var(--text)" }}>
              Direct Settlement &amp; Trust Safeguards
            </h2>
          </div>

          {/* Direct Settlement Highlight */}
          <div
            style={{
              background: "var(--emerald-soft)",
              border: "1px solid var(--emerald-line)",
              borderInlineStart: "4px solid var(--emerald-700)",
              borderRadius: "var(--r-md)",
              padding: "18px 20px",
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--ok-text)", fontWeight: 700, fontSize: "1rem" }}>
              <IconBanknote size={20} />
              <span>Direct Settlement — No Escrow, No Holding Customer Funds</span>
            </div>
            <p style={{ margin: 0, fontSize: "0.88rem", color: "var(--text-2)", lineHeight: 1.65 }}>
              {appName} <strong>does not hold, process, guarantee, or refund customer payments</strong>. There is no
              escrow or held funds between customers and providers. Both sides agree on price and settle directly via{" "}
              <strong>Cash in hand, Raast, JazzCash, EasyPaisa, or bank transfer</strong>.
              {isFreeLaunch
                ? " Providers currently enjoy a 0% fee during our Lahore launch."
                : ` Providers pay a small ${(settings.commissionRateBps / 100).toFixed(1)}% hire fee via their prepaid credit wallet.`}
            </p>
          </div>

          {/* 2x2 Safeguards Grid */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
            <div className="plate" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--text)", fontWeight: 700 }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    background: "var(--violet-soft)",
                    border: "1px solid var(--violet-line)",
                    color: "var(--violet-400)",
                    display: "inline-grid",
                    placeItems: "center",
                    flexShrink: 0,
                  }}
                >
                  <IconCheck size={17} />
                </span>
                <span>4-Digit Completion Code</span>
              </div>
              <p style={{ fontSize: "0.86rem", color: "var(--text-2)", margin: 0, lineHeight: 1.6 }}>
                Customers see a unique 4-digit code on their active booking. Sharing it after inspecting the work
                records completion on both profiles.{" "}
                <strong>It is a completion record only — not payment escrow.</strong>
              </p>
            </div>

            <div className="plate" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--text)", fontWeight: 700 }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    background: "var(--violet-soft)",
                    border: "1px solid var(--violet-line)",
                    color: "var(--violet-400)",
                    display: "inline-grid",
                    placeItems: "center",
                    flexShrink: 0,
                  }}
                >
                  <IconLock size={17} />
                </span>
                <span>Strict Address Privacy</span>
              </div>
              <p style={{ fontSize: "0.86rem", color: "var(--text-2)", margin: 0, lineHeight: 1.6 }}>
                While collecting quotes, only your general Lahore neighbourhood (e.g. Gulberg, DHA, Johar Town) is
                visible. Your exact street address and phone unlock only for the single provider you hire.
              </p>
            </div>

            <div className="plate" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--text)", fontWeight: 700 }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    background: "var(--emerald-soft)",
                    border: "1px solid var(--emerald-line)",
                    color: "var(--ok-text)",
                    display: "inline-grid",
                    placeItems: "center",
                    flexShrink: 0,
                  }}
                >
                  <IconShieldCheck size={17} />
                </span>
                <span>Independent Providers</span>
              </div>
              <p style={{ fontSize: "0.86rem", color: "var(--text-2)", margin: 0, lineHeight: 1.6 }}>
                Madadgaar does not employ, dispatch, or supervise service providers. You compare quotes freely and
                choose who to hire based on price, arrival time, and verified job history.
              </p>
            </div>

            <div className="plate" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--text)", fontWeight: 700 }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    background: "var(--warn-soft)",
                    border: "1px solid var(--warn-border)",
                    color: "var(--warn-text)",
                    display: "inline-grid",
                    placeItems: "center",
                    flexShrink: 0,
                  }}
                >
                  <IconAlertCircle size={17} />
                </span>
                <span>CNIC Review Disclaimer</span>
              </div>
              <p style={{ fontSize: "0.86rem", color: "var(--text-2)", margin: 0, lineHeight: 1.6 }}>
                Providers may upload CNIC photos and a live selfie for internal manual review. An &ldquo;ID
                reviewed&rdquo; badge is <strong>not</strong> a NADRA or police verification and does not guarantee
                service quality.
              </p>
            </div>
          </div>

          {/* Double-Blind Reviews */}
          <div className="plate" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--text)", fontWeight: 700 }}>
              <span
                aria-hidden="true"
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  background: "var(--warn-soft)",
                  border: "1px solid var(--warn-border)",
                  color: "var(--warn-text)",
                  display: "inline-grid",
                  placeItems: "center",
                  flexShrink: 0,
                }}
              >
                <IconStar size={17} />
              </span>
              <span>Double-Blind Review System</span>
            </div>
            <p style={{ fontSize: "0.86rem", color: "var(--text-2)", margin: 0, lineHeight: 1.6 }}>
              To prevent retaliatory ratings, reviews on completed bookings stay hidden until both sides submit theirs,
              or after {reviewRevealDays} days — whichever comes first. Profiles always show exact review and completed
              job counts.
            </p>
          </div>

          {/* CTA Strip */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              paddingTop: 12,
              borderTop: "1px solid var(--line)",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            <Link href="/" className="btn btn-secondary">
              <span>← Back to Explore</span>
            </Link>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <Link href="/safety" className="btn btn-ghost">
                <span>Safety Guidelines</span>
              </Link>
              <Link href="/jobs/new" className="btn btn-primary">
                <span>Post a Request</span>
                <IconArrowRight size={16} className="rtl-flip" />
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
