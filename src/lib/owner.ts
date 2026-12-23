// Which albums this browser owns: set when it orders one, or opens the private link from the email.
import { same, sign } from "./session.ts";

const NAME = "pemilik";
const MAX = 20;

export function ownedIds(request: Request) {
  const value = request.headers.get("cookie")?.match(new RegExp(`(?:^|; )${NAME}=([^;]+)`))?.[1];
  const [list, mac] = value?.split("!") ?? [];
  return list && mac && same(mac, sign(`${NAME}:${list}`)) ? list.split("~") : [];
}

const cookie = (value: string, maxAge: number) => `${NAME}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;

/** The cookie that adds `id` to what this browser already owns, newest first. */
export function ownerCookie(request: Request, id: string) {
  const list = [id, ...ownedIds(request).filter((other) => other !== id)].slice(0, MAX).join("~");
  return cookie(`${list}!${sign(`${NAME}:${list}`)}`, 365 * 24 * 60 * 60);
}
export const clearOwnerCookie = () => cookie("", 0);
