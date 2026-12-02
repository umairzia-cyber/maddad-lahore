"use client";

import Link from "next/link";
import React, { useMemo, useState, useEffect, useRef } from "react";
import {
  IconArrowRight,
  IconBanknote,
  IconCalendar,
  IconClock,
  IconFilter,
  IconLock,
  IconMapPin,
  IconPlus,
  IconSearch,
  IconSend,
  IconUsers,
  IconWrench,
  IconZap,
  IconX,
  IconCheck,
  IconRefreshCw,
  IconFileText,
  IconInfo,
  IconShield,
  IconShieldCheck,
  IconAlertCircle,
  IconTag,
  IconPackage,
  IconHome,
  IconGraduationCap,
  IconBriefcase,
  IconStar,
  IconPhone,
  IconWhatsApp,
  IconChevronLeft,
  IconChevronRight,
  IconSparkles,
  IconHelpCircle,
  IconMessageCircle,
  IconBarChart,
  IconRadio,
  IconGrid,
  CategoryIconBadge,
} from "../icons";
import { submitBidAction, submitInquiryAction, getCustomerBidsAction, getUnreadChatCountsAction } from "@/app/actions";
import type { AppUser, AreaOption, CategoryOption, PublicJobItem } from "./types";
import type { BidCard } from "@/lib/bids";
import {
  DemoBadge,
  Dialog,
  EmptyState,
  Field,
  StatusBadge,
  budgetLabel,
  fmtDate,
  plural,
  pkr,
} from "./shared";
import { useI18n } from "./I18nContext";
import { InAppChatModal } from "./InAppChatModal";
import { HireModal } from "./HireModal";
import {
  TechnicianRateCards,
  VERIFIED_PROVIDERS,
  VerifiedProviderCard,
} from "./TechnicianRateCards";

export function CategoryIcon({ slug, size = 18 }: { slug: string; size?: number }) {
  return (
    <CategoryIconBadge
      slug={slug}
      boxSize={Math.max(24, size + 8)}
      iconSize={Math.max(13, size - 2)}
    />
  );
}

export function ListingTypePill({ type }: { type?: string | null }) {
  const t = type || "service_request";
  if (t === "service_offer") {
    return (
      <span className="pill pill-ok" style={{ fontWeight: 700, fontSize: "0.75rem", display: "inline-flex", alignItems: "center", gap: 4 }}>
        <IconCheck size={12} aria-hidden="true" />
        <span>Service Offered</span>
      </span>
    );
  }
  if (t === "job_opportunity") {
    return (
      <span className="pill pill-violet" style={{ fontWeight: 700, fontSize: "0.75rem", display: "inline-flex", alignItems: "center", gap: 4 }}>
        <IconBriefcase size={12} aria-hidden="true" />
        <span>Local Job / Gig</span>
      </span>
    );
  }
  return (
    <span className="pill" style={{ fontWeight: 700, fontSize: "0.75rem", display: "inline-flex", alignItems: "center", gap: 4 }}>
      <IconTag size={12} aria-hidden="true" />
      <span>Help Needed</span>
    </span>
  );
}

export function PriceBadge({ job }: { job: PublicJobItem }) {
  if (job.price && job.price > 0) {
    const isNegotiable = job.pricing_model === "negotiable";
    return (
      <span className="badge-price budget" style={{ fontWeight: 700, fontSize: "0.95rem" }}>
        {pkr(job.price)}{" "}
        {isNegotiable && (
          <span style={{ fontSize: "0.75rem", fontWeight: 500, color: "var(--text-3)" }}>(Negotiable)</span>
        )}
      </span>
    );
  }
  if (job.budget_min || job.budget_max) {
    return (
      <span className="badge-price" style={{ fontWeight: 700, fontSize: "0.92rem", color: "var(--text)" }}>
        {budgetLabel(job.budget_min, job.budget_max)}
      </span>
    );
  }
  if (job.pricing_model === "quote_requested") {
    return <span className="pill pill-status" style={{ fontSize: "0.78rem" }}>Quotes Requested</span>;
  }
  if (job.pricing_model === "contact_for_price") {
    return <span className="pill" style={{ fontSize: "0.78rem" }}>Contact for Price</span>;
  }
  return <span className="pill" style={{ fontSize: "0.78rem" }}>Quote upon inspection</span>;
}

