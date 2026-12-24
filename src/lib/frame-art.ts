// The decorated paper around a framed shot. Drawn once here, used for the live preview and the saved picture.
import type { EventType } from "./validate";

type Ctx = CanvasRenderingContext2D;
export type Slot = { x: number; y: number; w: number; h: number };
export type Fonts = { heading: string; body: string };

export const THEMES: Record<EventType, { greeting: string; paper: string; line: string; ink: string; soft: string }> = {
  wedding: { greeting: "Happy Wedding", paper: "#fbf8f2", line: "#b3945a", ink: "#3f342a", soft: "#73665a" },
  wisuda: { greeting: "Happy Graduation", paper: "#131d35", line: "#d3b06a", ink: "#ecd29a", soft: "#e9e4d6" },
  "ulang-tahun": { greeting: "Happy Birthday", paper: "#fdf6f4", line: "#bd7f74", ink: "#8d3f4a", soft: "#6f5257" },
  umum: { greeting: "Happy Moments", paper: "#fbfaf6", line: "#47645b", ink: "#20362f", soft: "#59635f" },
};

export async function frameFonts(): Promise<Fonts> {
  const styles = getComputedStyle(document.documentElement); // canvas cannot read CSS font classes, only the variables
  const heading = styles.getPropertyValue("--font-frame-script") || "cursive";
  const body = styles.getPropertyValue("--font-frame-text") || "serif";
  await Promise.all([document.fonts.load(`80px ${heading}`), document.fonts.load(`600 40px ${body}`)]);
  return { heading, body };
}

/** Runs `draw` in a space where (0, 0) is one corner of the print and both axes point inwards. */
function corner(c: Ctx, x: number, y: number, flipX: 1 | -1, flipY: 1 | -1, draw: () => void) {
  c.save();
  c.translate(x, y);
  c.scale(flipX, flipY);
  draw();
  c.restore();
}

function stroke(c: Ctx, path: () => void) {
  c.beginPath();
  path();
  c.stroke();
}

function leaf(c: Ctx, x: number, y: number, angle: number, u: number) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(1.7 * u, -1.2 * u, 3.6 * u, 0);
  c.quadraticCurveTo(1.7 * u, 1.2 * u, 0, 0);
  c.fill();
  c.restore();
}

function spark(c: Ctx, x: number, y: number, r: number) {
  c.beginPath();
  c.moveTo(x, y - r);
  for (const [dx, dy] of [[r, 0], [0, r], [-r, 0], [0, -r]]) c.quadraticCurveTo(x, y, x + dx, y + dy);
  c.fill();
}

/** The small mark between the greeting and the date: two rings, a candle, a mortarboard or a diamond. */
function emblem(c: Ctx, type: EventType, x: number, y: number, u: number) {
  if (type === "wedding") {
    for (const side of [-1, 1]) stroke(c, () => c.arc(x + side * u, y, 1.6 * u, 0, Math.PI * 2));
  } else if (type === "ulang-tahun") {
    stroke(c, () => c.rect(x - 0.6 * u, y - 0.4 * u, 1.2 * u, 2.4 * u));
    c.beginPath();
    c.moveTo(x, y - 3 * u);
    c.quadraticCurveTo(x + 1.3 * u, y - 0.9 * u, x, y - 0.9 * u);
    c.quadraticCurveTo(x - 1.3 * u, y - 0.9 * u, x, y - 3 * u);
    c.fill();
  } else if (type === "wisuda") {
    c.beginPath();
    c.moveTo(x, y - 1.6 * u); c.lineTo(x + 3.6 * u, y); c.lineTo(x, y + 1.6 * u); c.lineTo(x - 3.6 * u, y);
    c.fill();
    stroke(c, () => { c.moveTo(x - 2 * u, y + u); c.quadraticCurveTo(x, y + 3.4 * u, x + 2 * u, y + u); });
    stroke(c, () => { c.moveTo(x + 3.6 * u, y); c.lineTo(x + 3.6 * u, y + 2.6 * u); });
  } else {
    spark(c, x, y, 2 * u);
  }
}

