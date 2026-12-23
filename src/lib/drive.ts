import type { EventInput, FotoEvent, UploadInput } from "./validate";

const FOLDER = "application/vnd.google-apps.folder";
const ROOT_NAME = "Vialensa";
// Overridable only so the whole flow can be exercised against a local fake.
const base = () => process.env.GOOGLE_API_BASE || "https://www.googleapis.com";
const tokenUrl = () => process.env.GOOGLE_TOKEN_URL || "https://oauth2.googleapis.com/token";

let cached: { token: string; until: number } | null = null;

async function accessToken() {
  if (cached && cached.until > Date.now()) return cached.token;
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN } = process.env;
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REFRESH_TOKEN) throw new Error("Google Drive belum diatur di server.");
  const res = await fetch(tokenUrl(), {
    method: "POST",
    body: new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, client_secret: GOOGLE_CLIENT_SECRET, refresh_token: GOOGLE_REFRESH_TOKEN, grant_type: "refresh_token" }),
  });
  if (!res.ok) throw new Error(`Login Google gagal (${res.status}). Refresh token mungkin sudah tidak berlaku.`);
  const data = await res.json();
  cached = { token: data.access_token, until: Date.now() + (data.expires_in - 60) * 1000 };
  return cached.token;
}

async function drive(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("authorization", `Bearer ${await accessToken()}`);
  if (typeof init.body === "string") headers.set("content-type", "application/json; charset=UTF-8");
  return fetch(base() + path, { ...init, headers, cache: "no-store" });
}

async function json(path: string, init?: RequestInit) {
  const res = await drive(path, init);
  if (!res.ok) throw new Error(`Google Drive error ${res.status}`);
  return res.json();
}

const list = (q: string) => json(`/drive/v3/files?${new URLSearchParams({ q, orderBy: "createdTime desc", pageSize: "100", fields: "files(id,description)" })}`);
const tagged = (kind: string) => `appProperties has { key='kamera' and value='${kind}' } and mimeType='${FOLDER}' and trashed=false`;
const createFolder = (body: object) => json("/drive/v3/files?fields=id", { method: "POST", body: JSON.stringify({ mimeType: FOLDER, ...body }) });
const folderUrl = (id: string) => `https://drive.google.com/drive/folders/${id}`;

async function rootId(): Promise<string> {
  const found = (await list(tagged("root"))).files[0];
  return found?.id ?? (await createFolder({ name: ROOT_NAME, appProperties: { kamera: "root" } })).id;
}

/** Ids of the paid albums bought with this email. */
export async function albumsOf(email: string): Promise<string[]> {
  const value = email.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  const { files } = await list(`appProperties has { key='email' and value='${value}' } and ${tagged("event")}`);
  return files.map((f: { id: string }) => f.id);
}

const share = (id: string) => json(`/drive/v3/files/${id}/permissions`, { method: "POST", body: JSON.stringify({ role: "reader", type: "anyone" }) });
const describe = (id: string, data: object) => json(`/drive/v3/files/${id}?fields=id`, { method: "PATCH", body: JSON.stringify({ description: JSON.stringify(data) }) });

