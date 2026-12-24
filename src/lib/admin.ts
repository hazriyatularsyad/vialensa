// The site owner's page. One password in ADMIN_PASSWORD; without a long one the page stays shut.
import { same, sign } from "./session.ts";

const HOURS_12 = 12 * 60 * 60;
const password = () => {
  const p = process.env.ADMIN_PASSWORD ?? "";
  return p.length >= 16 ? p : null;
};
export const adminReady = () => password() !== null;

export function isPassword(typed: unknown) {
  const real = password();
  return real !== null && typeof typed === "string" && same(sign(`sandi:${typed}`), sign(`sandi:${real}`));
}

// The password is part of the signature, so changing it signs every browser out.
const mac = (until: string) => sign(`admin:${until}:${password()}`);
const cookie = (value: string, maxAge: number) => `admin=${value}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;

export function adminCookie(now = Date.now()) {
  const until = String(now + HOURS_12 * 1000);
  return cookie(`${until}!${mac(until)}`, HOURS_12);
}
export const clearAdminCookie = () => cookie("", 0);

export function isAdmin(request: Request, now = Date.now()) {
  const [until, signature] = request.headers.get("cookie")?.match(/(?:^|; )admin=([^;]+)/)?.[1].split("!") ?? [];
  return adminReady() && Boolean(until && signature) && same(signature, mac(until)) && Number(until) > now;
}
