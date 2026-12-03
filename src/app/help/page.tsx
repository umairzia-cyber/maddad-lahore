import type { Metadata } from "next";
import Link from "next/link";
import { appName } from "@/lib/config";
import { IconInfo, IconPlus, IconWrench, IconCheck, IconShieldCheck } from "@/components/icons";

export const metadata: Metadata = {
  title: "Help Center & FAQ",
  description: "Answers to common questions about requesting services, offering your skills, and hiring locally across Lahore on Madadgaar.",
};

export default function HelpPage() {
  const faqs = [
    {
      q: "How does posting a request or offering a service work?",
      a: "Click 'Post a request' at the top of any page. Choose whether you need help, are offering a service, or are hiring for a local gig/role. Pick from 16 Lahore categories (from home salon & mehndi, maids, darzi, and tutoring to shifting, events, car care, IT, and home repairs), choose your neighbourhood, and publish for free.",
    },
    {
      q: "How much does it cost to use Madadgaar?",
      a: "Posting requests, browsing listings, sending quotes, and chatting privately are completely free for customers. Providers currently enjoy a 0% launch fee during our Lahore launch period.",
    },
    {
      q: "Who pays for the service, and how?",
      a: "All payments are settled directly between the client and the service provider. Most users in Lahore pay via cash in hand or instant Raast / JazzCash / EasyPaisa transfer once the service is completed. Madadgaar never touches or holds user funds.",
    },
    {
      q: "Why is my exact address kept private?",
      a: "To safeguard community privacy and family security. Public visitors only see your general area (like 'Gulberg' or 'DHA Phase 5'); your exact house number and phone unlock strictly for the single person you choose to hire.",
    },
    {
      q: "How do I offer my services (darzi, mehndi, tutor, loader, maid, technician, freelancer, etc.)?",
      a: "Click 'Offer Services' to create your provider profile, pick one or more categories and Lahore neighbourhoods, and start sending private quotes on open requests — or post under 'Offer a Service' directly.",
    },
    {
      q: "What should I do if a buyer or provider does not show up?",
      a: "If a party cancels or fails to arrive, you can withdraw your acceptance or close the listing and contact the next eligible person. You can also report repeated no-shows using the in-app reporting button so moderators can investigate.",
    },
    {
      q: "Is Madadgaar available outside of Lahore?",
      a: "Madadgaar is currently focused on the Lahore metropolitan area across 20+ key neighbourhoods (Gulberg, DHA, Model Town, Johar Town, Cantt, Iqbal Town, Bahria Town, etc.). We plan to expand to Karachi, Islamabad, and Rawalpindi in future phases.",
    },
  ];

  return (
    <div style={{ maxWidth: 880, margin: "32px auto", padding: "0 16px" }}>
      <article className="card" style={{ padding: "clamp(24px, 4vw, 44px)", background: "var(--graphite-1)", borderRadius: "var(--r-md)", border: "1px solid var(--line)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
          <div style={{ width: 44, height: 44, borderRadius: "var(--r-sm)", background: "var(--violet-soft)", color: "var(--violet-500)", display: "grid", placeItems: "center" }}>
            <IconInfo size={26} aria-hidden="true" />
          </div>
          <div>
            <span style={{ fontSize: "0.78rem", textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--violet-500)", fontWeight: 700 }}>
              User Support &amp; Knowledge Base
            </span>
            <h1 style={{ fontSize: "clamp(1.6rem, 2vw, 2.2rem)", margin: 0, fontFamily: "var(--font-serif)", fontWeight: 700 }}>
              Help Center &amp; FAQ
            </h1>
          </div>
        </div>

        <p style={{ fontSize: "1.05rem", lineHeight: 1.65, color: "var(--text-2)", marginBottom: 32 }}>
          Everything you need to know about using {appName} to find or offer everyday local services, home help, tutoring, tailoring, shifting, events, repairs, and gigs across Lahore.
        </p>

        <div style={{ display: "grid", gap: 20, marginBottom: 36 }}>
          {faqs.map((faq, idx) => (
            <div key={idx} style={{ padding: "20px 24px", background: "var(--graphite-2)", borderRadius: "var(--r-sm)", border: "1px solid var(--line-soft)" }}>
              <h2 style={{ fontSize: "1.1rem", margin: "0 0 8px", fontFamily: "var(--font-serif)", color: "var(--text)", fontWeight: 700 }}>
                {faq.q}
              </h2>
              <p style={{ margin: 0, color: "var(--text-2)", lineHeight: 1.6, fontSize: "0.93rem" }}>
                {faq.a}
              </p>
            </div>
          ))}
        </div>

        <div style={{ borderTop: "1px solid var(--line)", paddingTop: 24, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
          <div>
            <div style={{ fontWeight: 700, color: "var(--text)" }}>Still have questions?</div>
            <div style={{ fontSize: "0.85rem", color: "var(--text-3)" }}>Our community moderation and support team is here to assist.</div>
          </div>
          <div style={{ display: "flex", gap: 12 }}>
            <Link href="/contact" className="btn btn-primary btn-sm">
              Contact Support
            </Link>
            <Link href="/safety" className="btn btn-secondary btn-sm">
              Safety Advice
            </Link>
          </div>
        </div>
      </article>
    </div>
  );
}
