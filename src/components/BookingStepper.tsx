"use client";

import React, { useState } from "react";
import { IconCheck, IconLock, IconShieldCheck } from "@/components/icons";

const STEPS = [
  { key: "awarded", label: "Hired", sub: "Address unlocked" },
  { key: "in_progress", label: "Work Started", sub: "Technician arrived" },
  { key: "completion_requested", label: "Inspection", sub: "Confirm completion" },
  { key: "completed", label: "Completed", sub: "Leave a review" },
] as const;

const STEP_INDEX: Record<string, number> = {
  awarded: 0,
  in_progress: 1,
  completion_requested: 2,
  completed: 3,
};

export function BookingStepper({
  status,
  completionCode,
  isCustomer,
}: {
  status: string;
  completionCode?: string | null;
  isCustomer: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const currentIdx = STEP_INDEX[status] ?? -1;
  const isTerminalIssue = status === "cancelled" || status === "disputed";

  const copyCode = async () => {
    if (!completionCode) return;
    try {
      await navigator.clipboard.writeText(completionCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="milestone-card">
      <div className="row-between" style={{ marginBottom: 12 }}>
        <strong style={{ fontSize: "0.92rem", display: "inline-flex", alignItems: "center", gap: 6 }}>
          <IconShieldCheck size={17} style={{ color: "var(--emerald-600)" }} aria-hidden="true" />
          Booking Progress
        </strong>
        {isTerminalIssue && (
          <span className={`pill ${status === "disputed" ? "pill-bad" : "pill-warn"}`}>
            {status === "disputed" ? "Under Moderator Review" : "Cancelled"}
          </span>
        )}
      </div>

      {!isTerminalIssue && (
        <ol className="milestone-stepper" aria-label="Booking stages">
          {STEPS.map((step, idx) => {
            const done = currentIdx > idx || (status === "completed" && idx === 3);
            const active = currentIdx === idx && status !== "completed";
            return (
              <li key={step.key} className="milestone-step" data-done={done} data-active={active}>
                <span className="milestone-dot" aria-hidden="true">
                  {done ? <IconCheck size={14} /> : idx + 1}
                </span>
                <div className="milestone-text">
                  <span className="milestone-label">{step.label}</span>
                  <span className="milestone-sub">{step.sub}</span>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {isCustomer && completionCode && !isTerminalIssue && status !== "completed" && (
        <div className="completion-code-panel">
          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--text)", display: "flex", alignItems: "center", gap: 6 }}>
              <IconLock size={14} style={{ color: "var(--emerald-600)" }} aria-hidden="true" />
              Your 4-Digit Completion Code
            </div>
            <p className="hint" style={{ marginTop: 4 }}>
              Share this code with the technician <strong>only after</strong> you inspect the work and are satisfied.
            </p>
          </div>
          <div className="row" style={{ gap: 10 }}>
            <span className="completion-code-box notranslate" translate="no" dir="ltr">
              {completionCode}
            </span>
            <button type="button" className="btn btn-sm" onClick={copyCode}>
              {copied ? "Copied!" : "Copy"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
