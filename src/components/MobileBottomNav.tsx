"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useI18n } from "@/components/maddad/I18nContext";
import { IconSearch, IconBriefcase, IconPlus, IconBell, IconUser } from "@/components/icons";

function MobileBottomNavInner({
  signedIn,
  isWorker,
  initialUnread = 0,
}: {
  signedIn: boolean;
  isWorker?: boolean;
  initialUnread?: number;
}) {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const viewParam = (searchParams?.get("view") || "").toLowerCase();
  const { locale } = useI18n();
  const [unread, setUnread] = useState(initialUnread);

  useEffect(() => {
    setUnread(initialUnread);
  }, [initialUnread]);

  useEffect(() => {
    const onUnread = (e: Event) => {
      const detail = (e as CustomEvent<{ unread?: number }>).detail;
      if (typeof detail?.unread === "number") setUnread(detail.unread);
    };
    window.addEventListener("maddad:unread", onUnread);
    return () => window.removeEventListener("maddad:unread", onUnread);
  }, []);

  const isPost =
    pathname.startsWith("/jobs/new") ||
    (pathname === "/" && (viewParam === "post" || viewParam === "post_job" || viewParam === "new"));
  const isActivity =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/worker/jobs") ||
    (pathname === "/" && (viewParam === "customer_dashboard" || viewParam === "worker_dashboard" || viewParam === "dashboard"));
  const isAlerts =
    pathname.startsWith("/notifications") || (pathname === "/" && (viewParam === "notifications" || viewParam === "alerts"));
  const isProfile =
    pathname.startsWith("/account") ||
    pathname.startsWith("/worker/profile") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup") ||
    (pathname === "/" && ["auth", "signin", "login", "signup", "join", "settings", "worker_profile"].includes(viewParam));
  const isExplore = pathname === "/" && !isPost && !isActivity && !isAlerts && !isProfile;

  const activityHref = signedIn ? "/dashboard" : "/login?next=/dashboard";
  const alertsHref = signedIn ? "/notifications" : "/login?next=/notifications";
  const profileHref = signedIn ? (isWorker ? "/worker/profile" : "/account") : "/login";

  return (
    <nav
      className="mobile-dock"
      aria-label={locale === "ur" ? "موبائل نیویگیشن" : "Mobile navigation"}
    >
      <Link
        href="/"
        className={`mobile-dock-btn ${isExplore ? "is-active" : ""}`}
        aria-current={isExplore ? "page" : undefined}
        onClick={() => {
          if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("madadgaar:go-explore"));
          }
        }}
      >
        <IconSearch size={20} aria-hidden="true" />
        <span>{locale === "ur" ? "تلاش" : "Explore"}</span>
      </Link>

      <Link href={activityHref} className={`mobile-dock-btn ${isActivity ? "is-active" : ""}`} aria-current={isActivity ? "page" : undefined}>
        <IconBriefcase size={20} aria-hidden="true" />
        <span>{locale === "ur" ? "میرے کام" : "Activity"}</span>
      </Link>

      <Link
        href="/jobs/new"
        className={`mobile-dock-btn mobile-dock-cta ${isPost ? "is-active" : ""}`}
        aria-current={isPost ? "page" : undefined}
        aria-label={locale === "ur" ? "کام پوسٹ کریں" : "Post a request"}
      >
        <span className="mobile-dock-plus">
          <IconPlus size={20} aria-hidden="true" />
        </span>
        <span>{locale === "ur" ? "پوسٹ" : "Post"}</span>
      </Link>

      <Link
        href={alertsHref}
        className={`mobile-dock-btn ${isAlerts ? "is-active" : ""}`}
        style={{ position: "relative" }}
        aria-current={isAlerts ? "page" : undefined}
      >
        <IconBell size={20} aria-hidden="true" />
        {unread > 0 && <span className="mobile-dock-badge" aria-label={`${unread} unread`} />}
        <span>{locale === "ur" ? "اطلاعات" : "Alerts"}</span>
      </Link>

      <Link href={profileHref} className={`mobile-dock-btn ${isProfile ? "is-active" : ""}`} aria-current={isProfile ? "page" : undefined}>
        <IconUser size={20} aria-hidden="true" />
        <span>{signedIn ? (locale === "ur" ? "پروفائل" : "Account") : locale === "ur" ? "لاگ ان" : "Sign in"}</span>
      </Link>
    </nav>
  );
}

export function MobileBottomNav(props: {
  signedIn: boolean;
  isWorker?: boolean;
  initialUnread?: number;
}) {
  return (
    <Suspense fallback={null}>
      <MobileBottomNavInner {...props} />
    </Suspense>
  );
}
