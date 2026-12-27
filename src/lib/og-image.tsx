import { ImageResponse } from "next/og";

export function renderBrandedOgImage(params: {
  eyebrow: string;
  title: string;
  subtitle: string;
}) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #0b1220 0%, #172554 55%, #1e293b 100%)",
          color: "#ffffff",
          padding: "56px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "16px",
                height: "48px",
                borderRadius: "8px",
                background: "linear-gradient(180deg, #c62828, #f07832, #f2c94c)",
              }}
            />
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "24px", fontWeight: 800, letterSpacing: "0.06em" }}>
                SHREE ENTERPRISES
              </span>
              <span style={{ fontSize: "16px", color: "#cbd5e1" }}>
                Rajarampuri, Kolhapur · Amit Gadgil
              </span>
            </div>
          </div>
          <span
            style={{
              background: "#c62828",
              color: "#ffffff",
              fontSize: "16px",
              fontWeight: 700,
              padding: "10px 18px",
              borderRadius: "999px",
            }}
          >
            {params.eyebrow}
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <h1 style={{ fontSize: "54px", fontWeight: 800, lineHeight: 1.1, margin: 0 }}>
            {params.title}
          </h1>
          <p style={{ fontSize: "24px", color: "#cbd5e1", margin: 0, maxWidth: "900px" }}>
            {params.subtitle}
          </p>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "2px solid rgba(255,255,255,0.15)",
            paddingTop: "24px",
            fontSize: "18px",
            color: "#e2e8f0",
          }}
        >
          <span>Call: +91 8446081010 · WhatsApp: +91 7875359705</span>
          <span>www.shreeenterpriseskop.com</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}

