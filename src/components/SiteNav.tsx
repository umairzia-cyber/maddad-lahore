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

  useEffect(() => {
    setPendingHref(null);
  }, [pathname, view]);

  useEffect(() => {
    if (!pendingHref) return;
    const t = setTimeout(() => setPendingHref(null), 4000);
    return () => clearTimeout(t);
  }, [pendingHref]);

  return (
    <>
      {pendingHref && <div className="nav-progress-bar" aria-hidden="true" />}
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
