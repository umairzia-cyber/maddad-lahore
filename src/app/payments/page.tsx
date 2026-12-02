import type { Metadata } from "next";
import Link from "next/link";
import { appName, reviewRevealDays } from "@/lib/config";
import {
  IconBanknote,
  IconShieldCheck,
  IconLock,
  IconStar,
  IconAlertCircle,
  IconCheck,
  IconArrowRight,
} from "@/components/icons";

export const metadata: Metadata = {
  title: "Payments & Trust · Madadgaar Lahore",
  description: "Learn how direct payment, completion codes, address privacy, and independent providers work on Madadgaar Lahore.",
};

export default function Payments() {
  return (
    <div style={{ maxWidth: 760, margin: "24px auto", padding: "0 12px" }}>
      <div className="plate-bolted stack-md">
        {/* Header */}
        <div style={{ borderBottom: "1px solid var(--graphite-800)", paddingBottom: 16 }}>
          <span className="hero-eyebrow">Operating Definition</span>
          <h1 style={{ fontSize: "1.75rem", fontWeight: 800, margin: "6px 0 8px", color: "var(--text-1)" }}>
            Payments, Trust &amp; Operating Rules
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: "0.95rem", margin: 0, lineHeight: 1.5 }}>
            Madadgaar is an open local marketplace connecting people in Lahore with independent providers across everyday services, home help, tailoring, tutoring, shifting, events, repairs, and gigs.
          </p>
        </div>

        {/* Payment Policy Alert */}
        <div
          style={{
            background: "var(--emerald-soft)",
            border: "1px solid var(--emerald-line)",
            borderInlineStart: "4px solid var(--emerald-700)",
            borderRadius: "var(--r-sm)",
            padding: "16px 18px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--ok-text)", fontWeight: 700, fontSize: "1rem" }}>
            <IconBanknote size={20} />
            <span>Direct Settlement — No Escrow, No Holding Funds</span>
          </div>
          <p style={{ margin: "8px 0 0", fontSize: "0.88rem", color: "var(--text-2)", lineHeight: 1.6 }}>
            {appName} <strong>does not hold, process, guarantee or refund money</strong>. There is no escrow, digital wallet balance, or platform commission. Both sides agree on how and when to pay (Cash in hand, Raast, JazzCash, EasyPaisa, or bank transfer) directly.
          </p>
        </div>

        {/* Grid of Key Operating Principles */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 14 }}>
          {/* Card 1: 4-digit code */}
          <div className="plate" style={{ padding: 18 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--text-1)", fontWeight: 700, marginBottom: 6 }}>
              <IconCheck size={18} color="var(--violet-400)" />
              <span>4-Digit Completion Code</span>
            </div>
            <p style={{ fontSize: "0.85rem", color: "var(--text-2)", margin: 0, lineHeight: 1.5 }}>
              The client sees a 4-digit code on their booking. Sharing this code with the provider records that the client acknowledged the work was completed. <strong>It is a status acknowledgment record, not payment escrow.</strong>
            </p>
          </div>

          {/* Card 2: Providers Independent */}
          <div className="plate" style={{ padding: 18 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--text-1)", fontWeight: 700, marginBottom: 6 }}>
              <IconShieldCheck size={18} color="var(--violet-400)" />
              <span>Providers are Independent</span>
            </div>
            <p style={{ fontSize: "0.85rem", color: "var(--text-2)", margin: 0, lineHeight: 1.5 }}>
              Madadgaar does not employ, dispatch, or supervise providers. You freely compare submitted quotes and choose who to hire based on price, availability, and real past reviews.
            </p>
          </div>

          {/* Card 3: Privacy by Default */}
          <div className="plate" style={{ padding: 18 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--text-1)", fontWeight: 700, marginBottom: 6 }}>
              <IconLock size={18} color="var(--violet-400)" />
              <span>Strict Privacy by Default</span>
            </div>
            <p style={{ fontSize: "0.85rem", color: "var(--text-2)", margin: 0, lineHeight: 1.5 }}>
              During open quoting, providers only see your general Lahore neighbourhood (e.g. Gulberg, DHA, Johar Town). Your exact street address and phone number unlock only for the single person you choose to hire.
            </p>
          </div>

          {/* Card 4: ID Review Notice */}
          <div className="plate" style={{ padding: 18 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--text-1)", fontWeight: 700, marginBottom: 6 }}>
              <IconAlertCircle size={18} color="var(--amber-400)" />
              <span>NADRA Disclaimer</span>
            </div>
            <p style={{ fontSize: "0.85rem", color: "var(--text-2)", margin: 0, lineHeight: 1.5 }}>
              Service providers may upload identity documents for internal manual review. An &ldquo;ID reviewed&rdquo; badge is <strong>not</strong> a NADRA or police record check and does not guarantee skill or service quality.
            </p>
          </div>
        </div>

        {/* Double-Blind Reviews */}
        <div className="plate" style={{ padding: 18 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--text-1)", fontWeight: 700, marginBottom: 6 }}>
            <IconStar size={18} color="var(--amber-400)" />
            <span>Double-Blind Review System</span>
          </div>
          <p style={{ fontSize: "0.85rem", color: "var(--text-2)", margin: 0, lineHeight: 1.5 }}>
            To prevent retaliatory ratings, reviews for completed bookings become visible only after both sides have submitted their review, or after {reviewRevealDays} days have passed. Ratings always display the exact count of reviews and completed jobs.
          </p>
        </div>

        {/* CTA Strip */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: 10, flexWrap: "wrap", gap: 10 }}>
          <Link href="/" className="btn btn-secondary">
            <span>← Back to Marketplace</span>
          </Link>
          <Link href="/jobs/new" className="btn btn-primary">
            <span>Post a Request in Lahore</span>
            <IconArrowRight size={16} className="rtl-flip" />
          </Link>
        </div>
      </div>
    </div>
  );
}
