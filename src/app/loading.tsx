import React from "react";

export default function Loading() {
  return (
    <>
      <div className="nav-progress-bar" aria-hidden="true" />
      <div style={{ maxWidth: 920, margin: "28px auto 48px", padding: "0 16px" }}>
        <div className="plate-bolted stack-md" aria-busy="true" aria-label="Loading page">
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div className="nav-skeleton" style={{ width: 150, height: 14 }} />
            <div className="nav-skeleton" style={{ width: "58%", height: 28 }} />
            <div className="nav-skeleton" style={{ width: "82%", height: 16 }} />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
            <div className="nav-skeleton" style={{ height: 132 }} />
            <div className="nav-skeleton" style={{ height: 132 }} />
            <div className="nav-skeleton" style={{ height: 132 }} />
          </div>
        </div>
      </div>
    </>
  );
}
