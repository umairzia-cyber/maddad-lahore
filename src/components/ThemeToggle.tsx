"use client";

import React, { useEffect, useState } from "react";
import { useI18n } from "@/components/maddad/I18nContext";

export function ThemeToggle({ initialTheme = "dark" }: { initialTheme?: "light" | "dark" }) {
  const { locale } = useI18n();
  const [theme, setTheme] = useState<"light" | "dark">(initialTheme);

  useEffect(() => {
    const current = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    setTheme(current);
  }, []);

  const toggle = () => {
    const next: "light" | "dark" = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      document.cookie = `maddad_theme=${next}; path=/; max-age=31536000; samesite=lax`;
      localStorage.setItem("maddad_theme", next);
    } catch {
      // ignore storage errors
    }
  };

  const label =
    theme === "dark"
      ? locale === "ur"
        ? "دن کی تھیم"
        : "Switch to daylight mode"
      : locale === "ur"
      ? "ڈارک موڈ"
      : "Switch to dark mode";

  return (
    <button
      type="button"
      onClick={toggle}
      className="theme-toggle-btn"
      aria-label={label}
      title={label}
    >
      {theme === "dark" ? (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      )}
    </button>
  );
}
