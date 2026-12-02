"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

export type NavItem = { href: string; label: string; count?: number; icon?: ReactNode; match?: "exact" | "prefix" };

/** Primary site navigation with instant 0ms active feedback & prefetching. */
export default function SiteNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname() ?? "/";
  const view = useSearchParams()?.get("view");
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [showBar, setShowBar] = useState(false);

  useEffect(() => {
    setPendingHref(null);
    setShowBar(false);
  }, [pathname, view]);

  useEffect(() => {
    if (!pendingHref) {
      setShowBar(false);
      return;
    }
    const barTimer = setTimeout(() => setShowBar(true), 250);
    const clearTimer = setTimeout(() => {
      setPendingHref(null);
      setShowBar(false);
    }, 4000);
    return () => {
      clearTimeout(barTimer);
      clearTimeout(clearTimer);
    };
  }, [pendingHref]);

  return (
    <>
      {showBar && <div className="nav-progress-bar" aria-hidden="true" />}
      <nav className="header-nav" aria-label="Main">
        {items.map((it) => {
          const [path] = it.href.split("?");
          const isRouteActive =
            it.match === "prefix" ? pathname.startsWith(path) : pathname === path && !(path === "/" && view && it.href === "/");
          const current = pendingHref ? pendingHref === it.href : isRouteActive;
          return (
            <Link
              key={it.href}
              href={it.href}
              prefetch={true}
              className="nav-link"
              aria-current={current ? "page" : undefined}
              onClick={() => {
                if (it.href === "/" && typeof window !== "undefined") {
                  window.dispatchEvent(new CustomEvent("madadgaar:go-explore"));
                }
                if (!isRouteActive) setPendingHref(it.href);
              }}
            >
              {it.icon}
              <span>{it.label}</span>
              {it.count ? (
                <span className="nav-count" aria-label={`${it.count} unread`}>
                  {it.count > 99 ? "99+" : it.count}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
