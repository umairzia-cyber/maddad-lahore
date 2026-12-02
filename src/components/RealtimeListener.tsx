"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/**
 * Lightweight authenticated SSE client.
 * Keeps header/mobile-dock unread notification badges live and triggers router.refresh()
 * when an active job room receives a new bid, chat message, or booking transition.
 */
export function RealtimeListener({ enabled, jobId }: { enabled: boolean; jobId?: string }) {
  const router = useRouter();
  const lastJobFingerprint = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled || typeof window === "undefined" || typeof EventSource === "undefined") return;

    let es: EventSource | null = null;
    let closed = false;

    const connect = () => {
      if (closed || document.visibilityState === "hidden") return;
      const url = jobId ? `/api/events?jobId=${encodeURIComponent(jobId)}` : "/api/events";
      es = new EventSource(url);

      const handlePayload = (ev: MessageEvent) => {
        try {
          const data = JSON.parse(ev.data) as {
            unread?: number;
            job?: { status: string; bidCount: number; messageCount: number } | null;
          };
          if (typeof data.unread === "number") {
            window.dispatchEvent(new CustomEvent("maddad:unread", { detail: { unread: data.unread } }));
          }
          if (jobId && data.job) {
            const fp = `${data.job.status}:${data.job.bidCount}:${data.job.messageCount}`;
            if (lastJobFingerprint.current !== null && lastJobFingerprint.current !== fp) {
              router.refresh();
              window.dispatchEvent(new CustomEvent("maddad:job-update", { detail: { jobId, ...data.job } }));
            }
            lastJobFingerprint.current = fp;
          }
        } catch {
          // ignore malformed SSE frames
        }
      };

      es.addEventListener("snapshot", handlePayload);
      es.addEventListener("update", handlePayload);
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        es?.close();
        es = null;
      } else if (!es) {
        connect();
      }
    };

    connect();
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      closed = true;
      document.removeEventListener("visibilitychange", onVisibility);
      es?.close();
    };
  }, [enabled, jobId, router]);

  return null;
}