/* ---------------------------------------------------------------- */
/* 1. EDITORIAL CLASSIFIEDS HERO                                    */
/* ---------------------------------------------------------------- */
export function Hero({
  user,
  categories,
  realOpenCount,
  sampleCount,
  onPost,
  onJoin,
  compact,
  onBrowseCategoryRateCards,
}: {
  user: AppUser | null;
  categories?: CategoryOption[];
  realOpenCount: number;
  sampleCount: number;
  onPost: (category?: any) => void;
  onJoin: () => void;
  compact: boolean;
  onBrowseCategoryRateCards?: (categorySlug: string) => void;
}) {
  const { locale } = useI18n();

  const categoryScrollRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [startScrollLeft, setStartScrollLeft] = useState(0);
  const hasMovedRef = useRef(false);

  const scrollCategory = (direction: "left" | "right") => {
    const el = categoryScrollRef.current;
    if (!el) return;
    const delta = 280;
    const sign = direction === "left" ? -1 : 1;
    el.scrollBy({
      left: sign * delta,
      behavior: "smooth",
    });
  };

  const handleCategoryWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.deltaY !== 0 && categoryScrollRef.current) {
      categoryScrollRef.current.scrollLeft += e.deltaY;
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    const el = categoryScrollRef.current;
    if (!el) return;
    setIsDragging(true);
    hasMovedRef.current = false;
    setStartX(e.pageX - el.offsetLeft);
    setStartScrollLeft(el.scrollLeft);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    const el = categoryScrollRef.current;
    if (!el) return;
    const x = e.pageX - el.offsetLeft;
    if (Math.abs(x - startX) > 4) {
      hasMovedRef.current = true;
    }
    el.scrollLeft = startScrollLeft - (x - startX) * 1.5;
  };

  const handleMouseUpOrLeave = () => {
    setIsDragging(false);
  };

  const fallbackCategories = [
    { slug: "beauty-salon", en: "Home Salon, Mehndi & Makeup", ur: "ہوم سیلون، مہندی و میک اپ" },
    { slug: "home-care", en: "Maids, Cleaning & Home Help", ur: "ملازمہ، صفائی و گھریلو مدد" },
    { slug: "tailoring", en: "Tailoring & Stitching (Darzi)", ur: "درزی و سلائی کڑھائی" },
    { slug: "education", en: "Tutoring & Home Tuition", ur: "ٹیوشن، قرآن و تعلیم" },
    { slug: "moving-delivery", en: "Moving, Shifting & Delivery", ur: "شفٹنگ، لوڈر و ڈلیوری" },
    { slug: "events-catering", en: "Events, Catering & Photography", ur: "ایونٹس، کیٹرنگ و فوٹوگرافی" },
    { slug: "appliances", en: "AC, Fridge & Appliances", ur: "اے سی، فریج و اپلائنسز" },
    { slug: "plumbing", en: "Plumbing", ur: "پلمبنگ و سینیٹری" },
    { slug: "electrical", en: "Electrical", ur: "الیکٹریکل و یو پی ایس" },
    { slug: "carpentry", en: "Carpentry & Furniture", ur: "کارپینٹری و فرنیچر" },
    { slug: "painting", en: "Painting & Renovation", ur: "پینٹنگ و تزئین" },
    { slug: "home-repairs", en: "Home Repairs & Handyman", ur: "گھریلو مرمت و ہینڈی مین" },
    { slug: "auto-mechanics", en: "Car & Bike Services", ur: "کار واش و مکینک سروس" },
    { slug: "digital-tech", en: "IT, Design & Digital Help", ur: "کمپیوٹر، ڈیزائن و آئی ٹی" },
    { slug: "jobs-work", en: "Local Jobs, Staff & Gigs", ur: "مقامی ملازمتیں، ڈرائیور و گگز" },
    { slug: "other-services", en: "General Help & Other", ur: "دیگر مقامی سروسز و مدد" },
  ];

  const curatedCategories =
    categories && categories.length > 0
      ? categories.map((c) => ({
          slug: c.slug,
          en: c.name,
          ur: c.name_ur || c.name,
        }))
      : fallbackCategories;

  const showcaseHighlights = [
    {
      slug: "beauty-salon",
      image: "/icons/categories/beauty-salon.png",
      en: "Mehndi & Home Salon",
      ur: "مہندی و ہوم سیلون",
      subEn: "Bridal, party makeup & doorstep parlour",
      subUr: "مہندی، میک اپ اور گھر پر سیلون",
    },
    {
      slug: "tailoring",
      image: "/icons/categories/tailoring.png",
      en: "Darzi & Suit Stitching",
      ur: "درزی و سلائی",
      subEn: "Ladies & gents stitching, alterations",
      subUr: "لیڈیز و جینٹس سلائی اور آلٹریشن",
    },
    {
      slug: "education",
      image: "/icons/categories/education.png",
      en: "Home & Quran Tuition",
      ur: "ہوم و قرآن ٹیوشن",
      subEn: "O/A-Levels, Matric/FSc, Qari & IELTS",
      subUr: "او/اے لیولز، میٹرک اور قرآن ٹیوٹر",
    },
    {
      slug: "home-care",
      image: "/icons/categories/home-care.png",
      en: "Maids & Deep Cleaning",
      ur: "ملازمہ و صفائی",
      subEn: "House help, cooks, sofa & tank wash",
      subUr: "گھریلو صفائی، باورچی اور ٹینکی واش",
    },
    {
      slug: "moving-delivery",
      image: "/icons/categories/moving-delivery.png",
      en: "Shifting & Suzuki Loader",
      ur: "شفٹنگ و لوڈر",
      subEn: "House shifting, Shezore, helpers & delivery",
      subUr: "گھر شفٹنگ، سوزوکی، شہزور اور ڈلیوری",
    },
    {
      slug: "events-catering",
      image: "/icons/categories/events-catering.png",
      en: "Events, Repairs & Gigs",
      ur: "ایونٹس، مرمت و گگز",
      subEn: "Daig/catering, AC, car wash, IT & more",
      subUr: "کیٹرنگ، اے سی، کار واش، آئی ٹی اور مزید",
    },
  ];

  return (
    <section className={`hero ${compact ? "hero-compact" : ""}`} aria-labelledby="hero-title">
      <div className="hero-split">
        {/* Left: Copy & Actions */}
        <div className="hero-copy" style={locale === "ur" ? { overflow: "visible", gap: 12 } : undefined}>
          <span
            className="hero-eyebrow"
            style={locale === "ur" ? { letterSpacing: "normal", lineHeight: 1.6, paddingBottom: 2 } : undefined}
          >
            {locale === "ur" ? "لاہور · ہر کام، آسان" : "Lahore · Har kaam, aasaan."}
          </span>

          <h1
            id="hero-title"
            className="hero-title"
            style={
              locale === "ur"
                ? {
                    fontFamily: "var(--font-urdu)",
                    fontWeight: 750,
                    lineHeight: 1.4,
                    letterSpacing: "normal",
                    paddingBottom: 8,
                    marginBottom: 8,
                    color: "var(--text)",
                  }
                : undefined
            }
          >
            {locale === "ur"
              ? "لاہور میں جو بھی کام ہو، قریبی کاریگروں سے ریٹ لیں"
              : "Anything you need in Lahore, quoted by locals."}
          </h1>

          {!compact && (
            <p
              className="hero-lead"
              style={
                locale === "ur"
                  ? {
                      lineHeight: 1.85,
                      paddingBottom: 8,
                      overflow: "visible",
                    }
                  : undefined
              }
            >
              {locale === "ur"
                ? "مہندی اور ہوم سیلون، صفائی، درزی، ٹیوشن، گھر شفٹنگ، ایونٹس، مرمت یا مقامی گگز — لاہور کے 20 سے زائد علاقوں میں قریبی سروس فراہم کنندگان سے براہ راست پرائیویٹ ریٹ حاصل کریں۔"
                : "From home salon, mehndi, maids, darzi, and tuition to house shifting, events, car care, repairs, and local gigs — compare private quotes across 20+ Lahore neighbourhoods."}
            </p>
          )}

          {/* Dual Action Choices */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
              gap: 14,
              margin: "16px 0 14px",
              width: "100%",
            }}
          >
            {/* OPTION 1: POST REQUEST & COMPARE QUOTES */}
            <div
              style={{
                padding: "18px",
                borderRadius: "var(--r-md)",
                background: "var(--graphite-2)",
                border: "1px solid var(--emerald-line)",
                boxShadow: "var(--sh-2)",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                  <span style={{ fontSize: "0.72rem", textTransform: "uppercase", fontWeight: 800, color: "var(--emerald-700)", letterSpacing: "0.06em" }}>
                    {locale === "ur" ? "مدد چاہیے" : "Need Help"}
                  </span>
                </div>
                <h3 style={{ margin: "0 0 4px", fontSize: "1.05rem", fontWeight: 800, color: "var(--text)" }}>
                  {locale === "ur" ? "اپنی ضرورت پوسٹ کریں اور ریٹس لیں" : "Post What You Need & Compare Quotes"}
                </h3>
                <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--text-2)", lineHeight: 1.5 }}>
                  {locale === "ur"
                    ? "مہندی، درزی، ٹیوشن، صفائی، شفٹنگ یا مرمت؟ 30 سیکنڈ میں پوسٹ کریں اور قریبی لوگوں سے براہ راست ریٹس حاصل کریں۔"
                    : "Need a mehndi artist, darzi, tutor, maid, loader, or repair? Post in 30 seconds and compare private quotes from nearby pros."}
                </p>
              </div>

              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onPost()}
                style={{ width: "100%", justifyContent: "center" }}
              >
                <IconPlus size={16} aria-hidden="true" />
                <span>{locale === "ur" ? "درخواست پوسٹ کریں" : "Post a Request"}</span>
              </button>
            </div>

            {/* OPTION 2: OFFER SERVICES OR FIND LOCAL GIGS */}
            <div
              style={{
                padding: "18px",
                borderRadius: "var(--r-md)",
                background: "var(--graphite-2)",
                border: "1px solid var(--line)",
                boxShadow: "var(--sh-2)",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                  <span style={{ fontSize: "0.72rem", textTransform: "uppercase", fontWeight: 800, color: "var(--warn)", letterSpacing: "0.06em" }}>
                    {locale === "ur" ? "سروس فراہم کریں · لانچ آفر" : "Offer Services · Launch Offer"}
                  </span>
                </div>
                <h3 style={{ margin: "0 0 4px", fontSize: "1.05rem", fontWeight: 800, color: "var(--text)" }}>
                  {locale === "ur" ? "لاہور میں اپنے ہنر سے کام حاصل کریں" : "Find Clients & Gigs Across Lahore"}
                </h3>
                <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--text-2)", lineHeight: 1.5 }}>
                  {locale === "ur"
                    ? "شناختی کارڈ کی تصدیق کریں، لاہور کے علاقے چنیں اور قریبی درخواستوں پر براہ راست ریٹ بھیجیں۔"
                    : "Verify your CNIC in 1 minute, choose your Lahore neighbourhoods, and send private quotes to nearby clients."}
                </p>
              </div>

              <button
                type="button"
                className="btn btn-sm"
                onClick={onJoin}
                style={{ width: "100%", justifyContent: "center" }}
              >
                <IconBriefcase size={15} aria-hidden="true" />
                <span>
                  {user?.is_worker
                    ? locale === "ur"
                      ? "پرووائیڈر ہب کھولیں"
                      : "Open Provider Hub"
                    : locale === "ur"
                    ? "اپنی سروس رجسٹر کریں"
                    : "Offer Your Services"}
                </span>
              </button>
            </div>
          </div>

          <div className="hero-reassurance">
            <span>
              {locale === "ur"
                ? "شناختی کارڈ تصدیق شدہ · پرائیویٹ ریٹس · آپ کے گھر کا پتہ باہمی رضامندی تک خفیہ رہتا ہے"
                : "CNIC-checked pros · Private quotes · Your street address stays hidden until you hire"}
            </span>
          </div>
        </div>

        {/* Right: Everyday Lahore Multi-Category Community Board Showcase */}
        {!compact && (
          <div
            className="hero-photo-frame"
            style={{
              background: "var(--graphite-2)",
              padding: 18,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 14,
            }}
          >
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, gap: 8 }}>
                <span style={{ fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--emerald-700)" }}>
                  {locale === "ur" ? "لاہور میں ہر روزمرہ کی سروس" : "Popular Across Lahore"}
                </span>
                <span className="pill pill-ok" style={{ fontSize: "0.72rem" }}>
                  {curatedCategories.length} {locale === "ur" ? "کیٹیگریز" : "Categories"}
                </span>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                  gap: 10,
                }}
              >
                {showcaseHighlights.map((item) => (
                  <button
                    key={item.slug}
                    type="button"
                    onClick={() => onPost(item.slug)}
                    style={{
                      textAlign: "start",
                      padding: "11px 12px",
                      borderRadius: "var(--r-sm)",
                      background: "var(--graphite-1)",
                      border: "1px solid var(--line)",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      transition: "border-color 0.15s ease, transform 0.15s ease, background 0.15s ease",
                    }}
                  >
                    <div
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 12,
                        overflow: "hidden",
                        background: "#141827",
                        border: "1px solid rgba(167, 139, 250, 0.24)",
                        boxShadow: "0 4px 12px rgba(0, 0, 0, 0.35)",
                        flexShrink: 0,
                      }}
                    >
                      <img
                        src={item.image}
                        alt=""
                        width={48}
                        height={48}
                        aria-hidden="true"
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          display: "block",
                        }}
                      />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
                      <span style={{ fontWeight: 700, fontSize: "0.86rem", color: "var(--text)", lineHeight: 1.25 }}>
                        {locale === "ur" ? item.ur : item.en}
                      </span>
                      <span style={{ fontSize: "0.74rem", color: "var(--text-3)", lineHeight: 1.35 }}>
                        {locale === "ur" ? item.subUr : item.subEn}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="hero-photo-caption" style={{ borderRadius: "var(--r-sm)", borderTop: "1px solid var(--line-soft)", padding: "10px 12px" }}>
              {locale === "ur"
                ? "لاہور کے 20 سے زائد علاقوں میں دستیاب: گلبرگ، ڈی ایچ اے، جوہر ٹاؤن، ماڈل ٹاؤن، بحریہ، کینٹ اور دیگر"
                : "Active across 20+ Lahore areas: Gulberg, DHA, Johar Town, Model Town, Bahria Town, Cantt & more."}
            </div>
          </div>
        )}
      </div>

      {/* Directory Category Strip */}
      <div style={{ borderTop: "1px solid var(--line-soft)", paddingTop: 20, marginTop: 24, position: "relative" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: "0.8rem", textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--text-3)", fontWeight: 700 }}>
              {locale === "ur" ? "مشہور کیٹیگریز" : "Browse by Category"}
            </span>
            <span style={{ fontSize: "0.75rem", color: "var(--violet-300)", opacity: 0.85, fontWeight: 500 }}>
              {locale === "ur" ? "← مزید کیٹیگریز کے لیے اسکرول کریں" : "(Scroll to see more →)"}
            </span>
          </div>

          {/* Quick Scroll Arrow Controls */}
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <button
              type="button"
              onClick={() => scrollCategory("left")}
              aria-label={locale === "ur" ? "بائیں اسکرول کریں" : "Scroll left"}
              title={locale === "ur" ? "بائیں اسکرول کریں" : "Scroll left"}
              style={{
                width: 32,
                height: 32,
                borderRadius: "50%",
                background: "var(--graphite-1)",
                border: "1px solid var(--line)",
                color: "var(--text)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = "var(--violet-400)";
                e.currentTarget.style.background = "var(--graphite-2)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = "var(--line)";
                e.currentTarget.style.background = "var(--graphite-1)";
              }}
            >
              <IconChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={() => scrollCategory("right")}
              aria-label={locale === "ur" ? "دائیں اسکرول کریں" : "Scroll right"}
              title={locale === "ur" ? "دائیں اسکرول کریں" : "Scroll right"}
              style={{
                width: 32,
                height: 32,
                borderRadius: "50%",
                background: "var(--graphite-1)",
                border: "1px solid var(--line)",
                color: "var(--text)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = "var(--violet-400)";
                e.currentTarget.style.background = "var(--graphite-2)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = "var(--line)";
                e.currentTarget.style.background = "var(--graphite-1)";
              }}
            >
              <IconChevronRight size={16} />
            </button>
          </div>
        </div>

        {/* Scrollable Container with Custom Sleek Scrollbar, Mouse Wheel Support & Drag Support */}
        <div
          ref={categoryScrollRef}
          onWheel={handleCategoryWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUpOrLeave}
          onMouseLeave={handleMouseUpOrLeave}
          className="category-scroll-strip"
          style={{
            display: "flex",
            gap: 10,
            overflowX: "auto",
            paddingBottom: 10,
            paddingTop: 4,
            cursor: isDragging ? "grabbing" : "grab",
            userSelect: "none",
          }}
        >
          {curatedCategories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={(e) => {
                if (hasMovedRef.current) {
                  e.preventDefault();
                  return;
                }
                if (onBrowseCategoryRateCards) {
                  onBrowseCategoryRateCards(cat.slug);
                } else {
                  const el = document.getElementById("marketplace-feed");
                  if (el) el.scrollIntoView({ behavior: "smooth" });
                }
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 9,
                padding: "7px 14px 7px 9px",
                borderRadius: "var(--r-sm)",
                background: "var(--graphite-1)",
                border: "1px solid var(--line)",
                boxShadow: "0 2px 6px rgba(0, 0, 0, 0.4)",
                fontSize: "0.87rem",
                color: "var(--text)",
                whiteSpace: "nowrap",
                cursor: "pointer",
                transition: "all 0.15s ease",
                flexShrink: 0,
              }}
            >
              <CategoryIconBadge slug={cat.slug} boxSize={26} iconSize={14} />
              <span style={{ fontWeight: 600 }}>{locale === "ur" ? cat.ur : cat.en}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export function HowItWorks() {
  return null;
}

export function TrustPanel({ onOpenReport }: { onOpenReport?: () => void }) {
  const { locale } = useI18n();

  return (
    <section className="card" style={{ padding: "clamp(24px, 3vw, 36px)", background: "var(--graphite-1)", borderRadius: "var(--r-md)", border: "1px solid var(--line)", marginTop: 24 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
        <IconShieldCheck size={22} style={{ color: "var(--violet-500)" }} />
        <h2 style={{ margin: 0, fontSize: "1.3rem", fontFamily: "var(--font-serif)", fontWeight: 700 }}>
          {locale === "ur" ? "لاہور کمیونٹی کے لیے شفاف اور محفوظ اصول" : "Community Safeguards for Lahore"}
        </h2>
      </div>
      <p style={{ color: "var(--text-2)", fontSize: "0.92rem", lineHeight: 1.6, maxWidth: 900, margin: "0 0 20px" }}>
        {locale === "ur"
          ? "مددگار ایک شفاف لوکل نیٹ ورک ہے۔ ہم کوئی پوشیدہ کمیشن نہیں لیتے، گاہک اور فراہم کنندہ براہ راست بات کرتے ہیں، اور آپ کے گھر کا پتہ باہمی رضامندی تک مکمل محفوظ رہتا ہے۔"
          : "Maddadgaar operates with zero hidden cuts and direct settlement. Exact street addresses stay strictly private until an agreement is reached."}
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
        <div style={{ padding: 14, background: "var(--graphite-2)", borderRadius: "var(--r-sm)", border: "1px solid var(--line-soft)" }}>
          <div style={{ fontWeight: 700, fontSize: "0.92rem", color: "var(--text)", marginBottom: 4 }}>
            {locale === "ur" ? "پتہ کی مکمل رازداری" : "Address Privacy"}
          </div>
          <div style={{ fontSize: "0.84rem", color: "var(--text-2)", lineHeight: 1.5 }}>
            {locale === "ur" ? "صرف علاقہ دکھایا جاتا ہے؛ گھر کا پتہ کبھی پبلک نہیں ہوتا۔" : "Only your neighborhood is public; exact house details stay private."}
          </div>
        </div>
        <div style={{ padding: 14, background: "var(--graphite-2)", borderRadius: "var(--r-sm)", border: "1px solid var(--line-soft)" }}>
          <div style={{ fontWeight: 700, fontSize: "0.92rem", color: "var(--text)", marginBottom: 4 }}>
            {locale === "ur" ? "6 ہندسوں کی فون تصدیق" : "OTP Phone Verification"}
          </div>
          <div style={{ fontSize: "0.84rem", color: "var(--text-2)", lineHeight: 1.5 }}>
            {locale === "ur" ? "ہر اشتہار اور بولی کی تصدیق موبائل OTP سے ہوتی ہے۔" : "Every listing and inquiry is authenticated with a 6-digit code."}
          </div>
        </div>
        <div style={{ padding: 14, background: "var(--graphite-2)", borderRadius: "var(--r-sm)", border: "1px solid var(--line-soft)" }}>
          <div style={{ fontWeight: 700, fontSize: "0.92rem", color: "var(--text)", marginBottom: 4 }}>
            {locale === "ur" ? "براہ راست لین دین" : "Direct Settlement"}
          </div>
          <div style={{ fontSize: "0.84rem", color: "var(--text-2)", lineHeight: 1.5 }}>
            {locale === "ur" ? "کیش، جاز کیش، ایزی پیسہ یا راست (Raast) سے براہ راست فریقین ادائیگی کرتے ہیں۔" : "Pay directly via Cash, JazzCash, EasyPaisa, or Raast once the service is completed."}
          </div>
        </div>
      </div>

      <div style={{ marginTop: 20, paddingTop: 14, borderTop: "1px solid var(--line-soft)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <span style={{ fontSize: "0.84rem", color: "var(--text-3)" }}>
          {locale === "ur" ? "کوئی مسئلہ، دھوکہ دہی، یا شکایت کی اطلاع دیں:" : "Facing an issue or need to report suspicious activity?"}
        </span>
        {onOpenReport ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onOpenReport}
            style={{ color: "var(--bad)" }}
          >
            <IconAlertCircle size={14} aria-hidden="true" />
            <span>{locale === "ur" ? "مسئلہ رپورٹ کریں" : "Report an issue"}</span>
          </button>
        ) : (
          <Link
            href="/contact"
            className="btn btn-secondary btn-sm"
            style={{ color: "var(--bad)", textDecoration: "none" }}
          >
            <IconAlertCircle size={14} aria-hidden="true" />
            <span>{locale === "ur" ? "مسئلہ رپورٹ کریں" : "Report an issue"}</span>
          </Link>
        )}
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- */
/* 2. UNIVERSAL CLASSIFIEDS CARD                                    */
/* ---------------------------------------------------------------- */
export function ListingCard({
  job,
  onOpen,
  ownJob,
}: {
  job: PublicJobItem;
  onOpen: (j: PublicJobItem) => void;
  ownJob: boolean;
}) {
  return (
    <article className="job-card" data-urgent={job.asap ? "true" : "false"}>
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, marginBottom: 10 }}>
          <ListingTypePill type={job.listing_type} />
          <PriceBadge job={job} />
        </div>

        <h3 dir="auto" className="job-title" style={{ marginBottom: 6 }}>
          <Link href={`/jobs/${job.id}`} style={{ color: "var(--text)", textDecoration: "none" }}>
            {job.title}
          </Link>
        </h3>

        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", fontSize: "0.82rem", color: "var(--text-3)", marginBottom: 10 }}>
          <span className="pill" style={{ padding: "2px 8px", fontSize: "0.75rem" }}>{job.category}</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <IconMapPin size={13} style={{ color: "var(--emerald-600)" }} aria-hidden="true" />
            {job.area}, Lahore
          </span>
          <span>· {fmtDate(job.created_at)}</span>
          {ownJob && <span className="pill pill-ok" style={{ fontSize: "0.72rem" }}>Your Listing</span>}
          {job.is_demo && <DemoBadge />}
        </div>

        <p dir="auto" className="job-desc" style={{ margin: 0 }}>
          {job.description}
        </p>
      </div>

      <div className="job-card-foot">
        <span style={{ fontSize: "0.82rem", color: "var(--text-3)" }}>
          {job.listing_type === "service_request"
            ? job.bid_count === 0
              ? "No quotes yet"
              : plural(job.bid_count, "quote received")
            : "Inquiries open"}
        </span>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn btn-sm" onClick={() => onOpen(job)}>
            <span>{ownJob ? "Quick View" : "Quick Bid / Chat"}</span>
          </button>
          <Link href={`/jobs/${job.id}`} className="btn btn-primary btn-sm">
            <span>{ownJob ? "Manage" : "Open"}</span>
            <IconArrowRight size={14} className="rtl-flip" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

/* ---------------------------------------------------------------- */
/* 3. MARKETPLACE VIEW: TABS, FILTERS & GRID                        */
/* ---------------------------------------------------------------- */
export function MarketplaceView({
  jobs,
  categories,
  areas,
  user,
  ownJobIds,
  onOpenJob,
  onPost,
  initialMode,
  initialCategory,
}: {
  jobs: PublicJobItem[];
  categories?: CategoryOption[];
  areas: AreaOption[];
  user: AppUser | null;
  ownJobIds: Set<string>;
  onOpenJob: (j: PublicJobItem) => void;
  onPost?: (cat?: any) => void;
  initialMode?: "requests" | "rate_cards";
  initialCategory?: string;
}) {
  const { locale } = useI18n();
  const [marketplaceMode, setMarketplaceMode] = useState<"requests" | "rate_cards">(initialMode || "requests");
  const [chatProvider, setChatProvider] = useState<VerifiedProviderCard | null>(null);
  const [selectedType, setSelectedType] = useState<string>("all");
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory || "all");
  const [selectedArea, setSelectedArea] = useState<string>("all");
  const [q, setQ] = useState("");
  const CATEGORY_SLUG_MAP: Record<string, string[]> = useMemo(
    () => ({
      plumbing: ["plumbing"],
      electrical: ["electrical"],
      "home-repairs": ["home repairs", "home repairs & handyman", "home repairs & maintenance", "home-repairs"],
      appliances: ["appliances", "ac & appliances", "ac, fridge & appliances", "ac & appliance repair"],
      carpentry: ["carpentry", "carpentry & furniture", "carpentry & woodwork"],
      painting: ["painting", "painting & renovation"],
      education: ["education", "tuition", "tutoring", "tutoring & home tuition", "tutoring & lessons"],
      "jobs-work": ["jobs", "jobs & work", "jobs-work", "local staff", "local jobs, staff & gigs", "skilled jobs & gigs"],
      "beauty-salon": ["beauty", "salon", "mehndi", "beauty-salon", "home salon", "home salon, mehndi & makeup", "home salon & beauty"],
      "home-care": ["home care", "home-care", "maids", "maids, cleaning & home help", "maids & home care"],
      tailoring: ["tailoring", "darzi", "stitching", "tailoring & stitching (darzi)"],
      "moving-delivery": ["moving", "shifting", "delivery", "loader", "moving-delivery", "moving, shifting & delivery"],
      "events-catering": ["events", "catering", "photography", "events-catering", "events, catering & photography"],
      "auto-mechanics": ["auto", "car", "bike", "mechanic", "auto-mechanics", "car & bike services"],
      "digital-tech": ["digital", "it", "design", "digital-tech", "it, design & digital help"],
      "other-services": ["other", "general", "other-services", "general help & other"],
    }),
    [],
  );

  useEffect(() => {
    if (initialMode) setMarketplaceMode(initialMode);
  }, [initialMode]);

  const realJobs = useMemo(() => jobs.filter((j) => !j.is_demo), [jobs]);
  const demoJobs = useMemo(() => jobs.filter((j) => j.is_demo), [jobs]);
  const [showExamples, setShowExamples] = useState(false);

  const visibleSourceJobs = useMemo(
    () => (showExamples ? [...realJobs, ...demoJobs] : realJobs),
    [realJobs, demoJobs, showExamples],
  );

  const categoryOptions = useMemo(() => {
    if (categories && categories.length > 0) {
      return categories.map((c) => ({
        value: c.slug,
        label: locale === "ur" && c.name_ur ? c.name_ur : c.name,
      }));
    }
    const s = new Set<string>();
    jobs.forEach((j) => {
      if (j.category) s.add(j.category);
    });
    return Array.from(s).sort().map((name) => ({ value: name, label: name }));
  }, [categories, jobs, locale]);

  useEffect(() => {
    if (!initialCategory) return;
    setSelectedCategory(initialCategory);
  }, [initialCategory]);

  const filtered = useMemo(() => {
    return visibleSourceJobs.filter((j) => {
      if (selectedType !== "all") {
        const itemType = j.listing_type || "service_request";
        if (itemType !== selectedType) return false;
      }
      if (selectedCategory !== "all") {
        const sel = selectedCategory.toLowerCase();
        const jobCat = j.category.toLowerCase();
        const aliases = CATEGORY_SLUG_MAP[sel] || [sel];
        const catMatches =
          jobCat === sel || aliases.some((a) => jobCat === a || jobCat.includes(a));
        if (!catMatches) return false;
      }
      if (selectedArea !== "all" && j.area.toLowerCase() !== selectedArea.toLowerCase()) return false;
      if (q.trim()) {
        const query = q.toLowerCase();
        const matches =
          j.title.toLowerCase().includes(query) ||
          j.description.toLowerCase().includes(query) ||
          j.area.toLowerCase().includes(query) ||
          j.category.toLowerCase().includes(query);
        if (!matches) return false;
      }
      return true;
    });
  }, [visibleSourceJobs, selectedType, selectedCategory, selectedArea, q, CATEGORY_SLUG_MAP]);

  const typeTabs = [
    { id: "all", labelEn: "All Listings", labelUr: "تمام اشتہارات", Icon: IconGrid },
    { id: "service_request", labelEn: "Help Needed (Hire)", labelUr: "مدد / سروس چاہیے", Icon: IconHelpCircle },
    { id: "service_offer", labelEn: "Services Offered", labelUr: "سروس کی پیشکش", Icon: IconSparkles },
    { id: "job_opportunity", labelEn: "Local Jobs & Gigs", labelUr: "مقامی ملازمت اور گگز", Icon: IconBriefcase },
  ];

  return (
    <div id="marketplace-feed" style={{ display: "flex", flexDirection: "column", gap: 24, width: "100%" }}>
      {/* Primary Marketplace Mode Switcher (only shown when verified rate-card directory has entries) */}
      {VERIFIED_PROVIDERS.length > 0 && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            gap: 12,
            padding: "6px",
            borderRadius: "var(--r-md)",
            background: "var(--graphite-2)",
            border: "1px solid var(--line)",
          }}
        >
          <button
            type="button"
            onClick={() => setMarketplaceMode("requests")}
            className={`btn btn-sm ${marketplaceMode === "requests" ? "btn-primary" : "btn-ghost"}`}
          >
            <span>{locale === "ur" ? "لائیو بولیاں و درخواستیں" : "Live Bidding Requests"} ({realJobs.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setMarketplaceMode("rate_cards")}
            className={`btn btn-sm ${marketplaceMode === "rate_cards" ? "btn-primary" : "btn-ghost"}`}
          >
            <span>{locale === "ur" ? "کاریگروں کے ریٹ کارڈز" : "Verified Providers"} ({VERIFIED_PROVIDERS.length})</span>
          </button>
        </div>
      )}

      {marketplaceMode === "rate_cards" && VERIFIED_PROVIDERS.length > 0 ? (
        <TechnicianRateCards
          user={user}
          areas={areas}
          initialCategory={selectedCategory !== "all" ? selectedCategory : undefined}
          onOpenChatWithProvider={(p) => setChatProvider(p)}
          onPostCustomRequest={(catSlug) => onPost && onPost(catSlug)}
        />
      ) : (
        <>
          {/* Type Tabs */}
          <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4, scrollbarWidth: "none" }}>
            {typeTabs.map((tab) => {
              const active = selectedType === tab.id;
              const TabIcon = tab.Icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedType(tab.id)}
                  style={{
                    padding: "8px 16px",
                    borderRadius: "var(--r-sm)",
                    fontSize: "0.88rem",
                    fontWeight: active ? 700 : 500,
                    background: active ? "var(--violet-600)" : "var(--graphite-1)",
                    color: active ? "#FFFFFF" : "var(--text-2)",
                    border: active ? "1px solid var(--violet-400)" : "1px solid var(--line)",
                    boxShadow: active ? "0 0 12px var(--violet-glow)" : "0 2px 4px rgba(0, 0, 0, 0.3)",
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                    transition: "all 0.15s ease",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 7,
                  }}
                >
                  <TabIcon size={15} aria-hidden="true" style={{ opacity: active ? 1 : 0.85, flexShrink: 0 }} />
                  <span>{locale === "ur" ? tab.labelUr : tab.labelEn}</span>
                </button>
              );
            })}
          </div>

      {/* Filter and Search Bar */}
      <div style={{ padding: "16px", background: "var(--graphite-1)", borderRadius: "var(--r-md)", border: "1px solid var(--line)", boxShadow: "0 4px 12px rgba(0, 0, 0, 0.4)", display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ flex: "1 1 280px", position: "relative", display: "flex", alignItems: "center" }}>
          <IconSearch size={16} style={{ position: "absolute", insetInlineStart: 12, color: "var(--text-3)", pointerEvents: "none" }} />
          <input
            type="search"
            placeholder={
              locale === "ur"
                ? "لاہور میں کچھ بھی تلاش کریں: مہندی، درزی، ٹیوشن، صفائی، شفٹنگ، مرمت، جابز..."
                : "Search anything in Lahore: mehndi, darzi, tutor, shifting, maid, AC, gigs..."
            }
            value={q}
            onChange={(e) => setQ(e.target.value)}
            style={{
              width: "100%",
              padding: "10px 14px",
              paddingInlineStart: 38,
              paddingInlineEnd: 14,
              borderRadius: "var(--r-sm)",
              border: "1px solid var(--line)",
              fontSize: "0.92rem",
              background: "var(--graphite-2)",
            }}
          />
        </div>

        <div style={{ flex: "0 1 230px" }}>
          <select
            aria-label={locale === "ur" ? "کیٹیگری منتخب کریں" : "Filter by category"}
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            style={{ width: "100%", padding: "10px 12px", borderRadius: "var(--r-sm)", border: "1px solid var(--line)", background: "var(--graphite-2)", fontSize: "0.88rem" }}
          >
            <option value="all">{locale === "ur" ? "تمام کیٹیگریز (سب کچھ)" : "All Categories (Everything)"}</option>
            {categoryOptions.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </div>

        <div style={{ flex: "0 1 200px" }}>
          <select
            value={selectedArea}
            onChange={(e) => setSelectedArea(e.target.value)}
            style={{ width: "100%", padding: "10px 12px", borderRadius: "var(--r-sm)", border: "1px solid var(--line)", background: "var(--graphite-2)", fontSize: "0.88rem" }}
          >
            <option value="all">{locale === "ur" ? "تمام لاہور" : "All Lahore Areas"}</option>
            {areas.map((a) => (
              <option key={a.id} value={a.name}>{a.name}</option>
            ))}
          </select>
        </div>

        {(q || selectedCategory !== "all" || selectedArea !== "all" || selectedType !== "all") && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setQ("");
              setSelectedCategory("all");
              setSelectedArea("all");
              setSelectedType("all");
            }}
            style={{ fontSize: "0.82rem" }}
          >
            {locale === "ur" ? "فلٹرز ختم کریں" : "Reset Filters"}
          </button>
        )}
      </div>

      {/* Grid count header + Category Post CTA + Example Lahore Listings toggle */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--text)" }}>
          {filtered.length}{" "}
          {selectedType === "service_request"
            ? locale === "ur" ? "لائیو درخواستیں لاہور میں" : "open requests in Lahore"
            : selectedType === "service_offer"
            ? locale === "ur" ? "سروس آفرز لاہور میں" : "service offers in Lahore"
            : selectedType === "job_opportunity"
            ? locale === "ur" ? "مقامی گگز لاہور میں" : "local gigs in Lahore"
            : locale === "ur" ? "اشتہارات لاہور میں" : "listings across Lahore"}
          {showExamples && demoJobs.length > 0 && (
            <span className="meta" style={{ fontWeight: 500, marginInlineStart: 8 }}>
              ({locale === "ur" ? "مثالیں شامل ہیں" : "includes [DEMO] examples"})
            </span>
          )}
        </div>
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          {selectedCategory !== "all" && onPost && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onPost(selectedCategory)}
            >
              <IconPlus size={14} aria-hidden="true" />
              <span>{locale === "ur" ? "اس کیٹیگری میں پوسٹ کریں" : "Post in this category"}</span>
            </button>
          )}
          {demoJobs.length > 0 && (
            <button
              type="button"
              className={`btn btn-sm ${showExamples ? "btn-secondary" : "btn-ghost"}`}
              onClick={() => setShowExamples((v) => !v)}
            >
              {showExamples
                ? locale === "ur" ? "مثالیں چھپائیں" : "Hide example listings"
                : locale === "ur"
                ? `لاہور کی مثالیں دیکھیں (${demoJobs.length})`
                : `Show example Lahore listings (${demoJobs.length})`}
            </button>
          )}
        </div>
      </div>

      {/* Listings Grid */}
      {filtered.length === 0 ? (
        <div style={{ padding: "48px 24px", textAlign: "center", background: "var(--graphite-1)", borderRadius: "var(--r-md)", border: "1px solid var(--line)" }}>
          <div style={{ width: 48, height: 48, margin: "0 auto 16px", borderRadius: "50%", background: "var(--violet-soft)", color: "var(--violet-500)", display: "grid", placeItems: "center" }}>
            <IconSearch size={22} />
          </div>
          <h3 style={{ fontFamily: "var(--font-serif)", fontSize: "1.25rem", margin: "0 0 8px" }}>
            {selectedType === "service_offer"
              ? locale === "ur" ? "ابھی کوئی سروس آفر موجود نہیں" : "No service offers listed here yet"
              : selectedType === "job_opportunity"
              ? locale === "ur" ? "ابھی کوئی مقامی گگ موجود نہیں" : "No local gigs posted here yet"
              : selectedType === "service_request"
              ? locale === "ur" ? "ابھی کوئی لائیو درخواست موجود نہیں" : "No open requests here yet"
              : locale === "ur" ? "ابھی کوئی لائیو اشتہار موجود نہیں" : "No live Lahore listings yet"}
          </h3>
          <p style={{ color: "var(--text-3)", fontSize: "0.92rem", margin: "0 0 20px" }}>
            {selectedType === "service_offer"
              ? locale === "ur"
                ? "30 سیکنڈ میں اپنی ضرورت پوسٹ کریں — قریبی لاہور کاریگر آپ کو خود پرائیویٹ ریٹ بھیجیں گے۔"
                : "Tell us what you need in 30 seconds — nearby Lahore pros will send you private quotes directly."
              : selectedType === "job_opportunity"
              ? locale === "ur"
                ? "ملازمہ، ڈرائیور، ٹیوٹر یا پارٹ ٹائم مدد چاہیے؟ مقامی گگ پوسٹ کریں اور پرائیویٹ آفرز حاصل کریں۔"
                : "Hiring a maid, driver, tutor, or part-time helper in Lahore? Post a gig to receive private pitches."
              : locale === "ur"
              ? "اپنے علاقے میں پہلی درخواست پوسٹ کریں — قریبی لاہور کاریگر آپ کو پرائیویٹ ریٹ بھیجیں گے۔"
              : "Be the first in your area — post a request and nearby Lahore pros will quote privately."}
          </p>
          <div className="row" style={{ justifyContent: "center", gap: 10, flexWrap: "wrap" }}>
            {onPost && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onPost(selectedCategory !== "all" ? selectedCategory : undefined)}
              >
                <IconPlus size={16} />
                <span>
                  {selectedType === "job_opportunity"
                    ? locale === "ur" ? "مقامی گگ پوسٹ کریں" : "Post a Local Gig"
                    : locale === "ur" ? "درخواست پوسٹ کریں" : "Post a Request"}
                </span>
              </button>
            )}
            {demoJobs.length > 0 && !showExamples && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setShowExamples(true)}
              >
                <span>
                  {locale === "ur"
                    ? `لاہور کی مثالیں دیکھیں (${demoJobs.length})`
                    : `Show example Lahore listings (${demoJobs.length})`}
                </span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 20 }}>
          {filtered.map((j) => (
            <ListingCard key={j.id} job={j} onOpen={onOpenJob} ownJob={ownJobIds.has(j.id)} />
          ))}
        </div>
      )}

      {/* Only show embedded Rate Cards when providers are actually verified & listed */}
      {VERIFIED_PROVIDERS.length > 0 && (
        <div style={{ marginTop: 20, paddingTop: 20, borderTop: "1px solid var(--line)" }}>
          <TechnicianRateCards
            user={user}
            areas={areas}
            onOpenChatWithProvider={(p) => setChatProvider(p)}
            onPostCustomRequest={(catSlug) => onPost && onPost(catSlug)}
          />
        </div>
      )}
    </>
  )}

  {/* Direct Chat with Provider Modal */}
  {chatProvider && (
    <InAppChatModal
      open={true}
      onClose={() => setChatProvider(null)}
      jobId={`inquiry-${chatProvider.id}`}
      jobTitle={`Direct Inquiry: ${chatProvider.trade}`}
      area={chatProvider.primaryArea}
      isCustomer={true}
      counterpartName={`${chatProvider.name} (${chatProvider.trade})`}
      counterpartSubtitle={`${chatProvider.primaryArea} · ★ ${chatProvider.rating.toFixed(1)} · ${chatProvider.experienceYears} yrs exp`}
      quotedAmount={chatProvider.startingRatePkr}
      user={user}
    />
  )}

  {/* Trust & Safeguards */}
  <TrustPanel />