export function paintFrame(
  c: Ctx,
  size: { width: number; height: number; w: number; pad: number; bottom: number },
  slots: Slot[],
  type: EventType,
  date: string,
  fonts: Fonts,
  greeting?: string,
) {
  const { width, height, w, pad, bottom } = size;
  const theme = THEMES[type];
  const u = w / 100;

  c.fillStyle = theme.paper;
  c.beginPath();
  c.rect(0, 0, width, height);
  for (const s of slots) c.rect(s.x, s.y, s.w, s.h);
  c.fill("evenodd"); // the slots stay clear, for the live video or the photos underneath

  c.strokeStyle = c.fillStyle = theme.line;
  c.lineWidth = 0.22 * u;
  const inset = pad * 0.36;
  c.strokeRect(inset, inset, width - 2 * inset, height - 2 * inset);
  for (const s of slots) c.strokeRect(s.x - 0.9 * u, s.y - 0.9 * u, s.w + 1.8 * u, s.h + 1.8 * u);

  const corners = [[inset, inset, 1, 1], [width - inset, inset, -1, 1], [inset, height - inset, 1, -1], [width - inset, height - inset, -1, -1]] as const;
  corners.forEach(([x, y, fx, fy], i) => corner(c, x, y, fx, fy, () => {
    if (type === "wedding") {
      // A fine olive branch in two opposite corners, a single dot in the others.
      if (i === 1 || i === 2) return void (c.beginPath(), c.arc(2 * u, 2 * u, 0.6 * u, 0, Math.PI * 2), c.fill());
      for (const turn of [0, 1]) {
        c.save();
        if (turn) c.transform(0, 1, 1, 0, 0, 0); // the same branch down the other edge
        stroke(c, () => { c.moveTo(u, u); c.quadraticCurveTo(9 * u, 3.4 * u, 19 * u, 1.6 * u); });
        for (let k = 1; k <= 4; k++) {
          const t = k / 4.6, x = 1 + 18 * t, y = 1 + 3.4 * 2 * t * (1 - t) + 0.6 * t * t;
          leaf(c, x * u, y * u, -0.55, u);
          leaf(c, x * u, y * u, 0.65, u);
        }
        c.restore();
      }
    } else if (type === "ulang-tahun") {
      for (const [x2, y2, r] of [[3.2, 3.2, 1.9], [8, 2, 0.9], [2, 8, 0.9]]) spark(c, x2 * u, y2 * u, r * u);
    } else {
      stroke(c, () => { c.moveTo(1.6 * u, 9 * u); c.lineTo(1.6 * u, 1.6 * u); c.lineTo(9 * u, 1.6 * u); });
    }
  }));

  const line = (text: string, fromBottom: number, font: string, color: string) => {
    c.font = font;
    // A long greeting gets smaller rather than squeezed, and never reaches the corner art.
    const room = w * 0.76, wide = c.measureText(text).width;
    if (wide > room) c.font = font.replace(/[\d.]+px/, (px) => `${(parseFloat(px) * room) / wide}px`);
    c.fillStyle = color;
    c.textAlign = "center";
    c.fillText(text, width / 2, height - bottom * fromBottom);
  };
  line(greeting || theme.greeting, 0.65, `400 ${w * 0.11}px ${fonts.heading}`, theme.ink);

  const y = height - bottom * 0.45;
  c.strokeStyle = c.fillStyle = theme.line;
  c.lineWidth = 0.25 * u;
  for (const side of [-1, 1]) stroke(c, () => { c.moveTo(width / 2 + side * 7 * u, y); c.lineTo(width / 2 + side * 20 * u, y); });
  emblem(c, type, width / 2, y, u);

  line(date, 0.27, `600 ${w * 0.036}px ${fonts.body}`, theme.soft);
  line("by. Vialensa", 0.15, `600 ${w * 0.032}px ${fonts.body}`, theme.soft);
}
