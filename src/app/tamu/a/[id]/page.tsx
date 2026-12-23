"use client";

import { ArrowRight, Check, Images, QrCode, SwitchCamera, Trash2, Upload, X } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { fileName, useCamera } from "@/lib/camera";
import { guestUrl, longDate } from "@/lib/card";
import { drainQueue } from "@/lib/drain";
import { lookFilter } from "@/lib/look";
import { togglePick } from "@/lib/pick";
import { addPhoto, getPhoto, photoKeys, putPhoto, removePhoto } from "@/lib/queue";
import { api } from "@/lib/upload";
import { LOOKS, phase, shiftDay, type Look } from "@/lib/validate";
import { button, Count, painting, type Info } from "../ui";
import { Loading, Skeleton, Spinner } from "@/app/spinner";

const REFRESH = 15_000;
// shortcut: unsent shots live in the phone's storage, so there is a ceiling; raise it if guests hit it.
const MAX_DRAFTS = 30;
const MAX_BYTES = 12 * 1024 * 1024; // the upload route refuses more

type Shot = { key: IDBValidKey; blob: Blob };

/** One guest per device. The mark is set before the request so a double effect cannot count twice. */
async function countMe(id: string) {
  const key = `tamu-${id}`;
  if (localStorage.getItem(key)) return;
  localStorage.setItem(key, "1");
  const { ok } = await api<{ ok: boolean }>(`/api/tamu/${id}`, {}).catch(() => ({ ok: false }));
  if (!ok) localStorage.removeItem(key);
}

export default function CameraPage() {
  return (
    <main className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      <Suspense fallback={<Loading text="Memuat..." className="m-auto px-8" />}>
        <Camera />
      </Suspense>
    </main>
  );
}

const Status = ({ text }: { text: string }) => <p role="status" className="m-auto px-8 text-center">{text}</p>;

function Thumb({ blob, className }: { blob: Blob; className: string }) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    image.current!.src = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  // eslint-disable-next-line @next/next/no-img-element -- a photo that only exists on this phone
  return <img ref={image} alt="" className={className} />;
}

