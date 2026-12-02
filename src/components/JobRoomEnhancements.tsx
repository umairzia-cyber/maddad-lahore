"use client";

import React, { useState } from "react";
import { ActionForm, Submit } from "@/components/ActionForm";
import { InAppChatModal } from "@/components/maddad/InAppChatModal";
import { updateOpenJobAction, submitBidAction } from "@/app/actions";
import type { AppUser } from "@/components/maddad/types";
import { useI18n } from "@/components/maddad/I18nContext";

export function JobEditDrawer({
  jobId,
  title,
  description,
  budgetMin,
  budgetMax,
}: {
  jobId: string;
  title: string;
  description: string;
  budgetMin: number | null;
  budgetMax: number | null;
}) {
  const { locale } = useI18n();
  const [open, setOpen] = useState(false);

  return (
    <div style={{ marginTop: 12 }}>
      <button type="button" className="btn btn-sm" onClick={() => setOpen((v) => !v)}>
        {open
          ? locale === "ur"
            ? "ترمیم بند کریں"
            : "Close editor"
          : locale === "ur"
          ? "درخواست میں ترمیم کریں"
          : "Edit request details"}
      </button>

      {open && (
        <div style={{ marginTop: 12, padding: 16, borderRadius: "var(--r-sm)", background: "var(--graphite-1)", border: "1px solid var(--line)" }}>
          <ActionForm action={updateOpenJobAction}>
            <input type="hidden" name="jobId" value={jobId} />
            <div className="stack-sm">
              <div className="field">
                <label htmlFor={`edit-title-${jobId}`}>{locale === "ur" ? "عنوان" : "Title"}</label>
                <input id={`edit-title-${jobId}`} name="title" type="text" dir="auto" required minLength={5} maxLength={120} defaultValue={title} />
              </div>
              <div className="field">
                <label htmlFor={`edit-desc-${jobId}`}>{locale === "ur" ? "تفصیل" : "Description"}</label>
                <textarea id={`edit-desc-${jobId}`} name="description" dir="auto" required minLength={20} maxLength={2000} defaultValue={description} />
              </div>
              <div className="grid grid-2">
                <div className="field">
                  <label htmlFor={`edit-min-${jobId}`}>{locale === "ur" ? "کم از کم بجٹ (روپے)" : "Budget min (PKR)"}</label>
                  <input id={`edit-min-${jobId}`} name="budgetMin" type="number" min={100} step={50} defaultValue={budgetMin ?? ""} />
                </div>
                <div className="field">
                  <label htmlFor={`edit-max-${jobId}`}>{locale === "ur" ? "زیادہ سے زیادہ بجٹ (روپے)" : "Budget max (PKR)"}</label>
                  <input id={`edit-max-${jobId}`} name="budgetMax" type="number" min={100} step={50} defaultValue={budgetMax ?? ""} />
                </div>
              </div>
              <div className="row" style={{ marginTop: 6 }}>
                <Submit className="btn btn-primary btn-sm">{locale === "ur" ? "تبدیلیاں محفوظ کریں" : "Save changes"}</Submit>
              </div>
            </div>
          </ActionForm>
        </div>
      )}
    </div>
  );
}

export function JobChatTrigger({
  jobId,
  jobTitle,
  area,
  isCustomer,
  counterpartWorkerId,
  counterpartName,
  quotedAmount,
  user,
  label,
}: {
  jobId: string;
  jobTitle: string;
  area: string;
  isCustomer: boolean;
  counterpartWorkerId?: string | null;
  counterpartName?: string;
  quotedAmount?: number | null;
  user: AppUser | null;
  label?: string;
}) {
  const { locale } = useI18n();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" className="btn btn-sm" onClick={() => setOpen(true)}>
        <span>💬</span>
        <span>{label || (locale === "ur" ? "پرائیویٹ چیٹ" : "Private Chat")}</span>
      </button>
      <InAppChatModal
        open={open}
        onClose={() => setOpen(false)}
        jobId={jobId}
        jobTitle={jobTitle}
        area={area}
        isCustomer={isCustomer}
        counterpartWorkerId={counterpartWorkerId}
        counterpartName={counterpartName}
        quotedAmount={quotedAmount}
        user={user}
      />
    </>
  );
}

