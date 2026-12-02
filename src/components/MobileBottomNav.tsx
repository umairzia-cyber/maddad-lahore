"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/components/maddad/I18nContext";
import { IconSearch, IconBriefcase, IconPlus, IconBell, IconUser } from "@/components/icons";

export function MobileBottomNav({
  signedIn,
  isWorker,
  initialUnread = 0,
}: {
  signedIn: boolean;
  isWorker?: boolean;
  initialUnread?: number;
}) {
  const pathname = usePathname() || "/";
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

  const isExplore = pathname === "/";
  const isActivity = pathname.startsWith("/dashboard") || pathname.startsWith("/worker/jobs");
  const isPost = pathname.startsWith("/jobs/new");
  const isAlerts = pathname.startsWith("/notifications");
  const isProfile = pathname.startsWith("/account") || pathname.startsWith("/worker/profile") || pathname.startsWith("/login");

  const activityHref = signedIn ? "/dashboard" : "/login?next=/dashboard";
  const alertsHref = signedIn ? "/notifications" : "/login?next=/notifications";
  const profileHref = signedIn ? (isWorker ? "/worker/profile" : "/account") : "/login";

  return (
    <nav
      className="mobile-dock"
      aria-label={locale === "ur" ? "موبائل نیویگیشن" : "Mobile navigation"}
    >
      <Link href="/" className={`mobile-dock-btn ${isExplore ? "is-active" : ""}`} aria-current={isExplore ? "page" : undefined}>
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
