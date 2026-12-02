"use client";

import React from "react";
import Link from "next/link";
import { useI18n } from "./maddad/I18nContext";
import { LanguageToggle } from "./LanguageToggle";
import { ThemeToggle } from "./ThemeToggle";

export function SiteFooter({ initialTheme = "light" }: { initialTheme?: "light" | "dark" }) {
  const { locale } = useI18n();

  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div>
          <div style={{ fontWeight: 700, color: "var(--text)", fontSize: "0.95rem" }}>
            {locale === "ur" ? "© مددگار لاہور · لاہور کی اوپن لوکل سروسز مارکیٹ پلیس" : "© Madadgaar Lahore · Open Local Services & Gigs Marketplace"}
          </div>
          <div style={{ fontSize: "0.82rem", color: "var(--text-3)", marginTop: 4, maxWidth: 580 }}>
            {locale === "ur"
              ? "لاہور میں ہوم سیلون، صفائی، درزی، ٹیوشن، شفٹنگ، مرمت اور ہر طرح کی مقامی سروسز کا محفوظ نیٹ ورک۔ تمام لین دین براہ راست فریقین کے درمیان ہوتا ہے — 0% کمیشن، کوئی رقم ہولڈ نہیں کی جاتی۔"
              : "Zero-commission local marketplace for Lahore — from mehndi, maids, darzi, and tutoring to shifting, events, and home repairs. Direct communication and direct payment with zero funds held."}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <Link href="/safety">{locale === "ur" ? "سیفٹی گائیڈ" : "Safety"}</Link>
          <Link href="/help">{locale === "ur" ? "رہنمائی اور سوالات" : "Help / FAQ"}</Link>
          <Link href="/contact">{locale === "ur" ? "رابطہ" : "Contact"}</Link>
          <Link href="/payments">{locale === "ur" ? "طریقہ کار" : "How it works"}</Link>
          <Link href="/privacy">{locale === "ur" ? "رازداری پالیسی" : "Privacy"}</Link>
          <Link href="/terms">{locale === "ur" ? "شرائط" : "Terms"}</Link>
          <ThemeToggle initialTheme={initialTheme} />
          <LanguageToggle />
        </div>
      </div>
    </footer>
  );
}

export default SiteFooter;
