import type { Metadata } from "next";
import Link from "next/link";
import { appName } from "@/lib/config";
import { IconShieldCheck, IconLock, IconMapPin, IconAlertCircle, IconCheck } from "@/components/icons";

export const metadata: Metadata = {
  title: "Trust & Safety Guide · Madadgaar Lahore",
  description: "Practical safety advice for booking everyday local services, home visits, tutors, shifting, and gigs across Lahore.",
};

export default function SafetyPage() {
  return (
    <div style={{ maxWidth: 880, margin: "32px auto", padding: "0 16px" }}>
      <article className="card" style={{ padding: "clamp(24px, 4vw, 44px)", background: "var(--graphite-1)", borderRadius: "var(--r-md)", border: "1px solid var(--line)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 16 }}>
          <div
            style={{
              width: 46,
              height: 46,
              borderRadius: 12,
              background: "var(--violet-soft)",
              border: "1px solid var(--violet-line)",
              color: "var(--violet-400)",
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
            }}
          >
            <IconShieldCheck size={24} aria-hidden="true" />
          </div>
          <div>
            <span className="hero-eyebrow" style={{ margin: 0 }}>
              Community Trust &amp; Verification
            </span>
            <h1 style={{ fontSize: "clamp(1.6rem, 2.5vw, 2.15rem)", margin: "2px 0 0", fontWeight: 800, color: "var(--text)" }}>
              Trust &amp; Safety in Lahore
            </h1>
          </div>
        </div>

        <p style={{ fontSize: "1rem", lineHeight: 1.65, color: "var(--text-2)", marginBottom: 28 }}>
          {appName} is built on community transparency, strict address privacy, and direct communication. Whether you are booking a home mehndi artist in DHA, hiring a darzi in Johar Town, finding an O-Level tutor in Model Town, arranging house shifting in Gulberg, or booking a repair, these practical guidelines keep every booking smooth and safe.
        </p>

        <div style={{ display: "grid", gap: 18, marginBottom: 32 }}>
          {/* Rule 1 */}
          <div style={{ padding: 20, background: "var(--graphite-2)", borderRadius: "var(--r-md)", border: "1px solid var(--line-soft)", display: "flex", flexDirection: "column", gap: 10 }}>
            <h2 style={{ fontSize: "1.08rem", margin: 0, fontWeight: 700, color: "var(--text)", display: "flex", alignItems: "center", gap: 11 }}>
              <span
                aria-hidden="true"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: "var(--violet-soft)",
                  border: "1px solid var(--violet-line)",
                  color: "var(--violet-400)",
                  display: "inline-grid",
                  placeItems: "center",
                  flexShrink: 0,
                }}
              >
                <IconMapPin size={18} />
              </span>
              <span>1. Agree on Scope &amp; Pricing Upfront</span>
            </h2>
            <p style={{ margin: 0, color: "var(--text-2)", lineHeight: 1.6, fontSize: "0.92rem" }}>
              Before work starts, confirm exactly what is included in the agreed price (e.g. fabric/accessories, loading helpers, lesson hours, cleaning supplies, or replacement parts). For home visits, ensure an adult family member is present when the provider arrives.
            </p>
          </div>

          {/* Rule 2 */}
          <div style={{ padding: 20, background: "var(--graphite-2)", borderRadius: "var(--r-md)", border: "1px solid var(--line-soft)", display: "flex", flexDirection: "column", gap: 10 }}>
            <h2 style={{ fontSize: "1.08rem", margin: 0, fontWeight: 700, color: "var(--text)", display: "flex", alignItems: "center", gap: 11 }}>
              <span
                aria-hidden="true"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: "var(--emerald-soft)",
                  border: "1px solid var(--emerald-line)",
                  color: "var(--ok-text)",
                  display: "inline-grid",
                  placeItems: "center",
                  flexShrink: 0,
                }}
              >
                <IconCheck size={18} />
              </span>
              <span>2. Review the Completed Service Before Settling Payment</span>
            </h2>
            <p style={{ margin: 0, color: "var(--text-2)", lineHeight: 1.6, fontSize: "0.92rem" }}>
              Always check the finished work — whether stitched suits, shifted furniture, deep cleaning, a trial tuition class, or a home repair — before sharing your 4-digit completion code and settling the bill.
            </p>
          </div>

          {/* Rule 3 */}
          <div style={{ padding: 20, background: "var(--graphite-2)", borderRadius: "var(--r-md)", border: "1px solid var(--line-soft)", display: "flex", flexDirection: "column", gap: 10 }}>
            <h2 style={{ fontSize: "1.08rem", margin: 0, fontWeight: 700, color: "var(--text)", display: "flex", alignItems: "center", gap: 11 }}>
              <span
                aria-hidden="true"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: "var(--violet-soft)",
                  border: "1px solid var(--violet-line)",
                  color: "var(--violet-400)",
                  display: "inline-grid",
                  placeItems: "center",
                  flexShrink: 0,
                }}
              >
                <IconLock size={18} />
              </span>
              <span>3. Address &amp; House Number Privacy</span>
            </h2>
            <p style={{ margin: 0, color: "var(--text-2)", lineHeight: 1.6, fontSize: "0.92rem" }}>
              {appName} never reveals your exact street name or house number to public visitors or browsing bidders. Only your approximate neighborhood (e.g. &quot;Johar Town Phase 2&quot;) is shown publicly. Your exact location is unlocked strictly for the single confirmed counterpart once you mutually accept an offer.
            </p>
          </div>

          {/* Rule 4 */}
          <div style={{ padding: 20, background: "var(--bad-soft)", borderRadius: "var(--r-md)", border: "1px solid var(--bad-border)", display: "flex", flexDirection: "column", gap: 10 }}>
            <h2 style={{ fontSize: "1.08rem", margin: 0, fontWeight: 700, color: "var(--bad-text)", display: "flex", alignItems: "center", gap: 11 }}>
              <span
                aria-hidden="true"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: "rgba(239, 68, 68, 0.16)",
                  border: "1px solid var(--bad-border)",
                  color: "var(--bad-text)",
                  display: "inline-grid",
                  placeItems: "center",
                  flexShrink: 0,
                }}
              >
                <IconAlertCircle size={18} />
              </span>
              <span>4. Beware of Advance Payment &amp; Escrow Scams</span>
            </h2>
            <p style={{ margin: 0, color: "var(--text-2)", lineHeight: 1.6, fontSize: "0.92rem" }}>
              <strong>Important:</strong> {appName} operates exclusively as a technology bulletin board and direct connection marketplace. <em>We do NOT hold escrow, hold customer money, operate bank wallets, or provide payment protection guarantees.</em> Anyone claiming that &quot;Madadgaar holds your funds until delivery&quot; is attempting a scam. Always settle directly in cash or Raast once the service or repair is inspected and completed to your satisfaction.
            </p>
          </div>
        </div>

        <div style={{ borderTop: "1px solid var(--line)", paddingTop: 24, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
          <span style={{ fontSize: "0.85rem", color: "var(--text-3)" }}>
            Have a concern or need to report suspicious activity?
          </span>
          <div style={{ display: "flex", gap: 12 }}>
            <Link href="/contact" className="btn btn-primary btn-sm">
              Contact Support
            </Link>
            <Link href="/terms" className="btn btn-secondary btn-sm">
              View Terms of Service
            </Link>
          </div>
        </div>
      </article>
    </div>
  );
}
