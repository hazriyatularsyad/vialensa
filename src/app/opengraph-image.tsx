import { ImageResponse } from "next/og";

export const alt = "Vialensa, album foto acara dari HP para tamu";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The preview a chat app shows when the link is shared. */
export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#000", color: "#fff" }}>
        <div style={{ fontSize: 148 }}>Vialensa</div>
        <div style={{ fontSize: 40, marginTop: 24 }}>Album foto acara dari HP para tamu</div>
      </div>
    ),
    size,
  );
}
