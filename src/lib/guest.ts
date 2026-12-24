import { TRIAL } from "@/app/order";
import { randomUUID } from "node:crypto";
import { countFiles, countScans, getEvent, latestPhoto } from "./store";
import { fail } from "./http";
import { same, sign } from "./session";
import type { FotoEvent, Tamu } from "./validate";

export type GuestEvent = FotoEvent & { tamu: Tamu; guestFolder: string };

// The signed cookie lists the file ids this browser was given, so a retry costs nothing.
// shortcut: clearing cookies resets the quota; the per-event cap bounds the damage.
/** The signed list in this browser's guest cookie; empty right after scanning, null if it has none. */
function usedCookie(request: Request, eventId: string) {
  const value = request.headers.get("cookie")?.match(new RegExp(`(?:^|; )tamu_${eventId}=([^;]+)`))?.[1];
  const [list, mac] = value?.split("!") ?? [];
  return list !== undefined && mac && same(mac, sign(`${eventId}:${list}`)) ? list : null;
}
const items = (request: Request, eventId: string) => usedCookie(request, eventId)?.split("~").filter(Boolean) ?? [];
export const usedIds = (request: Request, eventId: string) => items(request, eventId).filter((i) => !i.startsWith("@"));
/** This browser's number among the guests, kept in the same cookie as "@…". */
export const guestId = (request: Request, eventId: string) => items(request, eventId).find((i) => i.startsWith("@"))?.slice(1);
export const seated = (request: Request, eventId: string) => usedCookie(request, eventId) !== null;

export function quotaCookie(eventId: string, ids: string[], guest: string = randomUUID()) {
  const list = [`@${guest}`, ...ids].join("~");
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `tamu_${eventId}=${list}!${sign(`${eventId}:${list}`)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800${secure}`;
}

/** A trial is for five guests; the sold packages only limit photos. */
export const isTrial = (event: GuestEvent) => event.tamu.guests === TRIAL.guests;

type Stats = { scans: number; photos: number; latest: Awaited<ReturnType<typeof latestPhoto>> };
const cache = new Map<string, { until: number; stats: Promise<Stats> }>();

/** Shared for ten seconds, so a room full of open pages does not list the photos once per phone. */
export function eventStats(event: GuestEvent) {
  const hit = cache.get(event.id);
  if (hit && hit.until > Date.now()) return hit.stats;
  const stats = Promise.all([event.scanFolder ? countScans(event.scanFolder) : 0, countFiles(event.guestFolder), latestPhoto(event.guestFolder)])
    .then(([scans, photos, latest]) => ({ scans, photos, latest }));
  cache.set(event.id, { until: Date.now() + 10_000, stats });
  stats.catch(() => cache.delete(event.id));
  return stats;
}
export const forgetStats = (eventId: string) => cache.delete(eventId);

/** With "nanti" no guest photo may show before the album is opened, the cover included. */
export const isRevealed = (event: GuestEvent) => event.tamu.reveal === "langsung" || Boolean(event.opened);

export async function withGuestEvent(id: string, run: (event: GuestEvent) => Promise<Response>) {
  try {
    const event = await getEvent(id);
    if (!event?.tamu || !event.guestFolder) return fail(404, "Album tidak ditemukan.");
    if (event.paid === false) return fail(402, "Album ini belum diaktifkan.");
    return await run(event as GuestEvent);
  } catch (e) {
    console.error(e);
    return fail(500, "Terjadi kesalahan. Coba lagi sebentar.");
  }
}