export async function getEvent(id: string): Promise<FotoEvent | null> {
  if (!/^[\w-]{5,200}$/.test(id)) return null;
  const res = await drive(`/drive/v3/files/${id}?fields=id,description,appProperties,trashed`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Google Drive error ${res.status}`);
  const file = await res.json();
  if (file.trashed || file.appProperties?.kamera !== "event") return null;
  const { email, price, mailed } = file.appProperties;
  return { ...JSON.parse(file.description), id, url: folderUrl(id), order: { email, price, mailed } };
}

/** What belongs in the folder description; the rest is derived or private. */
function stored(event: FotoEvent) {
  const data: Partial<FotoEvent> = { ...event };
  delete data.id;
  delete data.url;
  delete data.order;
  return data;
}

export async function openAlbum(event: FotoEvent) {
  await share(event.id);
  await describe(event.id, { ...stored(event), opened: true });
}

/** Private to this app, unlike the description, which anyone holding the folder link can read. */
export const saveOrder = (id: string, order: NonNullable<FotoEvent["order"]>) => json(`/drive/v3/files/${id}?fields=id`, { method: "PATCH", body: JSON.stringify({ appProperties: order }) });

export async function markPaid(event: FotoEvent) {
  if (event.tamu?.reveal === "langsung") await share(event.id);
  await describe(event.id, { ...stored(event), paid: true });
}

export async function countFiles(folderId: string): Promise<number> {
  const query = new URLSearchParams({ q: `'${folderId}' in parents and trashed=false`, pageSize: "1000", fields: "nextPageToken,files(id)" });
  let total = 0;
  for (;;) {
    const page = await json(`/drive/v3/files?${query}`);
    total += page.files.length;
    if (!page.nextPageToken) return total;
    query.set("pageToken", page.nextPageToken);
  }
}

/** One empty file per guest: unlike a stored number, two guests arriving together cannot overwrite each other. */
export const addScan = (folderId: string) => json("/drive/v3/files?fields=id", { method: "POST", body: JSON.stringify({ name: "tamu", mimeType: "application/octet-stream", parents: [folderId] }) });

/** Newest first. Drive makes a thumbnail a few seconds after an upload; until then a photo has none. */
export async function listPhotos(folderId: string, limit: number): Promise<{ id: string; thumbnailLink?: string }[]> {
  const query = new URLSearchParams({ q: `'${folderId}' in parents and trashed=false`, orderBy: "createdTime desc", pageSize: String(limit), fields: "files(id,thumbnailLink)" });
  return (await json(`/drive/v3/files?${query}`)).files;
}

export const latestPhoto = async (folderId: string) =>
  (await listPhotos(folderId, 10)).find((f): f is { id: string; thumbnailLink: string } => Boolean(f.thumbnailLink)) ?? null;

export const fetchThumbnail = async (link: string) =>
  fetch(link.replace(/=s\d+$/, "=s1600"), { headers: { authorization: `Bearer ${await accessToken()}` }, cache: "no-store" });

export async function createEvent(input: EventInput): Promise<FotoEvent> {
  const parent = await rootId();
  const { id } = await createFolder({
    name: `${input.date} - ${input.name}`,
    parents: [parent],
    description: JSON.stringify(input),
    appProperties: { kamera: "event" },
  });
  let event: FotoEvent = { ...input, id, url: folderUrl(id) };
  if (input.tamu) {
    const guestFolder = (await createFolder({ name: `Gallery ${input.name}`, parents: [id] })).id;
    // Beside the event folder, not inside it: guests who open the album should not see these markers.
    const scanFolder = (await createFolder({ name: `Hitungan tamu - ${input.date} - ${input.name}`, parents: [parent] })).id;
    event = { ...event, guestFolder, scanFolder };
    await describe(id, { ...input, guestFolder, scanFolder });
  }
  // Without sharing guests cannot open the album; "nanti" waits for the owner to open it.
  // An unpaid order is shared by markPaid instead.
  if (input.paid !== false && input.tamu?.reveal !== "nanti") await share(id);
  return event;
}

/** Starts a resumable upload. `url: null` means this file id already reached Drive. */
export async function startUpload({ folderId, name, type, size, fileId }: UploadInput, origin: string) {
  const id: string = fileId ?? (await json("/drive/v3/files/generateIds?count=1")).ids[0];
  const res = await drive("/upload/drive/v3/files?uploadType=resumable", {
    method: "POST",
    // Origin makes Google allow the browser's cross-origin PUT to the session URL.
    headers: { origin, "x-upload-content-type": type, "x-upload-content-length": String(size) },
    body: JSON.stringify({ id, name, parents: [folderId] }),
  });
  if (res.status === 409) return { fileId: id, url: null };
  const url = res.headers.get("location");
  if (!res.ok || !url) throw new Error(`Google Drive error ${res.status}`);
  return { fileId: id, url };
}
