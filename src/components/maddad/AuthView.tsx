"use client";

import React, { useState, useEffect, useTransition } from "react";
import Link from "next/link";
import {
  IconPhone,
  IconShield,
  IconCheck,
  IconArrowRight,
  IconAlertCircle,
  IconLogOut,
  IconUser,
  IconWrench,
  IconZap,
  IconMapPin,
  IconWhatsApp,
} from "../icons";
import { AppUser, AreaOption, CategoryOption } from "./types";
import {
  requestOtpAction,
  signUpAction,
  verifyOtpAction,
  logoutAction,
  switchDemoUserAction,
} from "@/app/actions";
import { useI18n } from "./I18nContext";

interface AuthViewProps {
  currentUser: AppUser | null;
  initialMode?: "signup" | "signin";
  initialRole?: "customer" | "worker";
  initialPhone?: string;
  categories?: CategoryOption[];
  areas?: AreaOption[];
  onNavigateMarketplace?: () => void;
  showToast?: (msg: string) => void;
}

const FALLBACK_LAHORE_AREAS: Array<{ id: number; name: string; lat: number; lng: number }> = [
  { id: 2, name: "Gulberg", lat: 31.512, lng: 74.344 },
  { id: 3, name: "DHA Phase 5", lat: 31.477, lng: 74.4 },
  { id: 4, name: "DHA Phase 6", lat: 31.465, lng: 74.43 },
  { id: 5, name: "Johar Town", lat: 31.4697, lng: 74.2728 },
  { id: 6, name: "Model Town", lat: 31.4826, lng: 74.3239 },
  { id: 7, name: "Bahria Town", lat: 31.3653, lng: 74.186 },
  { id: 8, name: "Wapda Town", lat: 31.4417, lng: 74.2658 },
  { id: 9, name: "Faisal Town", lat: 31.485, lng: 74.3 },
  { id: 10, name: "Garden Town", lat: 31.498, lng: 74.33 },
  { id: 11, name: "Lahore Cantt", lat: 31.529, lng: 74.39 },
  { id: 12, name: "Allama Iqbal Town", lat: 31.505, lng: 74.29 },
  { id: 13, name: "Samanabad", lat: 31.54, lng: 74.3 },
  { id: 14, name: "Shadman", lat: 31.538, lng: 74.332 },
  { id: 15, name: "Township", lat: 31.435, lng: 74.3 },
  { id: 16, name: "Valencia Town", lat: 31.432, lng: 74.256 },
  { id: 17, name: "Askari 10", lat: 31.493, lng: 74.402 },
  { id: 18, name: "Muslim Town", lat: 31.518, lng: 74.316 },
  { id: 19, name: "Sabzazar", lat: 31.516, lng: 74.265 },
  { id: 20, name: "Walled City", lat: 31.582, lng: 74.316 },
  { id: 21, name: "Cavalry Ground", lat: 31.51, lng: 74.38 },
];

const FALLBACK_CATEGORIES = [
  { id: 9, en: "Salon & Mehndi", ur: "سیلون و مہندی" },
  { id: 10, en: "Maids & Cleaning", ur: "ملازمہ و صفائی" },
  { id: 11, en: "Darzi & Stitching", ur: "درزی و سلائی" },
  { id: 7, en: "Home Tuition", ur: "ہوم و قرآن ٹیوشن" },
  { id: 12, en: "Shifting & Loader", ur: "شفٹنگ و لوڈر" },
  { id: 13, en: "Events & Catering", ur: "ایونٹس و کیٹرنگ" },
  { id: 4, en: "AC & Appliances", ur: "اے سی و اپلائنسز" },
  { id: 1, en: "Plumbing", ur: "پلمبنگ و سینیٹری" },
  { id: 2, en: "Electrical", ur: "الیکٹریکل و یو پی ایس" },
  { id: 5, en: "Carpentry", ur: "کارپینٹری و فرنیچر" },
  { id: 6, en: "Painting & Decor", ur: "پینٹنگ و تزئین" },
  { id: 3, en: "Home Repairs", ur: "گھریلو مرمت" },
  { id: 14, en: "Car & Bike", ur: "کار و بائیک سروس" },
  { id: 15, en: "IT & Digital", ur: "آئی ٹی و ڈیزائن" },
  { id: 8, en: "Local Gigs", ur: "مقامی گگز و سٹاف" },
  { id: 16, en: "General Help", ur: "دیگر مقامی مدد" },
];

