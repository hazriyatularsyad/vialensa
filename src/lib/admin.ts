// The site owner's page. One password in ADMIN_PASSWORD; without a long one the page stays shut.
import { randomUUID } from "node:crypto";
import { same, sign } from "./session.ts";
import { dropSession, hasSession, saveSession } from "./store.ts";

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
const mac = (value: string) => sign(`admin:${value}:${password()}`);
const cookie = (value: string, maxAge: number) => `admin=${value}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;

export async function startAdmin(now = Date.now()) {
  const value = `${now + HOURS_12 * 1000}.${randomUUID()}`;
  if (adminReady()) await saveSession(value.split(".")[1]);
  return cookie(`${value}!${mac(value)}`, HOURS_12);
}

/** The session id in a genuine, unexpired cookie. It may still have been signed out. */
function sessionOf(request: Request, now: number) {
  const [value, signature] = request.headers.get("cookie")?.match(/(?:^|; )admin=([^;]+)/)?.[1].split("!") ?? [];
  if (!adminReady() || !value || !signature || !same(signature, mac(value))) return null;
  const [until, id] = value.split(".");
  return Number(until) > now ? id : null;
}

export async function isAdmin(request: Request, now = Date.now()) {
  const id = sessionOf(request, now);
  return Boolean(id) && (await hasSession(id!));
}

/** Ends this session on the server, then clears the cookie in this browser. */
export async function endAdmin(request: Request) {
  const id = sessionOf(request, Date.now());
  if (id) await dropSession(id);
  return cookie("", 0);
}
