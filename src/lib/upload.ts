/** The server will never accept this; retrying is pointless. */
export class Refused extends Error {}

export async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, body === undefined ? undefined : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (res.status === 403) throw new Refused(data.error);
  if (!res.ok) throw new Error(data.error ?? `Gagal (${res.status})`);
  return data as T;
}

export type Photo = { folderId: string; name: string; blob: Blob; fileId?: string; endpoint: string; draft?: boolean; sent?: boolean };

/** Sends one image straight to storage. `onId` lets the caller remember the id so a retry cannot duplicate it. */
export async function sendPhoto(p: Photo, onId?: (fileId: string) => Promise<unknown>) {
  const type = p.blob.type || "image/jpeg";
  const { fileId, url } = await api<{ fileId: string; url: string | null }>(p.endpoint, { folderId: p.folderId, name: p.name, type, size: p.blob.size, fileId: p.fileId });
  await onId?.(fileId);
  if (!url) return;
  const res = await fetch(url, { method: "PUT", headers: { "content-type": type }, body: p.blob });
  if (!res.ok && res.status !== 409) throw new Error(`Upload gagal (${res.status})`);
}