export function AuthView({
  currentUser,
  initialMode = "signup",
  initialRole = "customer",
  initialPhone,
  categories: propCategories,
  areas: propAreas,
  onNavigateMarketplace,
  showToast,
}: AuthViewProps) {
  const { locale } = useI18n();
  const [isPending, startTransition] = useTransition();

  const handleMarketplaceNav = onNavigateMarketplace || (() => {
    if (typeof window !== "undefined") window.location.href = "/";
  });
  const notify = (msg: string) => {
    if (showToast) showToast(msg);
  };

  // Mode: "signup" or "signin"
  const [mode, setMode] = useState<"signup" | "signin">(initialMode);

  // Form fields
  const [name, setName] = useState("");
  const [phone, setPhone] = useState<string>(() => {
    if (initialPhone) return initialPhone;
    if (typeof window !== "undefined") {
      try {
        const raw =
          localStorage.getItem("maddad_guest_draft_job_v2") ||
          sessionStorage.getItem("maddad_guest_draft_job_v2") ||
          sessionStorage.getItem("maddad_guest_draft_job_v1");
        if (raw) {
          const d = JSON.parse(raw);
          if (d?.contactPhone) return d.contactPhone;
        }
      } catch {}
    }
    return "";
  });
  const LAHORE_AREA_OPTIONS = React.useMemo(() => {
    if (propAreas && propAreas.length > 0) {
      return propAreas.map((a) => ({
        id: a.id,
        name: a.name,
        lat: typeof a.lat === "number" ? a.lat : 31.5204,
        lng: typeof a.lng === "number" ? a.lng : 74.3587,
      }));
    }
    return FALLBACK_LAHORE_AREAS;
  }, [propAreas]);

  const ALL_CATEGORIES = React.useMemo(() => {
    if (propCategories && propCategories.length > 0) {
      return propCategories.map((c) => ({
        id: c.id,
        en: c.name,
        ur: c.name_ur || c.name,
      }));
    }
    return FALLBACK_CATEGORIES;
  }, [propCategories]);

  const defaultCatId = ALL_CATEGORIES[0]?.id ?? 9;
  const defaultAreaId =
    LAHORE_AREA_OPTIONS.find((a) => a.name.toLowerCase() === "gulberg")?.id ??
    LAHORE_AREA_OPTIONS[0]?.id ??
    2;

  const [role, setRole] = useState<"customer" | "worker">(initialRole);
  const [selectedCategories, setSelectedCategories] = useState<number[]>([defaultCatId]);

  useEffect(() => {
    setRole(initialRole);
  }, [initialRole]);
  const [selectedAreaIds, setSelectedAreaIds] = useState<number[]>([defaultAreaId]);
  const [geoPicking, setGeoPicking] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(true);

  const toggleSignupArea = (id: number) => {
    setSelectedAreaIds((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id],
    );
  };

  const handleAutoPickNearestAreas = () => {
    if (!navigator.geolocation) {
      notify(locale === "ur" ? "مقام کی سہولت دستیاب نہیں۔" : "Location is not available on this device.");
      return;
    }
    setGeoPicking(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoPicking(false);
        const la = pos.coords.latitude;
        const ln = pos.coords.longitude;
        const nearest = [...LAHORE_AREA_OPTIONS]
          .sort((a, b) => ((a.lat - la) ** 2 + (a.lng - ln) ** 2) - ((b.lat - la) ** 2 + (b.lng - ln) ** 2))
          .slice(0, 3)
          .map((a) => a.id);
        if (nearest.length > 0) {
          setSelectedAreaIds(nearest);
          notify(locale === "ur" ? "آپ کے قریبی 3 علاقے منتخب ہو گئے!" : "Auto-selected your 3 nearest Lahore areas!");
        }
      },
      () => {
        setGeoPicking(false);
        notify(locale === "ur" ? "مقام کی اجازت نہیں ملی — علاقے خود چنیں۔" : "Location declined — pick your areas below.");
      },
      { enableHighAccuracy: false, timeout: 8000 },
    );
  };

  const toggleCategory = (id: number) => {
    setSelectedCategories((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id],
    );
  };

  useEffect(() => {
    if (initialPhone) {
      setPhone((prev) => prev || initialPhone);
    }
  }, [initialPhone]);

  // OTP Verification state
  const [isDebugMode, setIsDebugMode] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get("debug") === "1" || sp.get("fixtures") === "1" || process.env.NODE_ENV === "development") {
        setIsDebugMode(true);
      }
    }
  }, []);
  const [code, setCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [providerOnboardStep, setProviderOnboardStep] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [channel, setChannel] = useState<"whatsapp" | "sms">("whatsapp");

  // Switch to Sign In section
  const handleGoToSignIn = () => {
    setMode("signin");
    setOtpSent(false);
    setCode("");
    setFormError(null);
  };

  // Switch to Sign Up section
  const handleGoToSignUp = () => {
    setMode("signup");
    setOtpSent(false);
    setCode("");
    setFormError(null);
  };

  // Handle Sign Up Submit
  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError("Please enter your full name.");
      return;
    }
    if (!phone.trim()) {
      setFormError("Please enter your Pakistani mobile number.");
      return;
    }
    if (!agreedTerms) {
      setFormError("Please acknowledge the operating terms to continue.");
      return;
    }

    setBusy(true);
    const fd = new FormData();
    fd.set("name", name.trim());
    fd.set("phone", phone.trim());
    fd.set("channel", channel);
    fd.set("role", role);
    const tradeLabel = selectedCategories.map((id) => ALL_CATEGORIES.find((t) => t.id === id)?.en || "").filter(Boolean).join(", ");
    fd.set("trade", tradeLabel || "General Help");
    for (const cid of selectedCategories) fd.append("categoryIds", String(cid));
    for (const aid of selectedAreaIds) fd.append("areaIds", String(aid));
    const areaLabel = selectedAreaIds.map((id) => LAHORE_AREA_OPTIONS.find((a) => a.id === id)?.name || "").filter(Boolean).join(", ");
    fd.set("area", areaLabel || "Gulberg");

    const res = await signUpAction(null, fd);
    setBusy(false);

    if (res?.error) {
      setFormError(res.error);
    } else {
      setOtpSent(true);
      if (res?.devCode) {
        setDevCode(res.devCode);
      }
      notify(res?.ok || (channel === "whatsapp" ? "Verification code dispatched via WhatsApp." : "Verification code dispatched via SMS."));
    }
  };

  // Handle Sign In Submit
  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!phone.trim()) {
      setFormError("Please enter your Pakistani mobile number.");
      return;
    }

    setBusy(true);
    const fd = new FormData();
    fd.set("phone", phone.trim());
    fd.set("channel", channel);

    const res = await requestOtpAction(null, fd);
    setBusy(false);

    if (res?.error) {
      setFormError(res.error);
    } else {
      setOtpSent(true);
      if (res?.devCode) {
        setDevCode(res.devCode);
      }
      notify(res?.ok || (channel === "whatsapp" ? "Verification code dispatched via WhatsApp." : "Verification code dispatched via SMS."));
    }
  };

  // Handle OTP Verification Submit
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!code.trim() || code.length < 6) {
      setFormError("Please enter the 6-digit verification code.");
      return;
    }

    setBusy(true);
    const fd = new FormData();
    fd.set("phone", phone.trim());
    fd.set("code", code.trim());
    if (mode === "signup") {
      fd.set("name", name.trim());
      fd.set("role", role);
      const tradeLabel = selectedCategories.map((id) => ALL_CATEGORIES.find((t) => t.id === id)?.en || "").filter(Boolean).join(", ");
      fd.set("trade", tradeLabel || "General Help");
      for (const cid of selectedCategories) fd.append("categoryIds", String(cid));
      for (const aid of selectedAreaIds) fd.append("areaIds", String(aid));
      const areaLabel = selectedAreaIds.map((id) => LAHORE_AREA_OPTIONS.find((a) => a.id === id)?.name || "").filter(Boolean).join(", ");
      fd.set("area", areaLabel || "Gulberg");
    }

    const searchParams = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    const nextParam = searchParams?.get("next");
    if (nextParam) {
      fd.set("next", nextParam);
    }

    const res = await verifyOtpAction(null, fd);
    setBusy(false);

    if (res?.error) {
      setFormError(res.error);
    } else {
      notify(mode === "signup" ? "Account created successfully!" : "Signed in successfully!");
      const hasPendingPost =
        typeof window !== "undefined" &&
        sessionStorage.getItem("maddad_post_after_auth") === "true";
      const destUrl = res?.next || nextParam;
      const safeNext = destUrl && destUrl.startsWith("/") && !destUrl.startsWith("//") ? destUrl : null;

      if (hasPendingPost) {
        window.location.href = "/?view=post";
      } else if (mode === "signup" && role === "worker") {
        // Mirror mobile Step 2: guide newly registered providers straight to CNIC verification
        setProviderOnboardStep(true);
      } else if (safeNext) {
        window.location.href = safeNext;
      } else if (typeof window !== "undefined" && window.location.pathname.startsWith("/login")) {
        window.location.href = "/dashboard";
      } else if (typeof window !== "undefined" && window.location.pathname.startsWith("/signup")) {
        window.location.href = "/dashboard";
      } else {
        window.location.reload();
      }
    }
  };

  // Handle Sign Out
  const handleLogout = () => {
    startTransition(async () => {
      await logoutAction();
      window.location.reload();
    });
  };

  if (providerOnboardStep) {
    return (
      <div style={{ maxWidth: 580, margin: "24px auto", width: "100%", padding: "0 14px" }}>
        <div
          className="card"
          style={{
            borderColor: "var(--emerald-line)",
            display: "flex",
            flexDirection: "column",
            gap: 16,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span className="pill pill-ok">
              <IconShield size={14} aria-hidden="true" />
              <span>{locale === "ur" ? "مرحلہ 2 از 2 · شناختی کارڈ تصدیق" : "Step 2 of 2 · Identity Check"}</span>
            </span>
          </div>

          <div>
            <h2 style={{ margin: "0 0 6px" }}>
              {locale === "ur" ? "آپ کا پرووائیڈر اکاؤنٹ تیار ہے!" : "Your Provider Account is live!"}
            </h2>
            <p className="meta" style={{ margin: 0, lineHeight: 1.6 }}>
              {locale === "ur"
                ? "لاہور کے کسٹمرز تصدیق شدہ کاریگروں کو ترجیح دیتے ہیں۔ اپنا شناختی کارڈ اور لائیو سیلفی اپ لوڈ کر کے تصدیقی بیج حاصل کریں۔ (دستاویزات مکمل خفیہ رہتی ہیں)"
                : "Lahore clients trust Verified Providers first. Upload your CNIC front/back and a quick live selfie in Provider Hub to earn your Verified badge. Your documents stay strictly private."}
            </p>
          </div>

          <div
            style={{
              padding: 14,
              borderRadius: "var(--r-sm)",
              background: "var(--graphite-1)",
              border: "1px solid var(--line)",
              display: "flex",
              flexDirection: "column",
              gap: 8,
              fontSize: "0.86rem",
              color: "var(--text-2)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <IconCheck size={15} aria-hidden="true" />
              <span>{locale === "ur" ? "شناختی کارڈ فرنٹ + بیک + لائیو سیلفی" : "CNIC Front + Back + Live Selfie (1 minute)"}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <IconCheck size={15} aria-hidden="true" />
              <span>{locale === "ur" ? "خواتین کاریگروں کے لیے پروفائل تصویر خفیہ رکھنے کا آپشن" : "Female-safe option to keep your profile photo private"}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <IconCheck size={15} aria-hidden="true" />
              <span>{locale === "ur" ? "لاہور کے قریبی کاموں پر فوری کوٹیشن بھیجیں" : "Browse nearby Lahore requests & send private quotes right away"}</span>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: "100%", justifyContent: "center" }}
              onClick={() => {
                window.location.href = "/worker/profile";
              }}
            >
              <IconShield size={16} aria-hidden="true" />
              <span>{locale === "ur" ? "شناختی کارڈ کی تصدیق مکمل کریں →" : "Verify CNIC in Provider Hub →"}</span>
            </button>

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ width: "100%", justifyContent: "center" }}
              onClick={() => {
                window.location.href = "/worker/jobs";
              }}
            >
              <span>{locale === "ur" ? "ابھی قریبی کام دیکھیں (تصدیق بعد میں)" : "Browse Nearby Work first (verify later)"}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 580, margin: "24px auto", width: "100%", padding: "0 14px" }}>
      {/* Active Session Card if user is already signed in */}
      {currentUser && (
        <div
          className="card"
          style={{
            marginBottom: 20,
            borderColor: "var(--emerald-line)",
            background: "var(--ok-soft)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span
                  style={{
                    display: "inline-block",
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    background: "var(--emerald-400)",
                    boxShadow: "0 0 8px var(--emerald-400)",
                  }}
                />
                <span
                  style={{
                    fontSize: "0.8rem",
                    color: "var(--emerald-300)",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.5px",
                  }}
                >
                  Active Session
                </span>
              </div>
              <div style={{ fontWeight: 700, fontSize: "1.05rem", color: "var(--text-1)", marginTop: 2 }}>
                {currentUser.display_name || "Madadgaar Member"}
              </div>
              <div style={{ fontSize: "0.82rem", color: "var(--text-3)", fontFamily: "monospace" }}>
                {currentUser.phone} · Role: {currentUser.is_worker ? "Service Provider (سروس فراہم کنندہ)" : "Customer (کسٹمر)"}
                {currentUser.is_admin ? " · Moderator" : ""}
              </div>
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" onClick={handleMarketplaceNav} className="btn btn-secondary btn-sm">
                Go to Marketplace
              </button>
              <button
                type="button"
                onClick={handleLogout}
                disabled={isPending}
                className="btn btn-ghost btn-sm"
                style={{ color: "var(--rose-400)" }}
              >
                <IconLogOut size={15} />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Authentication Card */}
      <div className="plate-bolted">
        {/* Brand Header */}
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 18 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              overflow: "hidden",
              border: "1px solid var(--violet-line)",
              flexShrink: 0,
            }}
          >
            <img src="/logo-icon.png" alt="Madadgaar" width={44} height={44} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
          </div>
          <div>
            <h1 style={{ fontSize: "1.25rem", fontWeight: 800, margin: 0, color: "var(--text-1)" }}>
              {mode === "signup" ? "Create a Madadgaar Account" : "Sign In to Madadgaar"}
            </h1>
            <p style={{ margin: "2px 0 0", fontSize: "0.82rem", color: "var(--text-3)" }}>
              {mode === "signup" ? "مددگار میں نیا اکاؤنٹ بنائیں" : "اپنے مددگار اکاؤنٹ میں لاگ ان کریں"}
            </p>
          </div>
        </div>

        {/* Mode Switcher Tabs */}
        {!otpSent && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 4,
              background: "var(--ink-0)",
              padding: 4,
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--graphite-700)",
              marginBottom: 20,
            }}
          >
            <button
              type="button"
              onClick={handleGoToSignUp}
              style={{
                padding: "9px 12px",
                borderRadius: "calc(var(--radius-sm) - 2px)",
                border: "none",
                background: mode === "signup" ? "var(--violet-600)" : "transparent",
                color: mode === "signup" ? "#ffffff" : "var(--text-3)",
                fontWeight: mode === "signup" ? 700 : 600,
                fontSize: "0.88rem",
                cursor: "pointer",
                transition: "var(--transition-fast)",
              }}
            >
              Sign Up (رجسٹریشن)
            </button>
            <button
              type="button"
              onClick={handleGoToSignIn}
              style={{
                padding: "9px 12px",
                borderRadius: "calc(var(--radius-sm) - 2px)",
                border: "none",
                background: mode === "signin" ? "var(--violet-600)" : "transparent",
                color: mode === "signin" ? "#ffffff" : "var(--text-3)",
                fontWeight: mode === "signin" ? 700 : 600,
                fontSize: "0.88rem",
                cursor: "pointer",
                transition: "var(--transition-fast)",
              }}
            >
              Sign In (لاگ ان)
            </button>
          </div>
        )}

        {/* Section 1: OTP Verification Form (Active when code is dispatched) */}
        {otpSent ? (
          <form onSubmit={handleVerifyOtp} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div
              style={{
                background: channel === "whatsapp" ? "rgba(37, 211, 102, 0.1)" : "rgba(16, 185, 129, 0.08)",
                border: channel === "whatsapp" ? "1px solid rgba(37, 211, 102, 0.4)" : "1px solid rgba(16, 185, 129, 0.3)",
                padding: "12px 14px",
                borderRadius: "var(--radius-sm)",
                fontSize: "0.85rem",
                color: channel === "whatsapp" ? "#25D366" : "var(--emerald-300)",
                lineHeight: 1.5,
              }}
            >
              {channel === "whatsapp" ? (
                <div>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6, verticalAlign: "middle" }}>
                    <IconWhatsApp size={15} aria-hidden="true" />
                    <span>A 6-digit verification code was sent to your <strong>WhatsApp</strong> at <strong>{phone}</strong>.</span>
                  </span>
                  <div style={{ fontSize: "0.8rem", marginTop: 4, opacity: 0.9 }}>
                    واٹس ایپ پر 6 ہندسوں کا تصدیقی کوڈ بھیج دیا گیا ہے۔
                  </div>
                </div>
              ) : (
                <div>
                  A 6-digit verification code was sent via SMS to <strong>{phone}</strong>.
                </div>
              )}
            </div>

            {Boolean(devCode && process.env.NODE_ENV !== "production") && (
              <div
                style={{
                  background: "rgba(245, 158, 11, 0.12)",
                  border: "1px dashed var(--amber-400)",
                  padding: "8px 12px",
                  borderRadius: "var(--radius-sm)",
                  fontSize: "0.8rem",
                  color: "var(--amber-300)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <span>Development verification code: <strong>{devCode}</strong></span>
                <button
                  type="button"
                  onClick={() => setCode(devCode || "")}
                  className="btn btn-ghost btn-sm"
                  style={{ color: "var(--amber-300)", padding: "2px 8px", fontSize: "0.75rem" }}
                >
                  Autofill
                </button>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-code-input"
                style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, color: "var(--text-2)", marginBottom: 6 }}
              >
                {channel === "whatsapp" ? "Enter 6-Digit WhatsApp Code (واٹس ایپ کوڈ درج کریں):" : "Enter 6-Digit SMS Code:"}
              </label>
              <input
                id="auth-code-input"
                type="text"
                inputMode="numeric"
                dir="ltr"
                maxLength={6}
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                autoFocus
                style={{
                  width: "100%",
                  fontSize: "1.3rem",
                  letterSpacing: "6px",
                  textAlign: "center",
                  fontFamily: "var(--font-mono)",
                }}
              />
            </div>

            {channel === "whatsapp" && (
              <a
                href={`https://wa.me/?text=${encodeURIComponent("Hello Madadgaar, I need assistance verifying my phone number: " + phone)}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  padding: "9px 12px",
                  borderRadius: "var(--radius-sm)",
                  background: "rgba(37, 211, 102, 0.12)",
                  border: "1px solid rgba(37, 211, 102, 0.4)",
                  color: "#25D366",
                  fontSize: "0.84rem",
                  fontWeight: 600,
                  textDecoration: "none",
                  transition: "all 0.15s ease",
                }}
              >
                <IconWhatsApp size={15} aria-hidden="true" />
                <span>Open WhatsApp App / واٹس ایپ ایپ کھولیں</span>
              </a>
            )}

            {formError && (
              <div
                style={{
                  background: "rgba(244, 63, 94, 0.12)",
                  border: "1px solid var(--rose-500)",
                  color: "var(--rose-300)",
                  padding: "8px 12px",
                  borderRadius: "var(--radius-sm)",
                  fontSize: "0.82rem",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <IconAlertCircle size={15} />
                <span>{formError}</span>
              </div>
            )}

            <div style={{ display: "flex", gap: 10 }}>
              <button
                type="button"
                onClick={() => {
                  setOtpSent(false);
                  setCode("");
                  setDevCode(null);
                }}
                className="btn btn-secondary"
                style={{ flex: 1, justifyContent: "center" }}
              >
                {locale === "ur" ? "نمبر تبدیل کریں" : "Change Number"}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="btn btn-primary"
                style={{ flex: 2, justifyContent: "center" }}
              >
                <IconCheck size={16} />
                <span>
                  {busy
                    ? (locale === "ur" ? "تصدیق جاری ہے..." : "Verifying...")
                    : mode === "signup"
                    ? (locale === "ur" ? "تصدیق اور اکاؤنٹ بنائیں" : "Verify & Register")
                    : (locale === "ur" ? "تصدیق اور لاگ اِن" : "Verify & Sign In")}
                </span>
              </button>
            </div>
          </form>
        ) : mode === "signup" ? (
          /* Section 2: Real Sign Up Form */
          <form onSubmit={handleSignUpSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {/* Full Name */}
            <div>
              <label
                htmlFor="signup-name-input"
                style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, color: "var(--text-2)", marginBottom: 6 }}
              >
                {locale === "ur" ? "پورا نام:" : "Full Name (پورا نام):"}
              </label>
              <div style={{ position: "relative" }}>
                <input
                  id="signup-name-input"
                  type="text"
                  placeholder={locale === "ur" ? "مثلاً: محمد عثمان" : "e.g. Muhammad Usman"}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  style={{
                    width: "100%",
                    background: "var(--ink-0)",
                    border: "1px solid var(--graphite-600)",
                    borderRadius: "var(--radius-sm)",
                    padding: "11px 14px",
                    paddingInlineStart: 40,
                    paddingInlineEnd: 14,
                    color: "var(--text-1)",
                    fontSize: "0.95rem",
                    outline: "none",
                  }}
                />
                <span
                  style={{
                    position: "absolute",
                    insetInlineStart: 14,
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "var(--text-3)",
                    display: "flex",
                  }}
                >
                  <IconUser size={16} />
                </span>
              </div>
            </div>

            {/* Mobile Number */}
            <div>
              <label
                htmlFor="signup-phone-input"
                style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, color: "var(--text-2)", marginBottom: 6 }}
              >
                {locale === "ur" ? "پاکستانی موبائل نمبر:" : "Pakistani Mobile Number (موبائل نمبر):"}
              </label>
              <div style={{ position: "relative" }}>
                <input
                  id="signup-phone-input"
                  type="tel"
                  placeholder="0300 1234567"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                  style={{
                    width: "100%",
                    background: "var(--ink-0)",
                    border: "1px solid var(--graphite-600)",
                    borderRadius: "var(--radius-sm)",
                    padding: "11px 14px",
                    paddingInlineStart: 40,
                    paddingInlineEnd: 14,
                    color: "var(--text-1)",
                    fontSize: "0.95rem",
                    outline: "none",
                  }}
                />
                <span
                  style={{
                    position: "absolute",
                    insetInlineStart: 14,
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "var(--text-3)",
                    display: "flex",
                  }}
                >
                  <IconPhone size={16} />
                </span>
              </div>
              <div style={{ fontSize: "0.76rem", color: "var(--text-3)", marginTop: 4 }}>
                {locale === "ur"
                  ? "تصدیق اور کام طے ہونے پر براہ راست رابطے کے لیے استعمال ہوگا۔"
                  : "Used for verification and direct contact upon hiring."}
              </div>
            </div>

            {/* Delivery Channel Selection */}
            <div>
              <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, color: "var(--text-2)", marginBottom: 8 }}>
                Receive Code Via / کوڈ وصول کرنے کا طریقہ:
              </label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setChannel("whatsapp")}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    padding: "9px 12px",
                    borderRadius: "var(--radius-sm)",
                    border: channel === "whatsapp" ? "2px solid #25D366" : "1px solid var(--graphite-600)",
                    background: channel === "whatsapp" ? "rgba(37, 211, 102, 0.12)" : "var(--ink-0)",
                    color: channel === "whatsapp" ? "#25D366" : "var(--text-2)",
                    fontWeight: channel === "whatsapp" ? 700 : 500,
                    fontSize: "0.86rem",
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                >
                  <IconWhatsApp size={16} aria-hidden="true" />
                  <span>WhatsApp</span>
                  <span style={{ fontSize: "0.68rem", background: "#25D366", color: "#000", padding: "1px 5px", borderRadius: 4, fontWeight: 800 }}>فوری</span>
                </button>
                <button
                  type="button"
                  onClick={() => setChannel("sms")}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    padding: "9px 12px",
                    borderRadius: "var(--radius-sm)",
                    border: channel === "sms" ? "2px solid var(--emerald-400, #34d399)" : "1px solid var(--graphite-600)",
                    background: channel === "sms" ? "rgba(16, 185, 129, 0.12)" : "var(--ink-0)",
                    color: channel === "sms" ? "var(--emerald-300, #6ee7b7)" : "var(--text-2)",
                    fontWeight: channel === "sms" ? 700 : 500,
                    fontSize: "0.86rem",
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                >
                  <IconPhone size={15} />
                  <span>SMS</span>
                </button>
              </div>
            </div>

            {/* Account Type Selection */}
            <div>
              <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, color: "var(--text-2)", marginBottom: 8 }}>
                I Want to Join As (اکاؤنٹ کی قسم):
              </label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                {/* Customer card */}
                <button
                  type="button"
                  onClick={() => setRole("customer")}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-start",
                    textAlign: "left",
                    padding: "12px 14px",
                    background: role === "customer" ? "rgba(124, 58, 237, 0.15)" : "var(--ink-0)",
                    border: role === "customer" ? "1px solid var(--violet-400)" : "1px solid var(--graphite-700)",
                    borderRadius: "var(--radius-sm)",
                    cursor: "pointer",
                    transition: "var(--transition-fast)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
                    <span style={{ fontWeight: 700, fontSize: "0.9rem", color: role === "customer" ? "var(--violet-200)" : "var(--text-1)" }}>
                      Customer (گاہک)
                    </span>
                    <input
                      type="radio"
                      checked={role === "customer"}
                      readOnly
                      style={{ accentColor: "var(--violet-600)" }}
                    />
                  </div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-3)", marginTop: 4, lineHeight: 1.3 }}>
                    Post any local request in Lahore and compare private quotes.
                  </div>
                </button>

                {/* Service Provider card */}
                <button
                  type="button"
                  onClick={() => setRole("worker")}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-start",
                    textAlign: "left",
                    padding: "12px 14px",
                    background: role === "worker" ? "var(--ok-soft)" : "var(--ink-0)",
                    border: role === "worker" ? "1.5px solid var(--ok-border)" : "1px solid var(--graphite-700)",
                    borderRadius: "var(--radius-sm)",
                    cursor: "pointer",
                    transition: "var(--transition-fast)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
                    <span style={{ fontWeight: 700, fontSize: "0.9rem", color: role === "worker" ? "var(--ok-text)" : "var(--text-1)" }}>
                      Service Provider (سروس فراہم کنندہ)
                    </span>
                    <input
                      type="radio"
                      checked={role === "worker"}
                      readOnly
                      style={{ accentColor: "var(--ok)" }}
                    />
                  </div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-3)", marginTop: 4, lineHeight: 1.3 }}>
                    Offer your services across Lahore &amp; complete a 1-min CNIC check — 0% launch fee.
                  </div>
                </button>
              </div>
            </div>

            {/* Additional Fields for Service Provider */}
            {role === "worker" && (
              <div
                style={{
                  background: "var(--ink-0)",
                  padding: 14,
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid var(--ok-border)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                }}
              >
                <div
                  style={{
                    padding: "9px 12px",
                    borderRadius: "var(--r-sm)",
                    background: "var(--ok-soft)",
                    border: "1px solid var(--ok-border)",
                    fontSize: "0.8rem",
                    color: "var(--text-2)",
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <IconShield size={15} style={{ color: "var(--ok-text)", flexShrink: 0 }} aria-hidden="true" />
                  <span>
                    <strong style={{ color: "var(--ok-text)" }}>Step 1 of 2:</strong> Verify your phone now, then upload your CNIC &amp; quick selfie (1 min) to start quoting &amp; listing services.
                  </span>
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "var(--text-2)", marginBottom: 6 }}>
                    {locale === "ur" ? "اپنی سروسز / کیٹیگریز منتخب کریں (ایک یا زیادہ):" : "Select Your Services / Categories (1 or more):"}
                  </label>
                  <div className="quick-chips">
                    {ALL_CATEGORIES.map((item) => {
                      const active = selectedCategories.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleCategory(item.id)}
                          className={`problem-chip-btn ${active ? "active" : ""}`}
                          style={{ minHeight: 34, padding: "4px 10px", fontSize: "0.78rem" }}
                          aria-pressed={active}
                        >
                          {locale === "ur" ? item.ur : item.en}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
                    <label style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--text-2)" }}>
                      {locale === "ur" ? "سروس ایریاز منتخب کریں (ایک یا زیادہ):" : "Lahore Areas You Cover (1 or more):"}
                    </label>
                    <button
                      type="button"
                      onClick={handleAutoPickNearestAreas}
                      disabled={geoPicking}
                      className="btn btn-ghost btn-sm"
                      style={{ fontSize: "0.75rem", padding: "3px 8px" }}
                    >
                      <IconMapPin size={13} />
                      <span>
                        {geoPicking
                          ? locale === "ur" ? "معلوم کیا جا رہا ہے..." : "Locating…"
                          : locale === "ur" ? "قریبی 3 علاقے خودکار چنیں" : "Auto-pick 3 nearest areas"}
                      </span>
                    </button>
                  </div>
                  <div className="quick-chips">
                    {LAHORE_AREA_OPTIONS.map((a) => {
                      const active = selectedAreaIds.includes(a.id);
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => toggleSignupArea(a.id)}
                          className={`problem-chip-btn ${active ? "active" : ""}`}
                          style={{ minHeight: 32, padding: "4px 10px", fontSize: "0.76rem" }}
                          aria-pressed={active}
                        >
                          {a.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Terms checkbox */}
            <label style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={agreedTerms}
                onChange={(e) => setAgreedTerms(e.target.checked)}
                style={{ accentColor: "var(--violet-600)", marginTop: 3, width: 16, height: 16 }}
              />
              <span style={{ fontSize: "0.78rem", color: "var(--text-3)", lineHeight: 1.4 }}>
                I understand that Maddad is an open bulletin board. Payments are settled directly with no escrow or platform guarantee.
              </span>
            </label>

            {formError && (
              <div
                style={{
                  background: "rgba(244, 63, 94, 0.12)",
                  border: "1px solid var(--rose-500)",
                  color: "var(--rose-300)",
                  padding: "8px 12px",
                  borderRadius: "var(--radius-sm)",
                  fontSize: "0.82rem",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <IconAlertCircle size={15} />
                <span>{formError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="btn btn-primary"
              style={{ width: "100%", justifyContent: "center", padding: "12px 18px" }}
            >
              <span>{busy ? "Processing..." : "Create Account & Send Code (رجسٹر کریں)"}</span>
              <IconArrowRight size={16} />
            </button>

            <p style={{ margin: "2px 0 0", fontSize: "0.76rem", color: "var(--text-3)", textAlign: "center", lineHeight: 1.5 }}>
              By continuing, you agree to Madadgaar&apos;s{" "}
              <Link href="/terms" style={{ color: "var(--violet-300)", textDecoration: "underline" }}>
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link href="/privacy" style={{ color: "var(--violet-300)", textDecoration: "underline" }}>
                Privacy Policy
              </Link>
              .
            </p>

            {/* Sign In Button Link to Switch to Sign In Section */}
            <div
              style={{
                marginTop: 8,
                paddingTop: 16,
                borderTop: "1px solid var(--graphite-800)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <span style={{ fontSize: "0.85rem", color: "var(--text-3)" }}>
                Already have an account?
              </span>
              <button
                type="button"
                onClick={handleGoToSignIn}
                className="btn btn-secondary btn-sm"
                style={{ fontSize: "0.82rem" }}
              >
                <span>Sign In to Your Account (لاگ ان کریں)</span>
                <IconArrowRight size={14} />
              </button>
            </div>
          </form>
        ) : (
          /* Section 3: Real Sign In Form */
          <form onSubmit={handleSignInSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div>
              <label
                htmlFor="signin-phone-input"
                style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, color: "var(--text-2)", marginBottom: 6 }}
              >
                Pakistani Mobile Number (موبائل نمبر):
              </label>
              <div style={{ position: "relative" }}>
                <input
                  id="signin-phone-input"
                  type="tel"
                  placeholder="0300 1234567"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                  autoFocus
                  style={{
                    width: "100%",
                    background: "var(--ink-0)",
                    border: "1px solid var(--graphite-600)",
                    borderRadius: "var(--radius-sm)",
                    padding: "11px 14px",
                    paddingInlineStart: 40,
                    paddingInlineEnd: 14,
                    color: "var(--text-1)",
                    fontSize: "0.95rem",
                    outline: "none",
                  }}
                />
                <span
                  style={{
                    position: "absolute",
                    insetInlineStart: 14,
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "var(--text-3)",
                    display: "flex",
                  }}
                >
                  <IconPhone size={16} />
                </span>
              </div>
              <div style={{ fontSize: "0.76rem", color: "var(--text-3)", marginTop: 4 }}>
                Enter your 11-digit mobile number to receive a 6-digit verification code.
              </div>
            </div>

            {/* Delivery Channel Selection */}
            <div>
              <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, color: "var(--text-2)", marginBottom: 8 }}>
                Receive Code Via / کوڈ وصول کرنے کا طریقہ:
              </label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setChannel("whatsapp")}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    padding: "9px 12px",
                    borderRadius: "var(--radius-sm)",
                    border: channel === "whatsapp" ? "2px solid #25D366" : "1px solid var(--graphite-600)",
                    background: channel === "whatsapp" ? "rgba(37, 211, 102, 0.12)" : "var(--ink-0)",
                    color: channel === "whatsapp" ? "#25D366" : "var(--text-2)",
                    fontWeight: channel === "whatsapp" ? 700 : 500,
                    fontSize: "0.86rem",
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                >
                  <IconWhatsApp size={16} aria-hidden="true" />
                  <span>WhatsApp</span>
                  <span style={{ fontSize: "0.68rem", background: "#25D366", color: "#000", padding: "1px 5px", borderRadius: 4, fontWeight: 800 }}>فوری</span>
                </button>
                <button
                  type="button"
                  onClick={() => setChannel("sms")}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    padding: "9px 12px",
                    borderRadius: "var(--radius-sm)",
                    border: channel === "sms" ? "2px solid var(--emerald-400, #34d399)" : "1px solid var(--graphite-600)",
                    background: channel === "sms" ? "rgba(16, 185, 129, 0.12)" : "var(--ink-0)",
                    color: channel === "sms" ? "var(--emerald-300, #6ee7b7)" : "var(--text-2)",
                    fontWeight: channel === "sms" ? 700 : 500,
                    fontSize: "0.86rem",
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                >
                  <IconPhone size={15} />
                  <span>SMS</span>
                </button>
              </div>
            </div>

            {formError && (
              <div
                style={{
                  background: "rgba(244, 63, 94, 0.12)",
                  border: "1px solid var(--rose-500)",
                  color: "var(--rose-300)",
                  padding: "8px 12px",
                  borderRadius: "var(--radius-sm)",
                  fontSize: "0.82rem",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <IconAlertCircle size={15} />
                <span>{formError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="btn btn-primary"
              style={{ width: "100%", justifyContent: "center", padding: "12px 18px" }}
            >
              <span>{busy ? "Sending Code..." : "Send Verification Code (کوڈ حاصل کریں)"}</span>
              <IconArrowRight size={16} />
            </button>

            <p style={{ margin: "2px 0 0", fontSize: "0.76rem", color: "var(--text-3)", textAlign: "center", lineHeight: 1.5 }}>
              By signing in, you agree to Madadgaar&apos;s{" "}
              <Link href="/terms" style={{ color: "var(--violet-300)", textDecoration: "underline" }}>
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link href="/privacy" style={{ color: "var(--violet-300)", textDecoration: "underline" }}>
                Privacy Policy
              </Link>
              .
            </p>

            {/* Sign Up Button Link to Switch to Sign Up Section */}
            <div
              style={{
                marginTop: 8,
                paddingTop: 16,
                borderTop: "1px solid var(--graphite-800)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <span style={{ fontSize: "0.85rem", color: "var(--text-3)" }}>
                Don&apos;t have an account yet?
              </span>
              <button
                type="button"
                onClick={handleGoToSignUp}
                className="btn btn-secondary btn-sm"
                style={{ fontSize: "0.82rem" }}
              >
                <span>Create an Account (نیا اکاؤنٹ)</span>
                <IconArrowRight size={14} />
              </button>
            </div>
          </form>
        )}

        {/* 1-Click Controlled Pilot Test Accounts (Visible only in development or with ?debug=1) */}
        {isDebugMode && (
          <div
            style={{
              marginTop: 20,
              padding: "14px",
              background: "rgba(124, 58, 237, 0.08)",
              border: "1px dashed var(--violet-400)",
              borderRadius: "var(--radius-md)",
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontWeight: 800, fontSize: "0.83rem", color: "var(--violet-200)" }}>
                Controlled Pilot Test Personas (1-Click Sign In)
              </span>
              <span className="pill pill-violet" style={{ fontSize: "0.68rem" }}>Pilot Mode</span>
            </div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-3)", lineHeight: 1.4 }}>
              Click any persona to log in instantly and test live persistent database flows:
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setFormError(null);
                  const res = await switchDemoUserAction("0300 1112233");
                  if (res?.error) {
                    setFormError(res.error);
                    setBusy(false);
                    return;
                  }
                  window.location.href = "/";
                }}
                className="btn btn-secondary btn-sm"
                style={{ justifyContent: "flex-start", padding: "8px 10px" }}
              >
                <IconUser size={15} style={{ color: "var(--violet-400)" }} />
                <div style={{ textAlign: "left" }}>
                  <div style={{ fontWeight: 700, fontSize: "0.78rem" }}>Tariq (Customer)</div>
                  <div style={{ fontSize: "0.68rem", color: "var(--text-3)" }}>0300 1112233</div>
                </div>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setFormError(null);
                  const res = await switchDemoUserAction("0300 7778899");
                  if (res?.error) {
                    setFormError(res.error);
                    setBusy(false);
                    return;
                  }
                  window.location.href = "/";
                }}
                className="btn btn-secondary btn-sm"
                style={{ justifyContent: "flex-start", padding: "8px 10px" }}
              >
                <IconWrench size={15} style={{ color: "var(--emerald-400)" }} />
                <div style={{ textAlign: "left" }}>
                  <div style={{ fontWeight: 700, fontSize: "0.78rem" }}>Akram (Plumber)</div>
                  <div style={{ fontSize: "0.68rem", color: "var(--text-3)" }}>0300 7778899</div>
                </div>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setFormError(null);
                  const res = await switchDemoUserAction("0300 4445566");
                  if (res?.error) {
                    setFormError(res.error);
                    setBusy(false);
                    return;
                  }
                  window.location.href = "/";
                }}
                className="btn btn-secondary btn-sm"
                style={{ justifyContent: "flex-start", padding: "8px 10px" }}
              >
                <IconZap size={15} style={{ color: "var(--amber-400)" }} />
                <div style={{ textAlign: "left" }}>
                  <div style={{ fontWeight: 700, fontSize: "0.78rem" }}>Rashid (Electrician)</div>
                  <div style={{ fontSize: "0.68rem", color: "var(--text-3)" }}>0300 4445566</div>
                </div>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setFormError(null);
                  const res = await switchDemoUserAction("0300 1234567");
                  if (res?.error) {
                    setFormError(res.error);
                    setBusy(false);
                    return;
                  }
                  window.location.href = "/";
                }}
                className="btn btn-secondary btn-sm"
                style={{ justifyContent: "flex-start", padding: "8px 10px" }}
              >
                <IconShield size={15} style={{ color: "var(--cyan-400)" }} />
                <div style={{ textAlign: "left" }}>
                  <div style={{ fontWeight: 700, fontSize: "0.78rem" }}>Fatima (Moderator)</div>
                  <div style={{ fontSize: "0.68rem", color: "var(--text-3)" }}>0300 1234567</div>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* Guest Browse Link */}
        <div style={{ marginTop: 18, textAlign: "center", borderTop: "1px solid var(--graphite-800)", paddingTop: 14 }}>
          <button
            type="button"
            onClick={handleMarketplaceNav}
            className="btn btn-ghost"
            style={{ fontSize: "0.85rem", color: "var(--text-2)" }}
          >
            <span>Or browse jobs as a guest</span>
            <IconArrowRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
