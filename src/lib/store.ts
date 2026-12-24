// Albums and guest counts live in Supabase Postgres, photos in a private Storage bucket (supabase/schema.sql).
import { randomUUID } from "node:crypto";
import type { EventInput, FotoEvent, UploadInput } from "./validate";

const BUCKET = "vialensa";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

const config = () => {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) throw new Error("Supabase belum diatur di server.");
  return { url: SUPABASE_URL.replace(/\/$/, ""), key: SUPABASE_SERVICE_ROLE_KEY };
};

function supabase(path: string, init: RequestInit = {}) {
  const { url, key } = config();
  const headers = new Headers(init.headers);
  headers.set("apikey", key);
  headers.set("authorization", `Bearer ${key}`); // server only: this key skips row level security
  if (typeof init.body === "string") headers.set("content-type", "application/json");
  return fetch(url + path, { ...init, headers, cache: "no-store" });
}

async function send(path: string, init?: RequestInit) {
  const res = await supabase(path, init);
  if (!res.ok) throw new Error(`Supabase error ${res.status}: ${await res.text()}`);
  return res;
}

type Row = { id: string; data: EventInput & { opened?: boolean }; email: string | null; price: string | null; mailed: string | null };

const albums = "/rest/v1/vialensa_albums";
const patch = (id: string, body: object) => send(`${albums}?id=eq.${id}`, { method: "PATCH", body: JSON.stringify(body) });

const toEvent = ({ id, data, email, price, mailed }: Row): FotoEvent => ({
  ...data,
  id,
  url: `/tamu/a/${id}?album`,
  ...(data.tamu && { guestFolder: id, scanFolder: id }),
  order: { email: email ?? undefined, price: price ?? undefined, mailed: mailed ?? undefined },
});

export async function getEvent(id: string): Promise<FotoEvent | null> {
  if (!UUID.test(id)) return null;
  const rows: Row[] = await (await send(`${albums}?id=eq.${id}&select=*`)).json();
  return rows[0] ? toEvent(rows[0]) : null;
}

/** Ids of the albums bought with this email. */
export async function albumsOf(email: string): Promise<string[]> {
  const rows: { id: string }[] = await (await send(`${albums}?email=eq.${encodeURIComponent(email)}&select=id&order=created_at.desc&limit=100`)).json();
  return rows.map((r) => r.id);
}

/** What belongs in the `data` column; the rest is derived or has its own column. */
function stored(event: FotoEvent) {
  const data: Partial<FotoEvent> = { ...event };
  delete data.id;
  delete data.url;
  delete data.order;
  delete data.guestFolder;
  delete data.scanFolder;
  return data;
}

export const openAlbum = (event: FotoEvent) => patch(event.id, { data: { ...stored(event), opened: true } });
export const markPaid = (event: FotoEvent) => patch(event.id, { data: { ...stored(event), paid: true } });
export const saveGreeting = (event: FotoEvent, greeting: string) => patch(event.id, { data: { ...stored(event), greeting: greeting || undefined } });
export const saveOrder = (id: string, order: NonNullable<FotoEvent["order"]>) => patch(id, order);

export async function createEvent(input: EventInput): Promise<FotoEvent> {
  const res = await send(albums, { method: "POST", headers: { prefer: "return=representation" }, body: JSON.stringify({ data: input }) });
  return toEvent((await res.json())[0]);
}

/** One row per guest: unlike a stored number, two guests arriving together cannot overwrite each other. */
export const addScan = (albumId: string) => send("/rest/v1/vialensa_scans", { method: "POST", body: JSON.stringify({ album_id: albumId }) });

export async function countScans(albumId: string): Promise<number> {
  const res = await send(`/rest/v1/vialensa_scans?album_id=eq.${albumId}&select=album_id`, { method: "HEAD", headers: { prefer: "count=exact" } });
  return Number(res.headers.get("content-range")?.split("/")[1]) || 0;
}

type Stored = { name: string };

/** Newest first. A photo's id is its file name inside the album's folder. */
async function listFolder(folder: string, limit: number, offset = 0): Promise<Stored[]> {
  const body = JSON.stringify({ prefix: folder, limit, offset, sortBy: { column: "created_at", order: "desc" } });
  return (await send(`/storage/v1/object/list/${BUCKET}`, { method: "POST", body })).json();
}

// shortcut: pages through the whole folder; keep a photos table if albums reach tens of thousands.
export async function countFiles(folder: string): Promise<number> {
  let total = 0;
  for (;;) {
    const page = await listFolder(folder, 1000, total);
    total += page.length;
    if (page.length < 1000) return total;
  }
}

/** A path inside one album's folder. The id has no dot or slash, so it cannot reach another folder. */
export const photoPath = (folder: string, id: string) => (/^[\w-]{5,200}$/.test(id) ? `${folder}/${id}` : null);

export const listPhotos = async (folder: string, limit: number) => (await listFolder(folder, limit)).map((f) => ({ id: f.name }));

export const latestPhoto = async (folder: string) => (await listPhotos(folder, 1))[0] ?? null;

export const fetchPhoto = (path: string) => supabase(`/storage/v1/object/${BUCKET}/${path}`);

/** A one-time link the browser uploads to directly. `url: null` means this file id already arrived. */
export async function startUpload({ folderId, fileId }: UploadInput) {
  const id = fileId ?? randomUUID();
  const res = await supabase(`/storage/v1/object/upload/sign/${BUCKET}/${folderId}/${id}`, { method: "POST" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 409 || String(data.statusCode) === "409") return { fileId: id, url: null };
    throw new Error(`Supabase error ${res.status}: ${JSON.stringify(data)}`);
  }
  return { fileId: id, url: `${config().url}/storage/v1${data.url}` };
}
