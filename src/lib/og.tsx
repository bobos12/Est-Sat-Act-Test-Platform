import { ImageResponse } from "next/og";

export const ogSize = { width: 1200, height: 630 };

/** 1200×630 share card: logo, headline, supporting line. Default font only (no network fetch at build). */
export function ogCard({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle: string }) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "72px 80px", background: "#0A0F1C", color: "#fff", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <svg width="64" height="64" viewBox="0 0 32 32">
            <path d="M21.18 4.74A12.4 12.4 0 1 0 27.26 10.82" fill="none" stroke="#6AA4FF" strokeWidth="2.6" />
            <path d="M19.46 9.57A7.3 7.3 0 1 0 22.43 12.54" fill="none" stroke="#6AA4FF" strokeWidth="2.6" />
            <circle cx="16" cy="16" r="3.3" fill="#6AA4FF" />
            <path d="M16 16L17.45 13.21L23.81 6.84L25.16 8.19L18.79 14.55ZM23.04 8.33L23.04 4.37L27 0.41L27 4.37ZM23.67 8.96L27.63 8.96L31.59 5L27.63 5Z" fill="#fff" stroke="#fff" strokeWidth="0.5" strokeLinejoin="round" />
          </svg>
          <div style={{ display: "flex", fontSize: 44, fontWeight: 700, letterSpacing: -1.5 }}>
            Target<span style={{ color: "#6AA4FF" }}>Score</span>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ display: "flex", fontSize: 26, letterSpacing: 3, textTransform: "uppercase", color: "#6AA4FF" }}>{eyebrow}</div>
          <div style={{ display: "flex", fontSize: 76, fontWeight: 700, lineHeight: 1.04, letterSpacing: -2.5, maxWidth: 1000 }}>{title}</div>
          <div style={{ display: "flex", fontSize: 32, color: "#C8D1E2", maxWidth: 980, lineHeight: 1.35 }}>{subtitle}</div>
        </div>
        <div style={{ display: "flex", height: 8, width: 160, background: "#1559ED", borderRadius: 4 }} />
      </div>
    ),
    ogSize,
  );
}
