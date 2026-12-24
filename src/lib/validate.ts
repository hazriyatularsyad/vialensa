export const TYPES = ["wedding", "wisuda", "ulang-tahun", "umum"] as const;
export type EventType = (typeof TYPES)[number];
export const QUOTAS = [5, 10, 15, 20, 25] as const;
/** Camera looks as [brightness, contrast, saturate]. Same names and values as LOOKS in src/app/order.ts. */
export const LOOKS = {
  asli: { label: "Asli", mix: [1, 1, 1] },
  digicam: { label: "Digicam", mix: [1.1, 1.15, 0.85] },
  pop: { label: "Pop", mix: [1.05, 1.1, 1.5] },
  malam: { label: "Malam", mix: [1.35, 1.05, 0.9] },
  mono: { label: "Mono", mix: [1.05, 1.15, 0] },
} as const;
export type Look = keyof typeof LOOKS;
export const MAX_GUESTS = 10_000; // the "Tanpa batas" package (UNLIMITED in src/app/order.ts)
// Events made before looks and guest counts existed have neither.
export type Tamu = { quota: number; reveal: "langsung" | "nanti"; look?: Look; guests?: number };
/** `paid: false` marks a public order that is not paid yet; albums made without payment have no such field. */
export type EventInput = { name: string; date: string; vendor: string; type: EventType; tamu?: Tamu; paid?: boolean; greeting?: string };
export type FotoEvent = EventInput & { id: string; url: string; guestFolder?: string; scanFolder?: string; opened?: boolean; payIds?: string[]; manual?: { at: string; note: string }; order?: { email?: string; price?: string; mailed?: string } };

/** Guest upload window in WIB: from the day before the event until the end of the day after. */
export function phase(date: string, now = Date.now()) {
  const day = 24 * 60 * 60 * 1000;
  const start = Date.parse(`${date}T00:00:00+07:00`);
  return now < start - day ? "before" : now < start + 2 * day ? "open" : "after";
}
export const isOpen = (date: string, now?: number) => phase(date, now) === "open";

/** The same day moved by whole days, as YYYY-MM-DD. */
export const shiftDay = (date: string, days: number) => new Date(Date.parse(date) + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const clean = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");

export const MAX_GREETING = 32;
/** The words on the photo frames, typed by the owner. "" goes back to the default; null is refused. */
export function parseGreeting(v: unknown) {
  if (typeof v !== "string") return null;
  const text = clean(v);
  return text.length <= MAX_GREETING ? text : null;
}

export function parseEvent(body: unknown): EventInput | null {
  const b = (body ?? {}) as Record<string, unknown>;
  const name = clean(b.name), date = clean(b.date), vendor = clean(b.vendor);
  const type = TYPES.find((t) => t === b.type);
  const real = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().startsWith(date);
  if (!name || name.length > 80 || vendor.length > 60 || !real || !type) return null;
  if (!b.quota) return { name, date, vendor, type };
  // The unlimited package has unlimited shots too, whatever number came along.
  const quota = Number(b.guests) === MAX_GUESTS ? MAX_GUESTS : QUOTAS.find((q) => q === Number(b.quota));
  if (!quota || (b.reveal !== "langsung" && b.reveal !== "nanti")) return null;
  const look = b.look === undefined ? "asli" : (Object.keys(LOOKS) as Look[]).find((l) => l === b.look);
  const guests = b.guests ? Number(b.guests) : undefined;
  if (!look || (guests !== undefined && !(Number.isInteger(guests) && guests > 0 && guests <= MAX_GUESTS))) return null;
  return { name, date, vendor, type, tamu: { quota, reveal: b.reveal, look, ...(guests && { guests }) } };
}

/** Photo limit per event; protects the storage quota from a leaked QR. */
// shortcut: "unlimited" still stops at 100.000 photos; raise it if a real event ever gets close.
export const photoLimit = (tamu: Tamu) => (tamu.guests ? Math.min(tamu.guests * tamu.quota, 100_000) : 1000);

/** The only pictures the album serves back. */
export const SHOWN = /^image\/(jpeg|png|webp)$/;

export type UploadInput = { folderId: string; name: string; type: string; size: number; fileId?: string };
const ID = /^[\w-]{5,200}$/;

export function parseUpload(body: unknown): UploadInput | null {
  const b = (body ?? {}) as Record<string, unknown>;
  const { folderId, type, size, fileId } = b;
  const name = clean(b.name).replace(/[/\\]/g, "-").slice(0, 120);
  if (typeof folderId !== "string" || !ID.test(folderId) || !name) return null;
  if (typeof type !== "string" || !SHOWN.test(type)) return null;
  if (typeof size !== "number" || !Number.isInteger(size) || size <= 0 || size > 50 * 1024 * 1024) return null;
  if (fileId !== undefined && (typeof fileId !== "string" || !ID.test(fileId))) return null;
  return { folderId, name, type, size, fileId };
}
