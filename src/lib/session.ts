import { createHmac, timingSafeEqual } from "node:crypto";

const secret = () => {
  const s = process.env.APP_SECRET;
  if (!s || s.length < 12) throw new Error("APP_SECRET belum diisi (minimal 12 karakter).");
  return s;
};
export const sign = (value: string) => createHmac("sha256", secret()).update(value).digest("base64url");
export const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b); // compared in bytes: equal string lengths can differ in size
  return x.length === y.length && timingSafeEqual(x, y);
};

// shortcut: per-instance memory and a spoofable IP header; use a shared store if the site is attacked.
export function limiter(max: number, windowMs: number) {
  const hits = new Map<string, { n: number; reset: number }>();
  return (key: string, now = Date.now()) => {
    const old = hits.get(key);
    const hit = old && old.reset > now ? old : { n: 0, reset: now + windowMs };
    hits.set(key, hit);
    return ++hit.n > max;
  };
}
