import type { Metadata, Viewport } from "next";
import { Inter, IBM_Plex_Sans_Arabic, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";
import { appName } from "@/lib/config";
import { cookies } from "next/headers";
import { type Locale, LOCALE_DIR } from "@/lib/i18n";
import { getUser } from "@/lib/auth";
import { isPostgresAvailable, q } from "@/lib/db";
import { store } from "@/lib/store";
import { I18nProvider } from "@/components/maddad/I18nContext";
import { AppHeader } from "@/components/AppHeader";
import { SkipLink } from "@/components/SkipLink";
import { SiteFooter } from "@/components/SiteFooter";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { RealtimeListener } from "@/components/RealtimeListener";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-inter",
  display: "swap",
});

const ibmUrdu = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-urdu",
  display: "swap",
});

const bricolageBrand = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-brand",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: `${appName} – Lahore Local Services & Gigs Marketplace`, template: `%s · ${appName}` },
  description:
    "Lahore's open local marketplace for everyday services and gigs — home salon & mehndi, maids, darzi, tutoring, shifting, events, repairs, and more with privacy-first address protection.",
  manifest: "/manifest.webmanifest",
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F8F7FC" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0D14" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = cookies();
  const cookieLocale = cookieStore.get("maddad_locale")?.value;
  const locale: Locale = cookieLocale === "ur" ? "ur" : "en";
  const cookieTheme = cookieStore.get("maddad_theme")?.value;
  const theme: "light" | "dark" = cookieTheme === "light" ? "light" : "dark";
  const user = await getUser();

  let unreadCount = 0;
  if (user) {
    if (!(await isPostgresAvailable())) {
      unreadCount = store.unreadNotificationCount(user.id);
    } else {
      const res = await q<{ n: number }>("SELECT count(*)::int n FROM notifications WHERE user_id=$1 AND read_at IS NULL", [user.id]);
      unreadCount = res[0]?.n ?? 0;
    }
  }

  return (
    <html
      lang={locale}
      dir={LOCALE_DIR[locale]}
      data-theme={theme}
      className={`${inter.variable} ${ibmUrdu.variable} ${bricolageBrand.variable}`}
    >
      <body>
        <I18nProvider initialLocale={locale}>
          <SkipLink />
          <RealtimeListener enabled={Boolean(user)} />
          <div className="app-wrap">
            <div className="app-canvas">
              <AppHeader user={user} unreadCount={unreadCount} initialTheme={theme} />

              <main id="main" tabIndex={-1}>
                {children}
              </main>

              <SiteFooter initialTheme={theme} />
            </div>
          </div>
          <MobileBottomNav
            signedIn={Boolean(user)}
            isWorker={Boolean(user?.is_worker)}
            initialUnread={unreadCount}
          />
        </I18nProvider>
      </body>
    </html>
  );
}
