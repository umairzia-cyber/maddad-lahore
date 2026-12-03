"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import SiteNav, { type NavItem } from "@/components/SiteNav";
import { IconPlus, IconBriefcase, IconUser, IconLogOut } from "@/components/icons";
import { logoutAction } from "@/app/actions";
import { LanguageToggle } from "@/components/LanguageToggle";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useI18n } from "@/components/maddad/I18nContext";

export interface HeaderUser {
  id: string;
  is_worker?: boolean;
  is_admin?: boolean;
}

export function AppHeader({
  user,
  unreadCount = 0,
  initialTheme = "dark",
}: {
  user: HeaderUser | null;
  unreadCount?: number;
  initialTheme?: "light" | "dark";
}) {
  const { locale } = useI18n();
  const [liveUnread, setLiveUnread] = useState(unreadCount);

  useEffect(() => {
    setLiveUnread(unreadCount);
  }, [unreadCount]);

  useEffect(() => {
    const onUnread = (e: Event) => {
      const detail = (e as CustomEvent<{ unread?: number }>).detail;
      if (typeof detail?.unread === "number") setLiveUnread(detail.unread);
    };
    window.addEventListener("maddad:unread", onUnread);
    return () => window.removeEventListener("maddad:unread", onUnread);
  }, []);

  const nav: NavItem[] = [
    { href: "/", label: locale === "ur" ? "مارکیٹ پلیس" : "Explore" },
    ...(user
      ? ([
          {
            href: "/dashboard",
            label: locale === "ur" ? "میرے کام" : "My Activity",
            match: "prefix" as const,
          },
          ...(user.is_worker
            ? [
                {
                  href: "/worker/jobs",
                  label: locale === "ur" ? "کام تلاش کریں" : "Find Work",
                  match: "prefix" as const,
                },
              ]
            : []),
          {
            href: "/notifications",
            label: locale === "ur" ? "اطلاعات" : "Alerts",
            count: liveUnread,
            match: "prefix" as const,
          },
          {
            href: "/account",
            label: locale === "ur" ? "اکاؤنٹ" : "Account",
            match: "prefix" as const,
          },
          ...(user.is_admin
            ? [
                {
                  href: "/admin",
                  label: locale === "ur" ? "ماڈریشن" : "Admin",
                  match: "prefix" as const,
                },
              ]
            : []),
        ] as NavItem[])
      : [
          {
            href: "/payments",
            label: locale === "ur" ? "طریقہ کار" : "How it works",
            match: "prefix" as const,
          },
          {
            href: "/safety",
            label: locale === "ur" ? "سیفٹی" : "Safety",
            match: "prefix" as const,
          },
        ]),
  ];

  return (
    <header className="app-header">
      <div className="header-inner">
        <Link
          href="/"
          className="brand-badge notranslate"
          translate="no"
          aria-label={locale === "ur" ? "مددگار ہوم" : "Madadgaar home"}
          onClick={() => {
            if (typeof window !== "undefined") {
              window.dispatchEvent(new CustomEvent("madadgaar:go-explore"));
            }
          }}
        >
          <div className="brand-avatar" aria-hidden="true">
            <img src="/logo-icon.png" alt="" width={40} height={40} className="brand-avatar-img" />
          </div>
          <div>
            <div className="brand-title">
              <span className="brand-wordmark">madadgaar</span>
              <span className="brand-urdu hide-sm" lang="ur">
                مددگار
              </span>
            </div>
            <span className="brand-tag" dir="ltr">Lahore · Har kaam, aasaan.</span>
          </div>
        </Link>

        <Suspense fallback={<nav className="header-nav" aria-label="Main" />}>
          <SiteNav items={nav} />
        </Suspense>

        <div className="header-actions">
          <ThemeToggle initialTheme={initialTheme} />
          <LanguageToggle />

          <Link
            href="/jobs/new"
            className="btn btn-primary btn-sm"
            aria-label={locale === "ur" ? "کام پوسٹ کریں" : "Post a request"}
          >
            <IconPlus size={16} aria-hidden="true" />
            <span className="hide-sm">{locale === "ur" ? "کام پوسٹ کریں" : "Post a request"}</span>
          </Link>

          {user?.is_worker ? (
            <Link
              href="/worker/profile"
              className="btn btn-sm hide-sm"
              style={{ borderColor: "var(--ok-border)" }}
              aria-label={locale === "ur" ? "پرووائیڈر ہب" : "Provider Hub"}
            >
              <IconBriefcase size={15} style={{ color: "var(--ok-text)" }} aria-hidden="true" />
              <span className="btn-label-long">
                {locale === "ur" ? "پرووائیڈر ہب" : "Provider Hub"}
              </span>
            </Link>
          ) : (
            <Link
              href={user ? "/worker/profile" : "/?view=join"}
              className="btn btn-sm hide-sm"
              style={{ borderColor: "var(--ok-border)" }}
              aria-label={locale === "ur" ? "اپنی سروس پیش کریں" : "Offer your services"}
            >
              <IconBriefcase size={15} style={{ color: "var(--ok-text)" }} aria-hidden="true" />
              <span className="btn-label-long">
                {locale === "ur" ? "اپنی سروس پیش کریں" : "Offer Services"}
              </span>
            </Link>
          )}

          {user ? (
            <form action={logoutAction}>
              <button
                type="submit"
                className="btn btn-ghost btn-sm"
                aria-label={locale === "ur" ? "لاگ آؤٹ" : "Sign out"}
              >
                <IconLogOut size={16} aria-hidden="true" />
                <span className="hide-sm">{locale === "ur" ? "لاگ آؤٹ" : "Sign out"}</span>
              </button>
            </form>
          ) : (
            <Link
              href="/login"
              className="btn btn-ghost btn-sm"
              aria-label={locale === "ur" ? "لاگ اِن" : "Sign in"}
            >
              <IconUser size={16} aria-hidden="true" />
              <span className="hide-sm">{locale === "ur" ? "لاگ اِن" : "Sign in"}</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

export default AppHeader;