</div>
  );
}

/* ---------------------------------------------------------------- */
/* 4. LISTING DETAILS & INQUIRY / QUOTE MODAL                       */
/* ---------------------------------------------------------------- */
export function JobDialog({
  job,
  user,
  isOwn,
  onClose,
  onSignIn,
  onJoin,
  onBidSent,
}: {
  job: PublicJobItem | null;
  user: AppUser | null;
  isOwn: boolean;
  onClose: () => void;
  onSignIn: () => void;
  onJoin: () => void;
  onBidSent: (msg: string) => void;
}) {
  const { locale } = useI18n();

  // State for inquiry
  const [inquiryMsg, setInquiryMsg] = useState("");
  const [offerPrice, setOfferPrice] = useState("");
  const [senderPhone, setSenderPhone] = useState(user?.phone || "");
  const [submittingInquiry, setSubmittingInquiry] = useState(false);
  const [inquirySuccess, setInquirySuccess] = useState(false);

  // State for provider quoting
  const [bidAmount, setBidAmount] = useState("1500");
  const [bidTiming, setBidTiming] = useState("Within 1 hour");
  const [bidNote, setBidNote] = useState("");
  const [submittingBid, setSubmittingBid] = useState(false);
  const [bidSuccess, setBidSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // State for customer live bids + per-quote unread chat counts
  const [bids, setBids] = useState<BidCard[]>([]);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [loadingBids, setLoadingBids] = useState(false);
  const [bidSort, setBidSort] = useState<"lowest" | "fastest" | "rating" | "newest">("lowest");

  // Bid stats for Price Radar
  const bidStats = useMemo(() => {
    if (!bids || bids.length === 0) return null;
    const amounts = bids.map((b) => b.amount).filter((a) => typeof a === "number" && a > 0);
    if (amounts.length === 0) return null;
    const min = Math.min(...amounts);
    const max = Math.max(...amounts);
    const avg = Math.round(amounts.reduce((sum, a) => sum + a, 0) / amounts.length);
    return { min, max, avg, count: amounts.length };
  }, [bids]);

  // Sorted bids for customer comparison
  const sortedBids = useMemo(() => {
    const copy = [...bids];
    if (bidSort === "lowest") {
      return copy.sort((a, b) => a.amount - b.amount);
    }
    if (bidSort === "fastest") {
      return copy.sort((a, b) => {
        const getMins = (t: string) => {
          const m = (t || "").match(/(\d+)\s*(min|hour|hr)/i);
          if (!m) return 999;
          const val = parseInt(m[1], 10);
          return m[2].toLowerCase().startsWith("h") ? val * 60 : val;
        };
        return getMins(a.timing_text) - getMins(b.timing_text);
      });
    }
    if (bidSort === "rating") {
      return copy.sort((a, b) => (b.rep?.rating_avg ?? 0) - (a.rep?.rating_avg ?? 0));
    }
    return copy.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [bids, bidSort]);

  // Chat & Hire modal state
  const [chatOpen, setChatOpen] = useState(false);
  const [chatCounterpart, setChatCounterpart] = useState<{
    workerId?: string;
    name: string;
    subtitle: string;
    amount?: number | null;
  } | null>(null);

  const [hireModalData, setHireModalData] = useState<{
    bidId: string;
    workerName: string;
    amount: number;
    timingText: string;
  } | null>(null);

  // Load customer bids if isOwn
  React.useEffect(() => {
    setInquiryMsg("");
    setOfferPrice("");
    setInquirySuccess(false);
    setBidSuccess(false);
    setErrorMessage(null);
    setChatOpen(false);
    setHireModalData(null);

    if (job?.id && isOwn) {
      setLoadingBids(true);
      Promise.all([
        getCustomerBidsAction(job.id).catch(() => []),
        getUnreadChatCountsAction(job.id).catch(() => ({})),
      ])
        .then(([res, unread]) => {
          setBids(res || []);
          setUnreadCounts(unread || {});
        })
        .finally(() => setLoadingBids(false));
    } else {
      setBids([]);
      setUnreadCounts({});
    }
  }, [job?.id, isOwn]);

  if (!job) return null;

  const isServiceRequest = (job.listing_type || "service_request") !== "service_offer";

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryMsg.trim() || inquiryMsg.trim().length < 3) {
      setErrorMessage("Please enter a short message for the poster.");
      return;
    }
    setSubmittingInquiry(true);
    setErrorMessage(null);

    const fd = new FormData();
    fd.set("jobId", job.id);
    fd.set("message", inquiryMsg.trim());
    if (offerPrice) fd.set("offerPrice", offerPrice.trim());
    if (senderPhone) fd.set("phone", senderPhone.trim());

    try {
      const res = await submitInquiryAction(null, fd);
      if (res?.error) {
        setErrorMessage(res.error);
      } else {
        setInquirySuccess(true);
        onBidSent(res?.ok || "Inquiry sent successfully!");
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to submit inquiry.");
    } finally {
      setSubmittingInquiry(false);
    }
  };

  const handleBidSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(bidAmount);
    if (!amt || amt < 100) {
      setErrorMessage("Please enter a valid whole rupee quote (min Rs 100).");
      return;
    }
    if (!bidTiming.trim()) {
      setErrorMessage("Please specify your expected arrival time.");
      return;
    }
    setSubmittingBid(true);
    setErrorMessage(null);

    const fd = new FormData();
    fd.set("amount", String(amt));
    fd.set("timingText", bidTiming.trim());
    fd.set("message", bidNote.trim() || "Available in your Lahore area — happy to discuss details.");
    fd.set("inclusions", "");
    fd.set("exclusions", "");

    try {
      const res = await submitBidAction(job.id, null, fd);
      if (res?.error) {
        setErrorMessage(res.error);
      } else {
        setBidSuccess(true);
        onBidSent("Quote submitted successfully to customer!");
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to submit bid.");
    } finally {
      setSubmittingBid(false);
    }
  };

  const quickPricePills = [500, 800, 1000, 1200, 1500, 2000];
  const quickTimingPills = [
    locale === "ur" ? "30 منٹ میں" : "Within 30 mins",
    locale === "ur" ? "1 گھنٹے میں" : "In 1 hour",
    locale === "ur" ? "آج شام" : "Today evening",
    locale === "ur" ? "کل صبح" : "Tomorrow morning",
  ];

  return (
    <>
      <Dialog open={Boolean(job)} onClose={onClose} title={job.title}>
        <div style={{ display: "flex", flexDirection: "column", gap: 18, maxHeight: "80vh", overflowY: "auto", padding: "4px" }}>
          {/* Top Badges */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <ListingTypePill type={job.listing_type} />
            <PriceBadge job={job} />
          </div>

          {/* Location & Metadata */}
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", fontSize: "0.85rem", color: "var(--text-3)", paddingBottom: 12, borderBottom: "1px solid var(--line-soft)" }}>
            <span className="pill">{job.category}</span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <IconMapPin size={14} style={{ color: "var(--violet-500)" }} />
              {job.area}, Lahore
            </span>
            <span>· {locale === "ur" ? `پوسٹ کردہ ${fmtDate(job.created_at)}` : `Posted ${fmtDate(job.created_at)}`}</span>
            <span className="pill pill-ok" style={{ fontSize: "0.75rem", display: "inline-flex", alignItems: "center", gap: 4 }}>
              <IconClock size={11} />
              <span>
                {isServiceRequest
                  ? locale === "ur" ? "ریٹس کے لیے کھلا" : "Open for Quotes"
                  : locale === "ur" ? "براہ راست انکوائری" : "Direct Inquiry"}
              </span>
            </span>
          </div>

          {/* Description */}
          <div>
            <div style={{ fontSize: "0.82rem", textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--text-3)", fontWeight: 700, marginBottom: 6 }}>
              {locale === "ur" ? "کام کی تفصیل" : "Description & Requirements"}
            </div>
            <p style={{ margin: 0, fontSize: "0.95rem", lineHeight: 1.6, color: "var(--text)", whiteSpace: "pre-line" }}>
              {job.description}
            </p>
          </div>

          {/* Location Privacy Shield Notice */}
          <div style={{ padding: "12px 16px", background: "var(--graphite-2)", borderRadius: "var(--r-sm)", border: "1px solid var(--line-soft)", display: "flex", alignItems: "center", gap: 10 }}>
            <IconLock size={16} style={{ color: "var(--violet-500)", flexShrink: 0 }} />
            <span style={{ fontSize: "0.82rem", color: "var(--text-2)" }}>
              {locale === "ur" ? (
                <>
                  <strong>مقام کی رازداری:</strong> گھر کا اصل پتہ بالکل خفیہ ہے۔ سروس فراہم کنندہ کو منتخب کرنے تک صرف علاقہ ({job.area}) ظاہر ہوتا ہے۔
                </>
              ) : (
                <>
                  <strong>Location Privacy:</strong> Exact street address stays strictly private. Only the neighbourhood ({job.area}) is public until you hire someone.
                </>
              )}
            </span>
          </div>

          {/* Error notification */}
          {errorMessage && (
            <div style={{ padding: "10px 14px", background: "rgba(155, 44, 44, 0.08)", border: "1px solid var(--bad)", borderRadius: "var(--r-sm)", color: "var(--bad)", fontSize: "0.85rem" }}>
              {errorMessage}
            </div>
          )}

          {/* ACTION SECTION */}
          {isOwn ? (
            /* ============================================================== */
            /* 1. CUSTOMER'S INDRIVE-STYLE LIVE BIDDING ROOM                  */
            /* ============================================================== */
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {/* Active Auction Radar Banner */}
              <div
                style={{
                  padding: "14px 18px",
                  borderRadius: "var(--r-md)",
                  background: "var(--emerald-soft)",
                  border: "1px solid var(--emerald-line)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 6 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span className="radar-dot" />
                    <span style={{ fontSize: "0.85rem", fontWeight: 800, color: "var(--ok-text)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                      {locale === "ur" ? "ریٹس موصول ہو رہے ہیں" : "Quotes Open"}
                    </span>
                  </div>
                  <span className="pill pill-status" style={{ fontSize: "0.74rem", fontWeight: 700 }}>
                    {bids.length} {locale === "ur" ? "کوٹیشنز موصول" : "Quotes Received"}
                  </span>
                </div>

                <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--text-2)", lineHeight: 1.5 }}>
                  {locale === "ur"
                    ? `لاہور (${job.area}) کے قریبی سروس فراہم کنندگان آپ کی درخواست دیکھ رہے ہیں۔ آپ یہاں پرائیویٹ چیٹ میں بات کر کے اپنی پسند کا ریٹ منتخب کر سکتے ہیں۔`
                    : `Local providers across ${job.area}, Lahore are reviewing your request. Chat privately or accept the quote that fits you best.`}
                </p>
              </div>

              {/* Received Quotes Stream */}
              <div>
                {/* 1. Live Market Price Radar */}
                {bidStats && bidStats.count >= 2 && (
                  <div
                    style={{
                      padding: "14px 18px",
                      borderRadius: "var(--r-md)",
                      background: "var(--graphite-1)",
                      border: "1px solid var(--emerald-line)",
                      marginBottom: 14,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                      <span style={{ fontSize: "0.84rem", fontWeight: 800, color: "var(--ok-text)", display: "flex", alignItems: "center", gap: 6 }}>
                        <IconBarChart size={15} aria-hidden="true" />
                        <span>{locale === "ur" ? "مارکیٹ پرائس ریڈار" : "Market Price Radar"} ({bidStats.count} {locale === "ur" ? "کوٹیشنز" : "Quotes"})</span>
                      </span>
                      <span style={{ fontSize: "0.76rem", color: "var(--text-3)" }}>
                        {locale === "ur" ? "مارکیٹ اوسط کا تخمینہ" : "Real-time quote spread"}
                      </span>
                    </div>

                    {/* Visual Price Spread */}
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, textAlign: "center" }}>
                      <div style={{ padding: "8px", borderRadius: "var(--r-sm)", background: "var(--ok-soft)", border: "1px solid var(--ok-border)" }}>
                        <div style={{ fontSize: "0.72rem", color: "var(--ok-text)", textTransform: "uppercase", fontWeight: 700 }}>
                          {locale === "ur" ? "سب سے کم" : "Lowest Quote"}
                        </div>
                        <div style={{ fontSize: "1.05rem", fontWeight: 800, color: "var(--text)" }}>
                          {pkr(bidStats.min)}
                        </div>
                      </div>
                      <div style={{ padding: "8px", borderRadius: "var(--r-sm)", background: "var(--graphite-2)", border: "1px solid var(--line)" }}>
                        <div style={{ fontSize: "0.72rem", color: "var(--text-3)", textTransform: "uppercase", fontWeight: 700 }}>
                          {locale === "ur" ? "اوسط ریٹ" : "Average Rate"}
                        </div>
                        <div style={{ fontSize: "1.05rem", fontWeight: 800, color: "var(--text)" }}>
                          {pkr(bidStats.avg)}
                        </div>
                      </div>
                      <div style={{ padding: "8px", borderRadius: "var(--r-sm)", background: "var(--graphite-2)", border: "1px solid var(--line)" }}>
                        <div style={{ fontSize: "0.72rem", color: "var(--text-3)", textTransform: "uppercase", fontWeight: 700 }}>
                          {locale === "ur" ? "سب سے زیادہ" : "Highest Quote"}
                        </div>
                        <div style={{ fontSize: "1.05rem", fontWeight: 800, color: "var(--text)" }}>
                          {pkr(bidStats.max)}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                  <div style={{ fontSize: "0.85rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--text-3)" }}>
                    {locale === "ur" ? "موصول شدہ ریٹس" : "Received Quotes"} ({bids.length})
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setChatCounterpart({
                        name: `Private Inquiries · ${job.area}`,
                        subtitle: "Anonymous discussion thread",
                      });
                      setChatOpen(true);
                    }}
                    className="btn btn-ghost btn-sm"
                    style={{ fontSize: "0.78rem", padding: "4px 8px", display: "inline-flex", alignItems: "center", gap: 5 }}
                  >
                    <IconMessageCircle size={13} aria-hidden="true" />
                    <span>{locale === "ur" ? "چیٹ کھولیں" : "Open In-App Chat"}</span>
                  </button>
                </div>

                {/* 2. Quick 1-Tap Sorting Pills */}
                {bids.length > 1 && (
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
                    <span style={{ fontSize: "0.74rem", color: "var(--text-3)", marginRight: 2 }}>
                      {locale === "ur" ? "ترتیب:" : "Sort:"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setBidSort("lowest")}
                      className={`btn btn-sm ${bidSort === "lowest" ? "btn-primary" : "btn-secondary"}`}
                      style={{ padding: "3px 8px", fontSize: "0.76rem", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 4 }}
                    >
                      <IconBanknote size={13} aria-hidden="true" />
                      <span>{locale === "ur" ? "سب سے کم ریٹ" : "Lowest Price"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setBidSort("fastest")}
                      className={`btn btn-sm ${bidSort === "fastest" ? "btn-primary" : "btn-secondary"}`}
                      style={{ padding: "3px 8px", fontSize: "0.76rem", display: "inline-flex", alignItems: "center", gap: 4 }}
                    >
                      <IconZap size={13} aria-hidden="true" />
                      <span>{locale === "ur" ? "جلد آمد (ETA)" : "Fastest Arrival"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setBidSort("rating")}
                      className={`btn btn-sm ${bidSort === "rating" ? "btn-primary" : "btn-secondary"}`}
                      style={{ padding: "3px 8px", fontSize: "0.76rem", display: "inline-flex", alignItems: "center", gap: 4 }}
                    >
                      <IconStar size={12} aria-hidden="true" />
                      <span>{locale === "ur" ? "اعلی ریٹنگ" : "Top Rated"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setBidSort("newest")}
                      className={`btn btn-sm ${bidSort === "newest" ? "btn-primary" : "btn-secondary"}`}
                      style={{ padding: "3px 8px", fontSize: "0.76rem", display: "inline-flex", alignItems: "center", gap: 4 }}
                    >
                      <IconClock size={13} aria-hidden="true" />
                      <span>{locale === "ur" ? "تازہ ترین" : "Newest"}</span>
                    </button>
                  </div>
                )}

                {loadingBids ? (
                  <div style={{ padding: 20, textAlign: "center", color: "var(--text-3)", fontSize: "0.85rem" }}>
                    {locale === "ur" ? "لاہور سے موصول شدہ کوٹیشنز لوڈ ہو رہی ہیں..." : "Loading incoming quotes from Lahore providers..."}
                  </div>
                ) : bids.length === 0 ? (
                  <div
                    style={{
                      padding: "24px 18px",
                      background: "var(--graphite-2)",
                      borderRadius: "var(--r-md)",
                      border: "1px dashed var(--line-soft)",
                      textAlign: "center",
                    }}
                  >
                    <div style={{ width: 40, height: 40, borderRadius: "50%", background: "var(--violet-soft)", color: "var(--violet-400)", display: "grid", placeItems: "center", margin: "0 auto 10px" }}>
                      <IconRadio size={18} aria-hidden="true" />
                    </div>
                    <div style={{ fontWeight: 700, fontSize: "0.95rem", color: "var(--text)", marginBottom: 4 }}>
                      {locale === "ur" ? "ریٹس اور پیشکشوں کا انتظار ہے..." : "Waiting for quotes..."}
                    </div>
                    <p style={{ margin: "0 auto 14px", fontSize: "0.82rem", color: "var(--text-3)", maxWidth: 420 }}>
                      {locale === "ur"
                        ? "آپ کی درخواست قریبی سروس فراہم کنندگان کو بھیج دی گئی ہے۔ جلد ہی ریٹس موصول ہونا شروع ہو جائیں گے۔"
                        : `Your request was shared with available providers near ${job.area}. Quotes typically arrive within 10–30 minutes.`}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setChatCounterpart({
                          name: `Private Inquiries · ${job.area}`,
                          subtitle: "Questions from nearby providers",
                        });
                        setChatOpen(true);
                      }}
                      className="btn btn-secondary btn-sm"
                      style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                    >
                      <IconMessageCircle size={14} aria-hidden="true" />
                      <span>{locale === "ur" ? "پرائیویٹ انکوائری چیٹ چیک کریں" : "Check Private Inquiries"}</span>
                    </button>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    {sortedBids.map((b) => (
                      <div
                        key={b.id}
                        style={{
                          padding: 16,
                          background: "var(--graphite-2)",
                          borderRadius: "var(--r-md)",
                          border: "1px solid var(--line)",
                          boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
                          <div>
                            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                              {b.has_avatar && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={`/files/worker-avatar/${b.worker_id}`}
                                  alt={b.worker_name || "Local Provider"}
                                  style={{ width: 36, height: 36, borderRadius: "50%", objectFit: "cover", border: "1px solid var(--emerald-line)" }}
                                />
                              )}
                              <h4 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800 }}>
                                <Link href={`/providers/${b.worker_id}`} style={{ color: "var(--text)", textDecoration: "underline", textUnderlineOffset: 3 }}>
                                  {b.worker_name || "Local Provider"}
                                </Link>
                              </h4>
                              {b.identity_status === "verified" && (
                                <span className="pill pill-ok" style={{ fontSize: "0.72rem", padding: "2px 6px" }}>
                                  ✓ ID Reviewed
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: "0.82rem", color: "var(--text-3)", marginTop: 2, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                              {b.rep && b.rep.rating_count > 0 && b.rep.rating_avg != null ? (
                                <span style={{ color: "#f59e0b" }}>
                                  ★ {b.rep.rating_avg.toFixed(1)} ({b.rep.rating_count})
                                </span>
                              ) : (
                                <span>{locale === "ur" ? "ابھی کوئی ریویو نہیں" : "No reviews yet"}</span>
                              )}
                              <span>·</span>
                              <span>{plural(b.rep?.completed_as_worker ?? 0, "completed job")}</span>
                              <span>·</span>
                              <span>{b.experience_years ? `${b.experience_years} yrs exp` : "Experienced"}</span>
                              <span>·</span>
                              <span>{b.categories.join(", ") || "Service Provider"}</span>
                            </div>
                          </div>

                          <div style={{ textAlign: "right" }}>
                            <div style={{ fontSize: "1.25rem", fontWeight: 900, color: "var(--emerald-400)", fontFamily: "var(--font-mono)" }}>
                              {pkr(b.amount)}
                            </div>
                            <div style={{ fontSize: "0.75rem", color: "var(--text-3)" }}>
                              {locale === "ur" ? "پیش کردہ ریٹ" : "Quoted rate"}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: "flex", alignItems: "center", gap: 6, margin: "8px 0", fontSize: "0.84rem", color: "var(--text-2)" }}>
                          <IconClock size={13} style={{ color: "var(--violet-400)" }} />
                          <span>
                            <strong>{locale === "ur" ? "آمد کا وقت:" : "Arrival:"}</strong> {b.timing_text}
                          </span>
                        </div>

                        {b.message && (
                          <p style={{ margin: "6px 0 12px", fontSize: "0.86rem", color: "var(--text-2)", lineHeight: 1.4, background: "rgba(0,0,0,0.2)", padding: "8px 10px", borderRadius: "var(--r-sm)" }}>
                            &ldquo;{b.message}&rdquo;
                          </p>
                        )}

                        {/* Dual Action Buttons */}
                        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 10 }}>
                          <button
                            type="button"
                            onClick={() => {
                              setChatCounterpart({
                                workerId: b.worker_id,
                                name: b.worker_name || "Local Provider",
                                subtitle: `${b.categories.join(", ") || "Provider"} · Quote: ${pkr(b.amount)}`,
                                amount: b.amount,
                              });
                              setUnreadCounts((prev) => ({ ...prev, [b.worker_id]: 0 }));
                              setChatOpen(true);
                            }}
                            className="btn btn-secondary btn-sm"
                            style={{ flex: "1 1 140px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }}
                          >
                            <IconMessageCircle size={14} aria-hidden="true" />
                            <span>
                              {locale === "ur" ? "پرائیویٹ چیٹ" : "Private Chat"}
                              {unreadCounts[b.worker_id] ? ` (${unreadCounts[b.worker_id]} new)` : ""}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setHireModalData({
                                bidId: b.id,
                                workerName: b.worker_name || "this provider",
                                amount: b.amount,
                                timingText: b.timing_text,
                              });
                            }}
                            className="btn btn-primary btn-sm"
                            style={{ flex: "1 1 140px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }}
                          >
                            <IconCheck size={14} />
                            <span>{locale === "ur" ? "قبول کریں اور ہائر کریں" : "Accept & Hire"}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : isServiceRequest && user?.is_worker ? (
            /* ============================================================== */
            /* 2. TECHNICIAN FAST 1-CLICK BIDDING & CHAT                      */
            /* ============================================================== */
            <div style={{ padding: 18, background: "var(--graphite-2)", borderRadius: "var(--r-md)", border: "1px solid var(--line)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <h4 style={{ margin: 0, fontFamily: "var(--font-serif)", fontSize: "1.1rem" }}>
                  {locale === "ur" ? "اپنا ریٹ / کوٹیشن بھیجیں" : "Send Your Quote"}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setChatCounterpart({
                      name: `Customer (${job.area})`,
                      subtitle: `Job: ${job.title}`,
                    });
                    setChatOpen(true);
                  }}
                  className="btn btn-ghost btn-sm"
                  style={{ fontSize: "0.78rem", display: "inline-flex", alignItems: "center", gap: 5 }}
                >
                  <IconMessageCircle size={13} aria-hidden="true" />
                  <span>{locale === "ur" ? "پہلے سوال پوچھیں" : "Chat with Customer"}</span>
                </button>
              </div>

              {bidSuccess ? (
                <div style={{ padding: 14, background: "rgba(16, 185, 129, 0.1)", border: "1px solid var(--ok)", borderRadius: "var(--r-sm)", color: "var(--ok)", fontWeight: 600, fontSize: "0.9rem" }}>
                  {locale === "ur"
                    ? `✓ آپ کی ${pkr(Number(bidAmount))} کی کوٹیشن گاہک کو بھیج دی گئی ہے! وہ ریٹس کا موازنہ کر کے آپ سے چیٹ کر سکتے ہیں۔`
                    : `✓ Your quote of ${pkr(Number(bidAmount))} has been sent to the customer! They can compare bids and chat privately with you.`}
                </div>
              ) : (
                <>
                  {/* Anonymous Market Signal (shown ONLY to eligible bidders once >= 2 quotes exist) */}
                  {job.bid_count >= 2 && job.market_lowest_bid != null ? (
                    <div
                      style={{
                        padding: "12px 14px",
                        borderRadius: "var(--r-sm)",
                        background: "rgba(139, 92, 246, 0.08)",
                        border: "1px solid var(--violet-line)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: 8,
                        marginBottom: 12,
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <IconBarChart size={16} style={{ color: "var(--violet-300)", flexShrink: 0 }} aria-hidden="true" />
                        <div>
                          <div style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--violet-300)" }}>
                            {locale === "ur" ? "گمنام مارکیٹ اشارہ" : "Anonymous Market Signal"}
                          </div>
                          <div style={{ fontSize: "0.82rem", color: "var(--text-2)" }}>
                            {locale === "ur"
                              ? `${job.bid_count} کوٹیشنز موصول · اب تک کم ترین: ${pkr(job.market_lowest_bid)}`
                              : `${job.bid_count} quotes sent · Lowest so far: ${pkr(job.market_lowest_bid)}`}
                          </div>
                        </div>
                      </div>
                      <span className="pill pill-violet" style={{ fontSize: "0.72rem", fontWeight: 700 }}>
                        {locale === "ur" ? "شناخت خفیہ" : "Identities Private"}
                      </span>
                    </div>
                  ) : job.bid_count === 0 ? (
                    <div
                      style={{
                        padding: "10px 14px",
                        borderRadius: "var(--r-sm)",
                        background: "rgba(16, 185, 129, 0.08)",
                        border: "1px solid rgba(16, 185, 129, 0.3)",
                        fontSize: "0.82rem",
                        color: "var(--emerald-300)",
                        fontWeight: 700,
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        marginBottom: 12,
                      }}
                    >
                      <IconZap size={14} aria-hidden="true" style={{ flexShrink: 0 }} />
                      <span>
                        {locale === "ur"
                          ? "اس درخواست پر ابھی تک کوئی ریٹ نہیں آیا۔ پہلا ریٹ بھیجیں!"
                          : "Be the first provider to send a quote on this request!"}
                      </span>
                    </div>
                  ) : null}

                  <form onSubmit={handleBidSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  {/* Custom PKR Price input + Quick chips */}
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
                      <label style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--text)" }}>
                        {locale === "ur" ? "اپنا ریٹ درج کریں یا منتخب کریں (PKR):" : "Your Quote (PKR) — Enter custom price or pick a chip:"}
                      </label>
                      <span style={{ fontSize: "0.75rem", color: "var(--text-3)" }}>
                        {locale === "ur" ? "کسٹمر کو صرف یہ رقم نظر آئے گی" : "Whole rupees only"}
                      </span>
                    </div>

                    <div style={{ position: "relative", marginBottom: 8 }}>
                      <span style={{ position: "absolute", insetInlineStart: 12, top: "50%", transform: "translateY(-50%)", fontWeight: 700, color: "var(--emerald-400)", fontSize: "0.95rem" }}>
                        {locale === "ur" ? "روپے" : "Rs."}
                      </span>
                      <input
                        type="number"
                        dir="ltr"
                        placeholder={locale === "ur" ? "اپنی مرضی کی رقم درج کریں مثلاً 2,750" : "Enter any custom amount e.g. 2,750"}
                        value={bidAmount}
                        onChange={(e) => setBidAmount(e.target.value)}
                        style={{ width: "100%", padding: "10px 14px", paddingInlineStart: 46, paddingInlineEnd: 12, borderRadius: "var(--r-sm)", border: "1px solid var(--emerald-line)", background: "var(--input-bg)", fontSize: "1rem", fontWeight: 700, color: "var(--text)" }}
                        required
                      />
                    </div>

                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                      <span style={{ fontSize: "0.74rem", color: "var(--text-3)", marginRight: 2 }}>
                        {locale === "ur" ? "فوری انتخاب:" : "Quick chips:"}
                      </span>
                      {quickPricePills.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setBidAmount(String(p))}
                          className={`btn btn-sm ${bidAmount === String(p) ? "btn-primary" : "btn-secondary"}`}
                          style={{ padding: "4px 10px", fontSize: "0.78rem", fontWeight: 700 }}
                        >
                          {locale === "ur" ? `${p.toLocaleString()} روپے` : `Rs. ${p.toLocaleString()}`}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Custom timing input + Quick chips */}
                  <div>
                    <label style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--text)", display: "block", marginBottom: 6 }}>
                      {locale === "ur" ? "پہنچنے کا وقت (Custom Timing):" : "Expected Arrival Time — Custom schedule or pick a chip:"}
                    </label>

                    <input
                      type="text"
                      placeholder={locale === "ur" ? "مثلاً: 30 منٹ میں / آج شام 5:30 بجے / کل صبح" : "e.g. Within 30 mins / Today 5:30 PM / Tomorrow morning"}
                      value={bidTiming}
                      onChange={(e) => setBidTiming(e.target.value)}
                      style={{ width: "100%", padding: "10px 12px", borderRadius: "var(--r-sm)", border: "1px solid var(--line)", background: "var(--graphite-1)", fontSize: "0.88rem", marginBottom: 8 }}
                      required
                    />

                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                      <span style={{ fontSize: "0.74rem", color: "var(--text-3)", marginRight: 2 }}>
                        {locale === "ur" ? "فوری وقت:" : "Quick ETA:"}
                      </span>
                      {quickTimingPills.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setBidTiming(t)}
                          className={`btn btn-sm ${bidTiming === t ? "btn-primary" : "btn-secondary"}`}
                          style={{ padding: "4px 10px", fontSize: "0.76rem" }}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Short Note */}
                  <div>
                    <label style={{ fontSize: "0.8rem", fontWeight: 700, color: "var(--text-2)", display: "block", marginBottom: 4 }}>
                      {locale === "ur" ? "مختصر نوٹ (اختیاری):" : "Short Note (Optional):"}
                    </label>
                    <input
                      type="text"
                      placeholder={locale === "ur" ? "مثلاً: میں قریبی علاقے میں دستیاب ہوں، تفصیلات پر بات کر سکتے ہیں" : "e.g. Experienced in your area, available today — happy to share details"}
                      value={bidNote}
                      onChange={(e) => setBidNote(e.target.value)}
                      style={{ width: "100%", padding: "8px 12px", borderRadius: "var(--r-sm)", border: "1px solid var(--line)", background: "var(--graphite-1)", fontSize: "0.88rem" }}
                    />
                  </div>

                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 4 }}>
                    <button type="submit" className="btn btn-primary" disabled={submittingBid} style={{ flex: 1 }}>
                      <IconSend size={15} />
                      <span>
                        {submittingBid
                          ? (locale === "ur" ? "کوٹیشن بھیجی جا رہی ہے..." : "Sending Quote...")
                          : (locale === "ur" ? `${pkr(Number(bidAmount) || 0)} کا کوٹ بھیجیں` : `Send Quote for ${pkr(Number(bidAmount) || 0)}`)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setChatCounterpart({
                          name: `Customer (${job.area})`,
                          subtitle: `Job: ${job.title}`,
                        });
                        setChatOpen(true);
                      }}
                      className="btn btn-secondary"
                      style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                    >
                      <IconMessageCircle size={15} aria-hidden="true" />
                      <span>{locale === "ur" ? "پرائیویٹ چیٹ کریں" : "Chat Privately"}</span>
                    </button>
                  </div>
                </form>
                </>
              )}
            </div>
          ) : (
            /* ============================================================== */
            /* 3. GENERAL INQUIRY / NON-WORKER GUEST FORM                     */
            /* ============================================================== */
            <div style={{ padding: 16, background: "var(--graphite-2)", borderRadius: "var(--r-md)", border: "1px solid var(--line)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <h4 style={{ margin: 0, fontFamily: "var(--font-serif)", fontSize: "1.05rem" }}>
                  {locale === "ur" ? "پرائیویٹ انکوائری یا سوال بھیجیں" : "Private Inquiry & Questions"}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      onSignIn();
                      return;
                    }
                    setChatCounterpart({
                      name: `Customer (${job.area})`,
                      subtitle: `Job: ${job.title}`,
                    });
                    setChatOpen(true);
                  }}
                  className="btn btn-ghost btn-sm"
                  style={{ fontSize: "0.78rem", display: "inline-flex", alignItems: "center", gap: 5 }}
                >
                  <IconMessageCircle size={13} aria-hidden="true" />
                  <span>
                    {locale === "ur"
                      ? (user ? "لائیو چیٹ کھولیں" : "چیٹ کے لیے سائن ان کریں")
                      : (user ? "Open Live Chat" : "Sign in to Chat")}
                  </span>
                </button>
              </div>

              {inquirySuccess ? (
                <div style={{ color: "var(--ok)", fontWeight: 600, fontSize: "0.9rem" }}>
                  {locale === "ur"
                    ? "✓ آپ کا پیغام بھیج دیا گیا ہے۔ وہ پرائیویٹ چیٹ میں جائزہ لے کر جواب دے سکتے ہیں۔"
                    : "✓ Your inquiry has been sent to the poster. They can review and reply in private chat."}
                </div>
              ) : (
                <form onSubmit={handleInquirySubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <div>
                    <label style={{ fontSize: "0.8rem", fontWeight: 700, color: "var(--text-2)", display: "block", marginBottom: 4 }}>
                      {locale === "ur" ? "آپ کا پیغام" : "Your Message"}
                    </label>
                    <textarea
                      rows={3}
                      placeholder={
                        locale === "ur"
                          ? "کیا آپ مسئلے کے بارے میں مزید بتا سکتے ہیں؟ کیا آج کا وقت طے ہو سکتا ہے؟"
                          : "Can you share more details about the issue? Can we schedule today?"
                      }
                      value={inquiryMsg}
                      onChange={(e) => setInquiryMsg(e.target.value)}
                      style={{ width: "100%", padding: "8px 10px", borderRadius: "var(--r-sm)", border: "1px solid var(--line)", fontSize: "0.9rem", background: "var(--graphite-1)" }}
                      required
                    />
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div>
                      <label style={{ fontSize: "0.8rem", fontWeight: 700, color: "var(--text-2)", display: "block", marginBottom: 4 }}>
                        {locale === "ur" ? "پیشکش کی رقم (اختیاری)" : "Offer Price (PKR, optional)"}
                      </label>
                      <input
                        type="number"
                        placeholder={locale === "ur" ? "مثلاً: 1500" : "e.g. 1500"}
                        value={offerPrice}
                        onChange={(e) => setOfferPrice(e.target.value)}
                        style={{ width: "100%", padding: "8px 10px", borderRadius: "var(--r-sm)", border: "1px solid var(--line)", background: "var(--graphite-1)" }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: "0.8rem", fontWeight: 700, color: "var(--text-2)", display: "block", marginBottom: 4 }}>
                        {locale === "ur" ? "آپ کا رابطہ نمبر (لاہور)" : "Your Contact Phone (Lahore)"}
                      </label>
                      <input
                        type="tel"
                        placeholder="0300 1234567"
                        value={senderPhone}
                        onChange={(e) => setSenderPhone(e.target.value)}
                        style={{ width: "100%", padding: "8px 10px", borderRadius: "var(--r-sm)", border: "1px solid var(--line)", background: "var(--graphite-1)" }}
                        required
                      />
                    </div>
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={submittingInquiry} style={{ marginTop: 4 }}>
                    <IconSend size={14} />
                    <span>
                      {submittingInquiry
                        ? (locale === "ur" ? "بھیج رہے ہیں..." : "Sending...")
                        : (locale === "ur" ? "پرائیویٹ پیغام بھیجیں" : "Send Private Inquiry")}
                    </span>
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </Dialog>

      {/* Embedded Anonymous In-App Chatroom Modal */}
      {chatOpen && (
        <InAppChatModal
          open={chatOpen}
          onClose={() => setChatOpen(false)}
          jobId={job.id}
          jobTitle={job.title}
          area={job.area}
          isCustomer={isOwn}
          counterpartWorkerId={chatCounterpart?.workerId}
          counterpartName={chatCounterpart?.name}
          counterpartSubtitle={chatCounterpart?.subtitle}
          quotedAmount={chatCounterpart?.amount}
          onAcceptQuote={() => {
            setChatOpen(false);
            const matchingBid = bids.find((b) =>
              chatCounterpart?.workerId
                ? b.worker_id === chatCounterpart.workerId
                : b.worker_name === chatCounterpart?.name || b.amount === chatCounterpart?.amount,
            );
            if (matchingBid) {
              setHireModalData({
                bidId: matchingBid.id,
                workerName: matchingBid.worker_name || "this technician",
                amount: matchingBid.amount,
                timingText: matchingBid.timing_text,
              });
            }
          }}
          user={user}
        />
      )}

      {/* Embedded Hire Modal */}
      {hireModalData && (
        <HireModal
          open={Boolean(hireModalData)}
          onClose={() => setHireModalData(null)}
          jobId={job.id}
          bidId={hireModalData.bidId}
          workerName={hireModalData.workerName}
          amount={hireModalData.amount}
          timingText={hireModalData.timingText}
              onSuccess={() => {
                setHireModalData(null);
                onBidSent("Provider hired successfully! Address revealed and booking active.");
                onClose();
              }}
        />
      )}
    </>
  );
}