export function QuickBidForm({
  jobId,
  existingBid,
}: {
  jobId: string;
  existingBid: {
    amount: number;
    timing_text: string;
    message: string;
    inclusions: string;
    exclusions: string;
  } | null;
}) {
  const { locale } = useI18n();
  const [amount, setAmount] = useState<string>(existingBid?.amount ? String(existingBid.amount) : "");
  const [timingText, setTimingText] = useState<string>(existingBid?.timing_text ?? "");
  const [inclusions, setInclusions] = useState<string>(existingBid?.inclusions ?? "");
  const [exclusions, setExclusions] = useState<string>(existingBid?.exclusions ?? "");

  const bindSubmitBid = submitBidAction.bind(null, jobId);

  const etaPresets = [
    locale === "ur" ? "30 منٹ میں" : "Within 30 mins",
    locale === "ur" ? "1 گھنٹے میں" : "In 1 hour",
    locale === "ur" ? "آج شام 5 بجے" : "Today evening",
    locale === "ur" ? "کل صبح" : "Tomorrow morning",
  ];

  return (
    <ActionForm action={bindSubmitBid}>
      <div className="stack">
        <div className="field">
          <label htmlFor="amount">{locale === "ur" ? "آپ کا ریٹ / فیس (روپے)" : "Your total quote (whole PKR)"}</label>
          <input
            id="amount"
            name="amount"
            type="number"
            inputMode="numeric"
            min={100}
            step={50}
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={locale === "ur" ? "مثلاً: 1500" : "e.g. 1500"}
          />
          <div className="quick-chips">
            {[1000, 1500, 2000, 2500, 3500].map((val) => (
              <button
                key={val}
                type="button"
                className={`problem-chip-btn ${amount === String(val) ? "active" : ""}`}
                style={{ minHeight: 32, padding: "4px 10px", fontSize: "0.78rem" }}
                onClick={() => setAmount(String(val))}
              >
                Rs {val.toLocaleString("en-PK")}
              </button>
            ))}
          </div>
          <p className="hint">
            {locale === "ur"
              ? "اپنا ریٹ درج کریں۔ لانچ آفر: 0% پلیٹ فارم فیس۔"
              : "Enter your offer in rupees. Launch offer: 0% platform fee."}
          </p>
        </div>

        <div className="field">
          <label htmlFor="timingText">{locale === "ur" ? "دستیابی / پہنچنے کا وقت" : "Availability / arrival window"}</label>
          <input
            id="timingText"
            name="timingText"
            type="text"
            dir="auto"
            required
            minLength={3}
            maxLength={120}
            value={timingText}
            onChange={(e) => setTimingText(e.target.value)}
            placeholder={locale === "ur" ? "مثلاً: 45 منٹ میں / آج شام 5 بجے / کل صبح" : "e.g. Within 45 minutes / Today evening / Tomorrow morning"}
          />
          <div className="quick-chips">
            {etaPresets.map((preset) => (
              <button
                key={preset}
                type="button"
                className={`problem-chip-btn ${timingText === preset ? "active" : ""}`}
                style={{ minHeight: 32, padding: "4px 10px", fontSize: "0.78rem" }}
                onClick={() => setTimingText(preset)}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label htmlFor="message">{locale === "ur" ? "کسٹمر کے نام پیغام" : "Message to client"}</label>
          <textarea
            id="message"
            name="message"
            dir="auto"
            required
            minLength={5}
            maxLength={800}
            defaultValue={existingBid?.message ?? ""}
            placeholder={
              locale === "ur"
                ? "اپنے تجربے، کام کے انداز اور دستیابی کے بارے میں مختصر لکھیں..."
                : "Briefly share your relevant experience, what is included, and how you can help…"
            }
          />
        </div>

        <div className="grid grid-2">
          <div className="field">
            <label htmlFor="inclusions">{locale === "ur" ? "شامل ہے (اختیاری)" : "What's included (optional)"}</label>
            <input
              id="inclusions"
              name="inclusions"
              type="text"
              dir="auto"
              maxLength={500}
              value={inclusions}
              onChange={(e) => setInclusions(e.target.value)}
              placeholder={locale === "ur" ? "مثلاً: مکمل سروس اور ہوم وزٹ" : "e.g. Full service & doorstep visit"}
            />
          </div>
          <div className="field">
            <label htmlFor="exclusions">{locale === "ur" ? "شامل نہیں (اختیاری)" : "Not included (optional)"}</label>
            <input
              id="exclusions"
              name="exclusions"
              type="text"
              dir="auto"
              maxLength={500}
              value={exclusions}
              onChange={(e) => setExclusions(e.target.value)}
              placeholder={locale === "ur" ? "مثلاً: اضافی سامان یا میٹریل" : "e.g. Extra materials or supplies if needed"}
            />
          </div>
        </div>

        <div className="quick-chips">
          <button
            type="button"
            className="problem-chip-btn"
            style={{ minHeight: 32, padding: "4px 10px", fontSize: "0.78rem" }}
            onClick={() => {
              setInclusions("Service fee only");
              setExclusions("Materials or extras billed separately");
            }}
          >
            {locale === "ur" ? "صرف سروس فیس (سامان علیحدہ)" : "Preset: Service fee only (extras separate)"}
          </button>
          <button
            type="button"
            className="problem-chip-btn"
            style={{ minHeight: 32, padding: "4px 10px", fontSize: "0.78rem" }}
            onClick={() => {
              setInclusions("All-inclusive package with doorstep visit");
              setExclusions("None unless additional work is requested");
            }}
          >
            {locale === "ur" ? "مکمل پیکج (ہوم وزٹ شامل)" : "Preset: All-inclusive doorstep service"}
          </button>
        </div>

        <div>
          <Submit className="btn btn-primary">{existingBid ? "Update quote" : "Send quote"}</Submit>
        </div>
      </div>
    </ActionForm>
  );
}