function Camera() {
  const { id } = useParams<{ id: string }>();
  const [info, setInfo] = useState<Info | null>(null);
  const [chosen, setLook] = useState<Look>();
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [drafts, setDrafts] = useState<Shot[]>([]);
  const [picked, setPicked] = useState<IDBValidKey[]>([]);
  const [used, setUsed] = useState(0);
  const [pending, setPending] = useState(0);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  // Kept apart from `error`, which every saved shot clears: the phone camera must stay on offer.
  const [blocked, setBlocked] = useState("");
  const [busy, setBusy] = useState(false);
  const [invited, setInvited] = useState("");
  const tray = useRef<HTMLDialogElement>(null);
  // "?album" is the dashboard's way in: the album first, the camera only once it is closed.
  const wantsAlbum = useSearchParams().has("album");
  const router = useRouter();
  const [atAlbum, setAtAlbum] = useState(wantsAlbum);
  const [photos, setPhotos] = useState<string[] | null>();
  const endpoint = `/api/tamu/${id}/upload`;

  const refresh = useCallback(async () => {
    const all = await Promise.all((await photoKeys()).map(async (key) => ({ key, photo: await getPhoto(key) })));
    const mine = all.filter(({ photo }) => photo?.endpoint === endpoint);
    setDrafts(mine.filter(({ photo }) => photo!.draft).map(({ key, photo }) => ({ key, blob: photo!.blob })));
    const sending = mine.filter(({ photo }) => !photo!.draft);
    setPending(sending.length);
    return sending;
  }, [endpoint]);
  const drain = useCallback(() => drainQueue({ change: refresh, error: setError }), [refresh]);

  useEffect(() => {
    countMe(id).catch(() => {}).then(() => api<Info>(`/api/tamu/${id}`)).then(async (data) => {
      // Photos still waiting have not reached the server's count yet.
      const waiting = (await refresh()).filter(({ photo }) => !photo!.fileId).length;
      setInfo(data);
      setUsed(data.used + waiting);
    }, (e) => setError((e as Error).message));
  }, [id, refresh]);

  // Keeps the numbers live. A failed refresh keeps the last ones; the next try is seconds away.
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") api<Info>(`/api/tamu/${id}`).then(setInfo, () => {});
    }, REFRESH);
    return () => clearInterval(timer);
  }, [id]);

  useEffect(() => {
    drain();
    const timer = setInterval(drain, 10_000);
    window.addEventListener("online", drain);
    return () => { clearInterval(timer); window.removeEventListener("online", drain); };
  }, [drain]);

  const look = chosen ?? info?.look ?? "asli";
  const { video, ready, onReady, capture } = useCamera(Boolean(info?.open && !info.full && !atAlbum), facing, setBlocked, look);
  const left = info ? Math.max(0, info.quota - used) : 0;
  const ticked = picked.filter((key) => drafts.some((d) => d.key === key));

  const loaded = Boolean(info);
  useEffect(() => {
    if (loaded && wantsAlbum && !tray.current?.open) tray.current?.showModal();
  }, [loaded, wantsAlbum]);

  // The owner sees every guest photo here; the list is read again when the count moves.
  const owner = Boolean(info?.owner);
  const count = info?.photos;
  useEffect(() => {
    if (owner) api<{ photos: string[] | null }>(`/api/tamu/${id}/foto`).then((data) => setPhotos(data.photos), () => setPhotos((old) => old ?? []));
  }, [id, owner, count]);

  async function keep(blob: Blob) {
    if (blob.size > MAX_BYTES) return setError("Foto terlalu besar (maksimal 12 MB).");
    if (drafts.length >= MAX_DRAFTS) return setError("Jepretan penuh. Unggah atau hapus beberapa dulu.");
    try {
      await addPhoto({ folderId: id, endpoint, blob, name: `${fileName()}.jpg`, draft: true });
      setError("");
      await refresh();
    } catch {
      setError("Foto tidak tersimpan: memori HP penuh atau browser dalam mode privat.");
    }
  }

  async function shoot() {
    setBusy(true);
    const blob = await capture().catch(() => null);
    if (blob) await keep(blob);
    else setError("Foto gagal diambil, coba lagi.");
    setBusy(false);
  }

  async function upload() {
    setBusy(true);
    const who = name.trim().replace(/[^\p{L}\p{N} ]/gu, "").slice(0, 30);
    try {
      for (const key of ticked.slice(0, left)) {
        const photo = await getPhoto(key);
        if (!photo) continue;
        await putPhoto(key, { ...photo, draft: false, name: who ? `${who} - ${photo.name}` : photo.name });
        setUsed((n) => n + 1);
      }
      setPicked([]);
      await refresh();
      drain();
    } catch {
      setError("Foto gagal disiapkan, coba lagi.");
    }
    setBusy(false);
  }

  async function invite() {
    const url = guestUrl(id);
    try {
      if (navigator.share) await navigator.share({ title: info!.name, url });
      else {
        await navigator.clipboard.writeText(url);
        setInvited("Link tamu disalin.");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setInvited(url); // closing the share sheet is not an error
    }
  }

  async function remove(key: IDBValidKey) {
    if (!confirm("Hapus jepretan ini?")) return;
    await removePhoto(key);
    await refresh();
  }

  if (!info) return error ? <Status text={error} /> : <Loading text={wantsAlbum ? "Membuka album..." : "Membuka kamera..."} className="m-auto px-8" />;

  const sending = pending > 0 ? `${pending} foto sedang dikirim, jangan tutup halaman ini.` : "";
  const closed = phase(info.date) === "before"
    ? `Belum mulai. Buka lagi halaman ini mulai ${longDate(shiftDay(info.date, -1))}.`
    : `Album ini berhenti menerima foto setelah ${longDate(shiftDay(info.date, 1))}.`;
  if ((!info.open || info.full) && !info.owner) {
    return (
      <div className="m-auto grid justify-items-center gap-3 px-8 text-center">
        <h1 className="font-display text-[43px] leading-[1.1] wrap-break-word">{info.name}</h1>
        <p>{longDate(info.date)}</p>
        <p className="max-w-[36ch]">{info.full ? "Uji coba ini sudah dipakai lima tamu." : closed}</p>
      </div>
    );
  }

  return (
    <>
      <header className="flex items-start justify-between gap-4 px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-3">
        <div className="min-w-0">
          <h1 className="truncate font-display text-[26px] leading-tight">{info.name}</h1>
          <p className="text-[13px]">{info.scans.toLocaleString("id-ID")} tamu · {info.photos.toLocaleString("id-ID")} foto</p>
        </div>
        <button type="button" aria-label="Balik kamera" onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-white/15">
          <SwitchCamera className="size-5" aria-hidden />
        </button>
      </header>

      <div className="relative min-h-0 flex-1">
        {/* contain, not cover: what the guest frames is what gets saved. */}
        <video ref={video} autoPlay muted playsInline onLoadedMetadata={onReady} style={{ filter: lookFilter(LOOKS[look].mix) }} className="size-full object-contain" />
        {!ready && (
          <div className="absolute inset-0 grid content-center justify-items-center gap-3 px-8 text-center">
            {info.open && !error && !blocked && <Spinner className="size-8" />}
            <p role="status">{info.open ? error || blocked || "Izinkan akses kamera untuk mulai memotret." : closed}</p>
            {info.open && blocked && (
              <label className="inline-flex min-h-11 cursor-pointer items-center justify-center underline has-focus-visible:outline-2">
                Pakai kamera HP
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  onChange={async (e) => {
                    const input = e.currentTarget;
                    const file = input.files?.[0];
                    if (file) await keep(file);
                    input.value = "";
                  }}
                />
              </label>
            )}
          </div>
        )}
        {ready && error && <p role="alert" className="absolute inset-x-4 top-2 rounded-[9px] bg-black/80 px-3 py-2 text-center text-sm">{error}</p>}
      </div>

      <div className="grid gap-3 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div role="radiogroup" aria-label="Filter" className="flex justify-center-safe gap-2 overflow-x-auto px-4">
          {(Object.keys(LOOKS) as Look[]).map((key) => (
            <button key={key} type="button" role="radio" aria-checked={look === key} onClick={() => setLook(key)} className="min-h-11 shrink-0 cursor-pointer rounded-full px-3.5 text-sm aria-checked:bg-white aria-checked:text-black">
              {LOOKS[key].label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 items-center justify-items-center px-5">
          <button type="button" onClick={() => tray.current?.showModal()} aria-label={`Lihat jepretan, ${drafts.length} belum diunggah`} className="relative grid size-14 cursor-pointer place-items-center rounded-[9px] bg-white/15">
            {drafts.length ? <Thumb blob={drafts[drafts.length - 1].blob} className="size-full rounded-[9px] object-cover" /> : <Images className="size-6" aria-hidden />}
            {drafts.length > 0 && <span className="absolute -top-2 -right-2 grid min-w-6 place-items-center rounded-full bg-white px-1.5 text-[13px] font-medium text-black">{drafts.length}</span>}
          </button>
          <button type="button" aria-label="Jepret" disabled={!ready || busy} onClick={shoot} className="size-18 cursor-pointer rounded-full border-4 border-white p-1 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40">
            <span className="block size-full rounded-full bg-white" />
          </button>
          <p className="text-center text-[13px]">Sisa unggah<br /><b className="text-lg font-medium">{left}</b></p>
        </div>
        <p aria-live="polite" className="flex min-h-4 items-center justify-center gap-2 px-5 text-center text-xs">{sending && <Spinner className="size-3" />}{sending}</p>
      </div>

      <dialog ref={tray} onClose={() => (wantsAlbum ? router.push("/dashboard") : setAtAlbum(false))} aria-label="Album acara" className="m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto bg-[#151413] text-white">
        <div className="flex min-h-full flex-col">
          <header className="relative grid min-h-[46svh] content-end">
            {/* eslint-disable-next-line @next/next/no-img-element -- already sized, and the cover keeps changing */}
            <img
              src={info.cover ? `/api/tamu/${id}/cover?v=${info.cover}` : painting(info.type)}
              alt={info.cover ? "Foto terbaru dari tamu" : ""}
              onError={(e) => { e.currentTarget.src = painting(info.type); }}
              className="absolute inset-0 size-full object-cover object-[50%_30%]"
            />
            {/* The title sits on the photo, so the shade has to stay dark enough for white text on any picture. */}
            <div className="relative grid gap-4 bg-linear-to-t from-[#151413] via-[#151413]/75 to-transparent px-5 pt-24 pb-4 text-center">
              <h2 className="font-display text-[34px] leading-[1.1] text-balance wrap-break-word">{info.name}</h2>
              <div className="mx-auto grid w-full max-w-md grid-cols-3 divide-x divide-white/30">
                <Count value={info.photos} label="Momen" />
                <Count value={left} label="Sisa jepret" />
                <Count value={info.scans} label="Orang" />
              </div>
            </div>
          </header>

          <div className="mx-auto grid w-full max-w-md content-start gap-4 px-5 py-4">
            {!info.owner ? (
              <p className="rounded-[9px] border border-white/20 px-4 py-3 text-center text-sm">Hanya pemilik acara yang bisa melihat semua foto acara ini.</p>
            ) : photos === undefined ? (
              <div role="status" aria-label="Memuat foto" className="grid grid-cols-3 gap-2">
                {[0, 1, 2, 3, 4, 5].map((n) => <Skeleton key={n} className="aspect-[3/4]" />)}
              </div>
            ) : !photos?.length ? (
              <p className="rounded-[9px] border border-white/20 px-4 py-3 text-center text-sm">{photos ? "Belum ada foto dari tamu." : <>Foto masih disimpan. Tekan &quot;QR dan buka album&quot; di <Link href="/dashboard" className="underline">dashboard</Link> untuk melihatnya.</>}</p>
            ) : (
              <ul aria-label="Foto dari tamu" className="grid grid-cols-3 gap-2">
                {photos.map((photo, i) => (
                  <li key={photo}>
                    <a href={`/api/tamu/${id}/foto?f=${photo}`} target="_blank" rel="noopener" className="relative block aspect-[3/4] overflow-hidden rounded-[9px]">
                      <Skeleton className="absolute inset-0" />
                      {/* eslint-disable-next-line @next/next/no-img-element -- already sized, behind the owner's cookie */}
                      <img src={`/api/tamu/${id}/foto?f=${photo}`} alt={`Foto tamu ${i + 1}`} loading="lazy" className="relative size-full object-cover" />
                    </a>
                  </li>
                ))}
              </ul>
            )}

            {drafts.length === 0 ? (
              !wantsAlbum && <p className="py-8 text-center">Belum ada jepretanmu yang menunggu. Tutup layar ini lalu jepret.</p>
            ) : (
              <>
                <p className="text-center text-[15px]">{left > 0 ? `Pilih sampai ${left} foto untuk diunggah.` : "Jatah unggahmu sudah habis. Terima kasih sudah ikut memotret!"}</p>
                <ul className="grid grid-cols-3 gap-2">
                  {drafts.map((shot, i) => {
                    const on = ticked.includes(shot.key);
                    return (
                      <li key={String(shot.key)} className="relative">
                        <button type="button" aria-pressed={on} aria-label={`Pilih foto ${i + 1}`} disabled={!on && ticked.length >= left} onClick={() => setPicked(togglePick(ticked, shot.key, left))} className="block aspect-[3/4] w-full cursor-pointer overflow-hidden rounded-[9px] outline-offset-2 outline-white disabled:cursor-not-allowed disabled:opacity-50 aria-pressed:outline-3">
                          <Thumb blob={shot.blob} className="size-full object-cover" />
                        </button>
                        {on && <Check aria-hidden className="pointer-events-none absolute top-1.5 left-1.5 size-7 rounded-full bg-white p-1.5 text-black" />}
                        <button type="button" aria-label={`Hapus foto ${i + 1}`} onClick={() => remove(shot.key)} className="absolute right-1 bottom-1 grid size-11 cursor-pointer place-items-center rounded-full bg-black/70 text-white">
                          <Trash2 className="size-4" aria-hidden />
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <label className="grid gap-1 font-medium">
                  Nama kamu (boleh kosong)
                  <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} autoComplete="name" className="min-h-12 w-full border-b border-white bg-transparent text-lg" />
                </label>
              </>
            )}

            {error && <p role="alert" className="border-y border-white py-3 text-center font-medium">{error}</p>}
            <p aria-live="polite" className="text-center text-sm">{sending || invited || (used > 0 ? "Semua foto yang kamu unggah sudah terkirim." : "")}</p>
            {!info.owner && (
              <a href="/" target="_blank" rel="noopener" className="flex items-center gap-4 rounded-[9px] bg-[#ebe8e2] p-4 text-black">
                <span className="flex-1">
                  <span className="block text-[13px]">Buat kamera seperti ini untuk acaramu</span>
                  <span className="block font-medium">Buat acaramu</span>
                </span>
                <span className="grid size-10 place-items-center rounded-full bg-black text-white"><ArrowRight className="size-5" aria-hidden /></span>
              </a>
            )}
          </div>

          <div className="sticky bottom-0 mt-auto bg-[#151413] px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="mx-auto flex max-w-md gap-3">
              {drafts.length > 0 && (
                <button type="button" className={`${button} gap-2 border border-white/25`} disabled={busy || ticked.length === 0} onClick={upload}>
                  {busy ? <Spinner className="size-5" /> : <Upload className="size-5" aria-hidden />}
                  {ticked.length ? `Unggah ${ticked.length}` : "Unggah"}
                </button>
              )}
              <button type="button" onClick={invite} className="inline-flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-[28.8px] bg-[#ebe8e2] font-medium text-black active:scale-[0.98]">
                <QrCode className="size-5" aria-hidden />
                Undang tamu
              </button>
            </div>
          </div>
        </div>
        <button type="button" aria-label={wantsAlbum ? "Kembali ke dashboard" : "Kembali ke kamera"} onClick={() => (wantsAlbum ? router.push("/dashboard") : tray.current?.close())} className="fixed top-[max(0.75rem,env(safe-area-inset-top))] right-3 grid size-11 cursor-pointer place-items-center rounded-full bg-black text-white">
          <X className="size-5" aria-hidden />
        </button>
      </dialog>
    </>
  );
}
