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

/** A JPEG copy no longer than `max` on its long side; also turns HEIC or GIF into something the album shows. */
export async function toJpeg(blob: Blob, max = Infinity, quality = 0.92): Promise<Blob> {
  const image = await createImageBitmap(blob);
  const scale = Math.min(1, max / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((done, fail) => canvas.toBlob((jpeg) => (jpeg ? done(jpeg) : fail(new Error("canvas"))), "image/jpeg", quality));
}

/** Sends one image straight to storage. `onId` lets the caller remember the id so a retry cannot duplicate it. */
export async function sendPhoto(p: Photo, onId?: (fileId: string) => Promise<unknown>) {
  const type = p.blob.type || "image/jpeg";
  const { fileId, url, thumb } = await api<{ fileId: string; url: string | null; thumb?: string | null }>(p.endpoint, { folderId: p.folderId, name: p.name, type, size: p.blob.size, fileId: p.fileId });
  await onId?.(fileId);
  if (!url) return;
  const res = await fetch(url, { method: "PUT", headers: { "content-type": type }, body: p.blob });
  if (!res.ok && res.status !== 409) throw new Error(`Upload gagal (${res.status})`);
  if (!thumb) return;
  try {
    const small = await toJpeg(p.blob, 800, 0.75);
    await fetch(thumb, { method: "PUT", headers: { "content-type": small.type }, body: small });
  } catch {} // without it the album shows the photo itself
}
