import { ImageResponse } from "next/og";
export const alt =
  "TexZora Cloud — Cloud Software That Moves Business Forward.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function Image() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "65px 78px",
        background: "linear-gradient(120deg,#ffffff 15%,#eff6ff 65%,#bfdbfe)",
        color: "#0b1e42",
        fontFamily: "sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          fontSize: 38,
          fontWeight: 700,
          color: "#2563eb",
        }}
      >
        ↑ TexZora{" "}
        <span
          style={{
            fontSize: 19,
            fontWeight: 400,
            marginLeft: 12,
            marginTop: 15,
          }}
        >
          CLOUD
        </span>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          fontSize: 76,
          fontWeight: 600,
          letterSpacing: -4,
          lineHeight: 1.08,
        }}
      >
        <span>Cloud Software That</span>
        <span>Moves Business</span>
        <span style={{ color: "#2563eb" }}>Forward.</span>
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 18,
          color: "#475569",
        }}
      >
        <span>Thoughtfully built. Beautifully connected.</span>
        <span>texzora.cloud ↗</span>
      </div>
    </div>,
    { ...size },
  );
}
