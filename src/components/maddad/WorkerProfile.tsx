"use client";

import React, { useState } from "react";
import {
  IconShield,
  IconCheck,
  IconWrench,
  IconZap,
  IconMapPin,
  IconInfo,
} from "../icons";
import {
  AppUser,
  WorkerProfileData,
  AreaOption,
  CategoryOption,
} from "./types";
import { saveWorkerAction } from "@/app/actions";
import { categoryEmoji } from "./Marketplace";
import { useI18n } from "./I18nContext";

interface WorkerProfileViewProps {
  currentUser: AppUser | null;
  initialProfile: WorkerProfileData | null;
  areas: AreaOption[];
  categories: CategoryOption[];
  showToast: (msg: string) => void;
  onNavigateAuth: () => void;
}

export function WorkerProfileView({
  currentUser,
  initialProfile,
  areas,
  categories,
  showToast,
  onNavigateAuth,
}: WorkerProfileViewProps) {
  const { locale } = useI18n();
  const [displayName, setDisplayName] = useState(currentUser?.display_name || "");
  const [bio, setBio] = useState(initialProfile?.bio || "");
  const [experienceYears, setExperienceYears] = useState(initialProfile?.experience_years ?? 5);
  const [pauseMode, setPauseMode] = useState<"active" | "24h" | "72h" | "indefinite">(
    initialProfile
      ? !initialProfile.accepting_bids
        ? "indefinite"
        : initialProfile.paused_until && new Date(initialProfile.paused_until) > new Date()
        ? "24h"
        : "active"
      : "active",
  );
  const [hideAvatarPublicly, setHideAvatarPublicly] = useState(initialProfile?.hide_avatar_publicly ?? false);
  const [selectedCats, setSelectedCats] = useState<number[]>(initialProfile?.categories || [9]);
  const [selectedAreas, setSelectedAreas] = useState<number[]>(
    initialProfile?.areas || (areas.length > 0 ? [areas[0].id, areas[1]?.id || areas[0].id] : [1, 2, 3]),
  );
  const [saving, setSaving] = useState(false);

  if (!currentUser) {
    return (
      <div style={{ maxWidth: 540, margin: "32px auto", width: "100%", padding: "0 16px" }}>
        <div className="plate" style={{ textAlign: "center", padding: "36px 24px" }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: "50%",
              background: "rgba(124, 58, 237, 0.15)",
              color: "var(--violet-400)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 16px",
            }}
          >
            <IconWrench size={24} />
          </div>
          <h2 style={{ fontSize: "1.2rem", fontWeight: 700, margin: "0 0 8px", color: "var(--text-1)" }}>
            Provider Profile Access
          </h2>
          <p style={{ fontSize: "0.88rem", color: "var(--text-2)", lineHeight: 1.5, margin: "0 0 20px" }}>
            Sign in to manage the services you offer, your Lahore coverage areas, and your availability.
          </p>
          <button type="button" onClick={onNavigateAuth} className="btn btn-primary" style={{ margin: "0 auto" }}>
            Sign In / Switch Persona
          </button>
        </div>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const fd = new FormData();
    fd.set("displayName", displayName.trim());
    fd.set("bio", bio.trim());
    fd.set("experienceYears", String(experienceYears));
    fd.set("acceptingBids", pauseMode === "indefinite" ? "false" : "on");
    fd.set("pauseMode", pauseMode);
    if (hideAvatarPublicly) fd.set("hideAvatarPublicly", "on");
    selectedCats.forEach((c) => fd.append("categoryIds", String(c)));
    selectedAreas.forEach((a) => fd.append("areaIds", String(a)));

    const res = await saveWorkerAction(null, fd);
    setSaving(false);

    if (res?.error) {
      showToast(`Error: ${res.error}`);
    } else {
      showToast("Provider profile and service areas saved!");
    }
  };

  const toggleCategory = (id: number) => {
    setSelectedCats((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id],
    );
  };

  const toggleArea = (id: number) => {
    setSelectedAreas((prev) =>
      prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id],
    );
  };

  const selectAllAreas = () => {
    setSelectedAreas(areas.map((a) => a.id));
  };

  const clearAreas = () => {
    setSelectedAreas([]);
  };

  return (
    <div style={{ maxWidth: 720, margin: "20px auto", width: "100%", padding: "0 12px" }}>
      <form onSubmit={handleSave} className="plate-bolted" style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        {/* Title */}
        <div>
          <h1 style={{ fontSize: "1.35rem", fontWeight: 800, margin: 0, color: "var(--text-1)" }}>
            Service Provider Profile &amp; Zones (سروس پروفائل)
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: "0.85rem", margin: "4px 0 0" }}>
            Choose the services you offer, share your experience, and pick the Lahore neighbourhoods you cover.
          </p>
        </div>

        {/* NADRA & Verification Disclaimer */}
        <div
          style={{
            background: "rgba(245, 158, 11, 0.08)",
            border: "1px solid rgba(245, 158, 11, 0.25)",
            borderLeft: "4px solid var(--amber-400)",
            borderRadius: "var(--radius-sm)",
            padding: "14px 16px",
            fontSize: "0.82rem",
            color: "var(--text-2)",
            lineHeight: 1.5,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--amber-300)", fontWeight: 700, marginBottom: 4 }}>
            <IconShield size={16} />
            <span>Important Verification Notice (تصدیق سے متعلق اہم وضاحت):</span>
          </div>
          Madadgaar does not connect to NADRA or any government database. ID review is an internal document check only. It does not certify skill level, background, or service guarantee. Clients and independent providers transact directly.
        </div>

        {/* Always-on Availability + Timed Pause Snooze */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 10,
            background: "var(--ink-0)",
            padding: "14px 18px",
            borderRadius: "var(--radius-sm)",
            border: "1px solid var(--graphite-700)",
          }}
        >
          <div>
            <label htmlFor="worker-pause-mode" style={{ fontWeight: 700, fontSize: "0.95rem", color: "var(--text-1)", display: "block" }}>
              Request Alerts &amp; Pause Snooze (دستیابی اور الرٹس)
            </label>
            <div style={{ fontSize: "0.8rem", color: "var(--text-3)", marginTop: 2 }}>
              Alerts are ON by default so you never miss nearby Lahore jobs. Snooze anytime when busy.
            </div>
          </div>
          <select
            id="worker-pause-mode"
            value={pauseMode}
            onChange={(e) => setPauseMode(e.target.value as typeof pauseMode)}
            style={{
              background: "var(--ink-1)",
              border: "1px solid var(--graphite-600)",
              borderRadius: "var(--radius-sm)",
              padding: "8px 12px",
              color: "var(--text-1)",
              fontSize: "0.88rem",
            }}
          >
            <option value="active">Active — Receiving nearby Lahore alerts (Default)</option>
            <option value="24h">Pause alerts for 24 hours (auto-resumes)</option>
            <option value="72h">Pause alerts for 3 days (auto-resumes)</option>
            <option value="indefinite">Pause until I return</option>
          </select>

          <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", marginTop: 4 }}>
            <input
              type="checkbox"
              checked={hideAvatarPublicly}
              onChange={(e) => setHideAvatarPublicly(e.target.checked)}
              style={{ width: 18, height: 18, accentColor: "var(--emerald-700)" }}
            />
            <span style={{ fontSize: "0.83rem", color: "var(--text-2)" }}>
              Hide my face photo publicly (show Verified badge only — ideal for female providers)
            </span>
          </label>
        </div>

        {/* Display Name, Bio & Experience */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <label
              htmlFor="worker-display-name"
              style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, color: "var(--text-2)", marginBottom: 6 }}
            >
              Display Name (ظاہر ہونے والا نام):
            </label>
            <input
              id="worker-display-name"
              type="text"
              required
              minLength={2}
              maxLength={60}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={locale === "ur" ? "مثلاً: محمد اکرم" : "e.g. Muhammad Akram"}
              style={{
                width: "100%",
                background: "var(--ink-0)",
                border: "1px solid var(--graphite-600)",
                borderRadius: "var(--radius-sm)",
                padding: "10px 14px",
                color: "var(--text-1)",
                fontSize: "0.9rem",
                outline: "none",
              }}
            />
          </div>

          <div>
            <label
              htmlFor="worker-bio"
              style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, color: "var(--text-2)", marginBottom: 6 }}
            >
              Professional Bio &amp; Specialty (تجربہ اور تعارف):
            </label>
            <textarea
              id="worker-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder={
                locale === "ur"
                  ? "مثلاً: گلبرگ اور ڈی ایچ اے میں لیڈیز درزی / مہندی آرٹسٹ / او لیول ٹیوٹر / ہوم سروسز کا 5 سالہ تجربہ..."
                  : "e.g. Experienced ladies tailor / bridal mehndi artist / O-Level tutor / house shifting & home services across Gulberg and DHA."
              }
              style={{
                width: "100%",
                background: "var(--ink-0)",
                border: "1px solid var(--graphite-600)",
                borderRadius: "var(--radius-sm)",
                padding: "10px 14px",
                color: "var(--text-1)",
                fontFamily: "inherit",
                fontSize: "0.9rem",
                outline: "none",
                lineHeight: 1.5,
              }}
            />
          </div>

          <div>
            <label
              htmlFor="worker-exp"
              style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, color: "var(--text-2)", marginBottom: 6 }}
            >
              Years of Hands-on Experience (تجربہ سالوں میں):
            </label>
            <input
              id="worker-exp"
              type="number"
              min={0}
              max={50}
              value={experienceYears}
              onChange={(e) => setExperienceYears(parseInt(e.target.value, 10) || 0)}
              style={{
                width: 140,
                background: "var(--ink-0)",
                border: "1px solid var(--graphite-600)",
                borderRadius: "var(--radius-sm)",
                padding: "8px 12px",
                color: "var(--text-1)",
                fontSize: "0.95rem",
                outline: "none",
              }}
            />
          </div>
        </div>

        {/* Service Categories Selection */}
        <div>
          <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, color: "var(--text-2)", marginBottom: 8 }}>
            Services You Offer (پیش کردہ سروسز):
          </label>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 10 }}>
            {categories.map((cat) => {
              const isSelected = selectedCats.includes(cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleCategory(cat.id)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "12px 14px",
                    background: isSelected ? "var(--emerald-soft)" : "var(--ink-0)",
                    border: isSelected ? "1px solid var(--emerald-line)" : "1px solid var(--graphite-700)",
                    borderRadius: "var(--radius-sm)",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 8,
                      background: "var(--graphite-2)",
                      border: "1px solid var(--line)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "1.1rem",
                      flexShrink: 0,
                    }}
                    aria-hidden="true"
                  >
                    {categoryEmoji(cat.slug)}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: "0.88rem", color: "var(--text-1)" }}>
                      {cat.name}
                    </div>
                    <div style={{ fontSize: "0.74rem", color: "var(--text-3)" }}>
                      {cat.name_ur || cat.slug}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={isSelected}
                    readOnly
                    style={{ accentColor: "var(--emerald-700)", width: 18, height: 18 }}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Lahore Neighbourhoods Multi-Select */}
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
            <label style={{ fontSize: "0.85rem", fontWeight: 700, color: "var(--text-2)" }}>
              Lahore Service Neighbourhoods (علاقے جہاں آپ کام کرتے ہیں):
            </label>
            <div style={{ display: "flex", gap: 10 }}>
              <button
                type="button"
                onClick={selectAllAreas}
                className="btn btn-ghost btn-sm"
                style={{ fontSize: "0.75rem", padding: "2px 6px" }}
              >
                Select All
              </button>
              <button
                type="button"
                onClick={clearAreas}
                className="btn btn-ghost btn-sm"
                style={{ fontSize: "0.75rem", padding: "2px 6px" }}
              >
                Clear
              </button>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))",
              gap: 8,
              maxHeight: 220,
              overflowY: "auto",
              padding: 10,
              background: "var(--ink-0)",
              border: "1px solid var(--graphite-700)",
              borderRadius: "var(--radius-sm)",
            }}
          >
            {areas.map((area) => {
              const isChecked = selectedAreas.includes(area.id);
              return (
                <label
                  key={area.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "6px 8px",
                    borderRadius: 6,
                    background: isChecked ? "rgba(124, 58, 237, 0.12)" : "transparent",
                    cursor: "pointer",
                    fontSize: "0.82rem",
                    color: isChecked ? "var(--violet-200)" : "var(--text-2)",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => toggleArea(area.id)}
                    style={{ accentColor: "var(--violet-600)" }}
                  />
                  <span>{area.name}</span>
                </label>
              );
            })}
          </div>
          <div style={{ fontSize: "0.76rem", color: "var(--text-3)", marginTop: 6 }}>
            {selectedAreas.length} neighbourhoods selected for job match notifications.
          </div>
        </div>

        {/* Save CTA */}
        <div style={{ display: "flex", justifyContent: "flex-end", paddingTop: 8, borderTop: "1px solid var(--graphite-800)" }}>
          <button
            type="submit"
            disabled={saving}
            className="btn btn-primary"
            style={{ padding: "12px 24px" }}
          >
            <IconCheck size={16} />
            <span>{saving ? "Saving..." : "Save Profile Changes (محفوظ کریں)"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
