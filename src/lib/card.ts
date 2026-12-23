import QRCode from "qrcode";
import type { EventInput, EventType } from "./validate";

export const PRESETS: Record<EventType, { label: string; from: string; to: string; accent: string }> = {
  wedding: { label: "Wedding", from: "#fbe9e4", to: "#c98b7d", accent: "#8a4b3f" },
  wisuda: { label: "Wisuda", from: "#1c2b4f", to: "#0b1226", accent: "#8a6410" },
  "ulang-tahun": { label: "Ulang tahun", from: "#ffd54a", to: "#ff6f91", accent: "#b0215a" },
  umum: { label: "Umum", from: "#fff3b0", to: "#161616", accent: "#161616" },
};

export const longDate = (date: string) => new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "UTC" }).format(new Date(date));

const W = 1240, H = 1748; // A6 at 300 dpi

export const guestUrl = (id: string) => `${location.origin}/tamu/a/${id}`;

export async function bitmap(source: Blob | string) {
  const blob = typeof source === "string" ? await (await fetch(source)).blob() : source;
  return createImageBitmap(blob);
}

export type Card = Pick<EventInput, "name" | "date" | "vendor" | "type"> & { link: string };

/** Text and QR always sit on a white panel so they stay readable on any background. */
export async function drawCard(canvas: HTMLCanvasElement, event: Card, background?: ImageBitmap) {
  const qr = document.createElement("canvas");
  await QRCode.toCanvas(qr, event.link, { width: 660, margin: 1, errorCorrectionLevel: "M" });
  const styles = getComputedStyle(canvas); // canvas cannot read CSS font classes, only the variables
  const heading = styles.getPropertyValue("--font-playfair") || "sans-serif";
  const body = styles.getPropertyValue("--font-inter") || "sans-serif";
  await Promise.all([document.fonts.load(`100px ${heading}`), document.fonts.load(`40px ${body}`)]);

  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d")!;
  const preset = PRESETS[event.type];
  if (background) {
    const scale = Math.max(W / background.width, H / background.height);
    const w = background.width * scale, h = background.height * scale;
    c.drawImage(background, (W - w) / 2, (H - h) / 2, w, h);
  } else {
    const gradient = c.createLinearGradient(0, 0, W, H);
    gradient.addColorStop(0, preset.from);
    gradient.addColorStop(1, preset.to);
    c.fillStyle = gradient;
    c.fillRect(0, 0, W, H);
    c.strokeStyle = "rgba(255,255,255,.35)";
    c.lineWidth = 6;
    for (const [x, y] of [[0, 0], [W, H]]) for (const r of [180, 260, 340]) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke(); }
  }
  c.fillStyle = "rgba(255,255,255,.94)";
  c.beginPath();
  c.roundRect(110, 170, W - 220, H - 340, 48);
  c.fill();

  const line = (text: string, y: number, size: number, font: string, color: string) => {
    c.font = `${size}px ${font}`;
    c.fillStyle = color;
    c.textAlign = "center";
    c.fillText(text, W / 2, y, W - 320); // maxWidth squeezes long names instead of clipping
  };
  line(event.name, 350, 112, heading, preset.accent);
  line(longDate(event.date), 440, 46, body, "#444");
  c.drawImage(qr, (W - 660) / 2, 530);
  line("Scan untuk ikut memotret", 1310, 72, heading, "#161616");
  line(event.vendor ? `Foto oleh ${event.vendor}` : "Vialensa oleh Ranah Digital", 1470, 42, body, "#444");
}
