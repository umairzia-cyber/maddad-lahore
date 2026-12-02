"use client";

import { useEffect } from "react";

function isChunkOrSkewError(err: Error | undefined): boolean {
  const msg = `${err?.name || ""} ${err?.message || ""}`;
  return (
    /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed|Failed to find Server Action/i.test(
      msg,
    ) || err?.name === "ChunkLoadError"
  );
}

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!isChunkOrSkewError(error)) return;
    // Automatically recover once when a fresh Vercel deploy invalidates an open tab's JS chunks.
    const key = "madadgaar_chunk_reload_at";
    const last = Number(sessionStorage.getItem(key) || "0");
    if (Date.now() - last > 15_000) {
      sessionStorage.setItem(key, String(Date.now()));
      window.location.reload();
    }
  }, [error]);

  const handleRetry = () => {
    if (typeof window !== "undefined" && isChunkOrSkewError(error)) {
      window.location.reload();
      return;
    }
    reset();
  };

  return (
    <div style={{ maxWidth: 680, margin: "40px auto", padding: "0 16px" }}>
      <div className="plate-bolted stack-md" role="alert">
        <h1 style={{ margin: 0, fontSize: "1.45rem", fontWeight: 800, color: "var(--text)" }}>
          Something went wrong
        </h1>
        <p style={{ margin: 0, color: "var(--text-2)", lineHeight: 1.6 }}>
          A fresh update may have just gone live, or the connection briefly dropped. Click below to reload cleanly.
        </p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-primary" onClick={handleRetry}>
            Try again
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              if (typeof window !== "undefined") window.location.assign("/");
            }}
          >
            Reload Explore
          </button>
        </div>
      </div>
    </div>
  );
}
