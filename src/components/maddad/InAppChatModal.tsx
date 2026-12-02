"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  IconCheck,
  IconLock,
  IconSend,
  IconShieldCheck,
} from "../icons";
import { Dialog, pkr } from "./shared";
import { useI18n } from "./I18nContext";
import { getJobMessagesAction, sendJobMessageAction, ChatMessageDto } from "@/app/actions";
import type { AppUser } from "./types";

interface InAppChatModalProps {
  open: boolean;
  onClose: () => void;
  jobId: string;
  jobTitle: string;
  area: string;
  isCustomer: boolean;
  counterpartWorkerId?: string | null;
  counterpartName?: string;
  counterpartSubtitle?: string;
  quotedAmount?: number | null;
  onAcceptQuote?: () => void;
  user: AppUser | null;
}

export function InAppChatModal({
  open,
  onClose,
  jobId,
  jobTitle,
  area,
  isCustomer,
  counterpartWorkerId,
  counterpartName,
  counterpartSubtitle,
  quotedAmount,
  onAcceptQuote,
  user,
}: InAppChatModalProps) {
  const { locale } = useI18n();
  const [messages, setMessages] = useState<ChatMessageDto[]>([]);
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);

  const customerQuickReplies = [
    locale === "ur" ? "کیا اس ریٹ میں تمام تفصیلات شامل ہیں؟" : "What is included in this quote?",
    locale === "ur" ? "کیا آپ جلدی یا کسی اور وقت آ سکتے ہیں؟" : "Are you available earlier or on another slot?",
    locale === "ur" ? "آپ کتنی دیر میں پہنچ سکتے ہیں؟" : "How soon can you arrive / start?",
    locale === "ur" ? "ریٹ میں کچھ رعایت ہو سکتی ہے؟" : "Is there any flexibility on this rate?",
  ];

  const workerQuickReplies = [
    locale === "ur" ? "جی بالکل، میں مکمل تیاری کے ساتھ دستیاب ہوں۔" : "Yes, I am available and ready to help.",
    locale === "ur" ? "میں اگلے 30 سے 45 منٹ میں پہنچ سکتا/سکتی ہوں۔" : "I can arrive within 30–45 minutes.",
    locale === "ur" ? "کسی اضافی سامان کی صورت میں پہلے بتا دیا جائے گا۔" : "Any extra materials will be confirmed upfront.",
    locale === "ur" ? "میں آپ کے علاقے کے قریب ہی ہوں۔" : "I am already nearby in your Lahore area.",
  ];

  const quickReplies = isCustomer ? customerQuickReplies : workerQuickReplies;

  const refreshMessages = useCallback(
    async (showLoader = false) => {
      if (!jobId) return;
      if (showLoader) setLoading(true);
      try {
        const data = await getJobMessagesAction(jobId, counterpartWorkerId);
        setMessages(data || []);
      } catch (err: unknown) {
        if (showLoader) {
          setError(err instanceof Error ? err.message : "Failed to load chat history.");
        }
      } finally {
        if (showLoader) setLoading(false);
      }
    },
    [jobId, counterpartWorkerId],
  );

  // Initial fetch + live 4s visibility-aware sync + SSE job-update listener
  useEffect(() => {
    if (!open || !jobId) return;
    setError(null);
    void refreshMessages(true);

    const onJobUpdate = (e: Event) => {
      const detail = (e as CustomEvent<{ jobId?: string }>).detail;
      if (!detail?.jobId || detail.jobId === jobId) {
        void refreshMessages(false);
      }
    };
    window.addEventListener("maddad:job-update", onJobUpdate);

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshMessages(false);
      }
    }, 4500);

    return () => {
      window.removeEventListener("maddad:job-update", onJobUpdate);
      clearInterval(interval);
    };
  }, [open, jobId, refreshMessages]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  if (!open) return null;

  const handleSend = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text || text.length < 2) return;

    setSending(true);
    setError(null);

    const tempId = `temp-${Date.now()}`;
    const myRole = isCustomer ? "customer" : "worker";
    const myName = isCustomer
      ? `You (${area})`
      : user?.display_name?.replace(/^\[DEMO\]\s*/, "") || "You (Provider)";

    const optimisticMsg: ChatMessageDto = {
      id: tempId,
      job_id: jobId,
      sender_id: user?.id || "guest",
      sender_role: myRole,
      sender_name: myName,
      message: text,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimisticMsg]);
    setInputText("");

    try {
      const res = await sendJobMessageAction(jobId, text, counterpartWorkerId);
      if (res?.error) {
        setError(res.error);
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
      } else if (res?.message) {
        setMessages((prev) => prev.map((m) => (m.id === tempId ? res.message! : m)));
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not send message.");
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
    } finally {
      setSending(false);
    }
  };

  const resolvedCounterpartTitle = counterpartName || (isCustomer ? "Local Service Provider" : `Client (${area})`);
  const resolvedCounterpartSub = counterpartSubtitle || (isCustomer ? "Independent provider in Lahore" : "Client in Lahore");

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={
        <div>
          <div style={{ fontSize: "1.05rem", fontWeight: 800, color: "var(--text)" }}>
            {resolvedCounterpartTitle}
          </div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-3)", fontWeight: 500 }}>
            {resolvedCounterpartSub}
          </div>
        </div>
      }
      eyebrow={
        <div style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--emerald-700)" }}>
          <IconLock size={12} aria-hidden="true" />
          <span style={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>
            {locale === "ur" ? "محفوظ ان-ایپ پرائیویٹ چیٹ" : "1:1 Private Masked Chat"}
          </span>
        </div>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", height: "520px", maxHeight: "74vh" }}>
        {/* Context Bar */}
        <div
          style={{
            padding: "10px 14px",
            background: "var(--graphite-1)",
            borderRadius: "var(--r-sm)",
            border: "1px solid var(--line)",
            marginBottom: 10,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 10,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.82rem", color: "var(--text-2)" }}>
            <IconShieldCheck size={16} style={{ color: "var(--emerald-600)", flexShrink: 0 }} aria-hidden="true" />
            <span>
              <strong>{jobTitle}</strong> · {area}
              {quotedAmount ? ` · ${pkr(quotedAmount)}` : ""}
            </span>
          </div>

          {isCustomer && onAcceptQuote && (
            <button type="button" onClick={onAcceptQuote} className="btn btn-primary btn-sm">
              <IconCheck size={14} aria-hidden="true" />
              <span>{locale === "ur" ? "کوٹیشن قبول کریں" : "Accept & Hire"}</span>
            </button>
          )}
        </div>

        {/* Message Stream */}
        <div
          ref={scrollRef}
          style={{
            flex: 1,
            overflowY: "auto",
            padding: "12px",
            display: "flex",
            flexDirection: "column",
            gap: 12,
            background: "var(--ink-1)",
            borderRadius: "var(--r-sm)",
            border: "1px solid var(--line)",
          }}
        >
          <div className="notice notice-privacy" style={{ fontSize: "0.78rem" }}>
            <IconLock size={14} aria-hidden="true" />
            <span>
              <strong>{locale === "ur" ? "مکمل رازداری:" : "Privacy Protected:"}</strong>{" "}
              {locale === "ur"
                ? "فون نمبرز اور گھر کا پتہ پوشیدہ ہیں۔ ریٹ، سامان اور وقت طے کریں — رابطہ صرف ہائر کرنے پر کھلے گا۔"
                : "Phone numbers and street addresses stay masked automatically until you hire."}
            </span>
          </div>

          {loading ? (
            <div style={{ textAlign: "center", padding: 24, color: "var(--text-3)", fontSize: "0.85rem" }}>
              {locale === "ur" ? "پیغامات لوڈ ہو رہے ہیں..." : "Loading conversation…"}
            </div>
          ) : messages.length === 0 ? (
            <div style={{ textAlign: "center", padding: "28px 16px", color: "var(--text-3)" }}>
              <div style={{ fontWeight: 700, fontSize: "0.92rem", color: "var(--text)" }}>
                {locale === "ur" ? "گفتگو شروع کریں" : "Start the conversation"}
              </div>
              <div style={{ fontSize: "0.82rem", marginTop: 4 }}>
                {locale === "ur"
                  ? "کوٹیشن کے متعلق کوئی بھی سوال یا وضاحت یہاں پوچھیں۔"
                  : "Ask about timing, details, or what is included."}
              </div>
            </div>
          ) : (
            messages.map((m) => {
              const isMe = user
                ? m.sender_id === user.id
                : (isCustomer && m.sender_role === "customer") || (!isCustomer && m.sender_role === "worker");

              return (
                <div
                  key={m.id}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: isMe ? "flex-end" : "flex-start",
                    maxWidth: "85%",
                    alignSelf: isMe ? "flex-end" : "flex-start",
                  }}
                >
                  <div style={{ fontSize: "0.72rem", color: "var(--text-3)", marginBottom: 3, paddingInline: 4 }}>
                    {m.sender_name} · {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </div>
                  <div
                    dir="auto"
                    style={{
                      padding: "10px 14px",
                      borderRadius: isMe ? "14px 14px 3px 14px" : "14px 14px 14px 3px",
                      background: isMe ? "var(--emerald-700)" : "var(--graphite-2)",
                      color: isMe ? "#ffffff" : "var(--text)",
                      border: isMe ? "none" : "1px solid var(--line)",
                      fontSize: "0.9rem",
                      lineHeight: 1.5,
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                    }}
                  >
                    {m.message}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {error && <div className="msg msg-error" style={{ marginTop: 8 }}>{error}</div>}

        {/* Quick Reply Pills */}
        <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingTop: 8, paddingBottom: 4, scrollbarWidth: "none" }}>
          {quickReplies.map((qr, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSend(qr)}
              disabled={sending}
              className="problem-chip-btn"
              style={{ minHeight: 32, padding: "4px 12px", fontSize: "0.76rem", whiteSpace: "nowrap" }}
            >
              {qr}
            </button>
          ))}
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          style={{ display: "flex", gap: 8, marginTop: 6, alignItems: "center" }}
        >
          <input
            type="text"
            dir="auto"
            placeholder={locale === "ur" ? "پیغام لکھیں (فون نمبر پوشیدہ رہتا ہے)..." : "Type a message (phone numbers stay masked)…"}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={sending}
            style={{ flex: 1 }}
          />
          <button type="submit" disabled={sending || !inputText.trim()} className="btn btn-primary btn-sm">
            <IconSend size={15} aria-hidden="true" />
            <span>{sending ? "…" : locale === "ur" ? "بھیجیں" : "Send"}</span>
          </button>
        </form>
      </div>
    </Dialog>
  );
}
