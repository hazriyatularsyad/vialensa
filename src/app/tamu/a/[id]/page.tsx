"use client";

import { ArrowRight, Check, Download, Frame as FrameIcon, Images, Palette, QrCode, SwitchCamera, Trash2, Upload, X } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { fileName, useCamera } from "@/lib/camera";
import { longDate } from "@/lib/card";
import { drainQueue } from "@/lib/drain";
import { FRAMES, frameLayout, framePhotos, frameSlots, STRIP_SHOTS, type Frame } from "@/lib/frame";
import { frameFonts, paintFrame } from "@/lib/frame-art";
import { lookFilter } from "@/lib/look";
import { togglePick } from "@/lib/pick";
import { addPhoto, getPhoto, photoKeys, putPhoto, removePhoto, unsentPhotos } from "@/lib/queue";
import { api, toJpeg } from "@/lib/upload";
import { zip } from "@/lib/zip";
import { LOOKS, MAX_GUESTS, phase, shiftDay, SHOWN, type Look } from "@/lib/validate";
import { InviteSheet } from "../invite";
import { button, Count, painting, type Info } from "../ui";
import { Loading, Skeleton, Spinner } from "@/app/spinner";

const REFRESH = 15_000;
// shortcut: unsent shots live in the phone's storage, so there is a ceiling; raise it if guests hit it.
const MAX_DRAFTS = 30;
const MAX_BYTES = 12 * 1024 * 1024; // the upload route refuses more
// shortcut: a ZIP is built in the phone's memory, so big albums come in several; lower it if phones run out.
const PER_ZIP = 100;

/** Hands a file made in the page to the browser's downloads. */
function download(file: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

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

/** The same decorated paper that goes into the photo, laid over the live video. */
function FrameArt({ kind, videoW, videoH, type, date, greeting }: { kind: "polaroid" | "strip"; videoW: number; videoH: number; type: Info["type"]; date: string; greeting: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let stale = false;
    frameFonts().then((fonts) => {
      const paper = canvas.current;
      if (stale || !paper) return;
      const at = frameLayout(kind, 1, videoW, videoH);
      paper.width = at.width;
      paper.height = at.height;
      paintFrame(paper.getContext("2d")!, at, frameSlots(at, 1), type, date, fonts, greeting);
    });
    return () => { stale = true; };
  }, [kind, videoW, videoH, type, date, greeting]);
  return <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 size-full" />;
}

function Camera() {
  const { id } = useParams<{ id: string }>();
  const [info, setInfo] = useState<Info | null>(null);
  const [chosen, setLook] = useState<Look>();
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [drafts, setDrafts] = useState<Shot[]>([]);
  const [shots, setShots] = useState<File[]>([]); // every photo of this album on the phone, read only when it can be saved
  const [trayOpen, setTrayOpen] = useState(false);
  const [picked, setPicked] = useState<IDBValidKey[]>([]);
  const [used, setUsed] = useState(0);
  const [pending, setPending] = useState(0);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  // Kept apart from `error`, which every saved shot clears: the phone camera must stay on offer.
  const [blocked, setBlocked] = useState("");
  const [busy, setBusy] = useState(false);
  const [zipping, setZipping] = useState("");
  const [frame, setFrame] = useState<Frame>("polos");
  const [choosing, setChoosing] = useState<"filter" | "bingkai">("filter");
  const [size, setSize] = useState({ w: 3, h: 4 });
  const [countdown, setCountdown] = useState<{ shot: number; seconds: number } | null>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  const tray = useRef<HTMLDialogElement>(null);
  // "?album" is the dashboard's way in: the album first, the camera only once it is closed.
  const wantsAlbum = useSearchParams().has("album");
  const router = useRouter();
  const [atAlbum, setAtAlbum] = useState(wantsAlbum);
  const [photos, setPhotos] = useState<string[] | null>();
  const endpoint = `/api/tamu/${id}/upload`;

  const refresh = useCallback(async () => {
    const mine = (await unsentPhotos()).filter(({ photo }) => photo.endpoint === endpoint);
    setDrafts(mine.filter(({ photo }) => photo.draft).map(({ key, photo }) => ({ key, blob: photo.blob })));
    const sending = mine.filter(({ photo }) => !photo.draft);
    setPending(sending.length);
    return sending;
  }, [endpoint]);
  const sync = useCallback(async (data: Info) => {
    // Photos still waiting have not reached the server's count yet.
    const waiting = (await refresh()).filter(({ photo }) => !photo.fileId).length;
    setInfo(data);
    setUsed(data.used + waiting);
  }, [refresh]);
  // A refusal means this phone's count is off, or the album has closed: ask the server again.
  const refused = useCallback(() => api<Info>(`/api/tamu/${id}`).then(sync, () => {}), [id, sync]);
  const drain = useCallback(() => drainQueue({ change: refresh, error: setError, refused }), [refresh, refused]);

  useEffect(() => {
    countMe(id).catch(() => {}).then(() => api<Info>(`/api/tamu/${id}`)).then(sync, (e) => setError((e as Error).message));
  }, [id, sync]);

  // Keeps the numbers live. A failed refresh keeps the last ones; the next try is seconds away.
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") api<Info>(`/api/tamu/${id}`).then(setInfo, () => {});
    }, REFRESH);
    return () => clearInterval(timer);
  }, [id]);

  // The retry timer runs only while something is on its way, so an idle camera reads nothing from storage.
  useEffect(() => {
    drain();
    const timer = pending ? setInterval(drain, 10_000) : undefined;
    window.addEventListener("online", drain);
    return () => { clearInterval(timer); window.removeEventListener("online", drain); };
  }, [drain, pending]);

  const look = chosen ?? info?.look ?? "asli";
  const { video, ready, mirrored, onReady, capture } = useCamera(Boolean(info?.open && !info.full && !atAlbum), facing, setBlocked, look);
  const left = info ? Math.max(0, info.quota - used) : 0;
  const unlimited = Boolean(info && info.quota >= MAX_GUESTS);
  const ticked = picked.filter((key) => drafts.some((d) => d.key === key));

  const openTray = useCallback(() => {
    setTrayOpen(true);
    tray.current?.showModal();
  }, []);
  const loaded = Boolean(info);
  useEffect(() => {
    if (loaded && wantsAlbum && !tray.current?.open) openTray();
  }, [loaded, wantsAlbum, openTray]);

  // Read ahead of the tap: iPhone only opens the share sheet straight from one.
  const shut = Boolean(info && (!info.open || info.full) && !info.owner);
  useEffect(() => {
    if (!trayOpen && !shut) return;
    (async () => {
      const all = await Promise.all((await photoKeys()).map(getPhoto));
      setShots(all.filter((p) => p?.endpoint === endpoint).map((p) => new File([p!.blob], p!.name, { type: p!.blob.type })));
    })().catch(() => setError("Foto di HP ini tidak bisa dibaca."));
  }, [trayOpen, shut, drafts, endpoint]);

  // The owner sees every guest photo here; the list is read again when the count moves.
  const owner = Boolean(info?.owner);
  const count = info?.photos;
  useEffect(() => {
    if (owner) api<{ photos: string[] | null }>(`/api/tamu/${id}/foto`).then((data) => setPhotos(data.photos), () => setPhotos((old) => old ?? []));
  }, [id, owner, count]);

  async function keep(blob: Blob) {
    // One that cannot be converted is still kept, so the guest can save it to their gallery.
    if (blob.type && !SHOWN.test(blob.type)) blob = await toJpeg(blob).catch(() => blob);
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

  const framed = (shots: Blob[], kind: "polaroid" | "strip") => framePhotos(shots, kind, info!.type, longDate(info!.date), info!.greeting);

  async function shoot() {
    // Checked before the countdown, so nobody poses three times for a strip that cannot be kept.
    if (drafts.length >= MAX_DRAFTS) return setError("Jepretan penuh. Unggah atau hapus beberapa dulu.");
    setBusy(true);
    try {
      const shots: Blob[] = [];
      for (let shot = 1; shot <= (frame === "strip" ? STRIP_SHOTS : 1); shot++) {
        for (let seconds = frame === "strip" ? 3 : 0; seconds > 0; seconds--) {
          setCountdown({ shot, seconds });
          await new Promise((done) => setTimeout(done, 1000));
        }
        const blob = await capture();
        if (!blob) throw new Error("no photo");
        shots.push(blob);
      }
      await keep(frame === "polos" ? shots[0] : await framed(shots, frame));
    } catch {
      setError("Foto gagal diambil, coba lagi.");
    }
    setCountdown(null);
    setBusy(false);
  }

  async function upload() {
    setBusy(true);
    const who = name.trim().replace(/[^\p{L}\p{N} ]/gu, "").slice(0, 30);
    try {
      for (const key of ticked.slice(0, left)) {
        const photo = await getPhoto(key);
        if (!photo) continue;
        await putPhoto(key, { ...photo, draft: false, name: who ? `${who} - ${photo.name.replace(/^.* - /, "")}` : photo.name });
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

  // A web page cannot write to the gallery by itself. iPhone saves through the share sheet
  // ("Simpan Gambar"); elsewhere a download shows up in the gallery.
  function saveAll() {
    const apple = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));
    if (apple && navigator.canShare?.({ files: shots })) return void navigator.share({ files: shots }).catch(() => {}); // closing the sheet is not an error
    for (const file of shots) download(file, file.name);
  }

  async function downloadAll(all: string[]) {
    const parts = Math.ceil(all.length / PER_ZIP);
    const title = info!.name.replace(/[\\/:*?"<>|]/g, "-");
    setError("");
    try {
      for (let part = 0; part < parts; part++) {
        const files: { name: string; blob: Blob }[] = [];
        for (let i = part * PER_ZIP; i < Math.min(all.length, (part + 1) * PER_ZIP); i++) {
          setZipping(`Menyiapkan foto ${i + 1} dari ${all.length}...`);
          const res = await fetch(`/api/tamu/${id}/foto?f=${all[i]}`);
          if (!res.ok) throw new Error();
          const blob = await res.blob();
          // The list is newest first, so number 1 is the first photo taken.
          files.push({ name: `foto-${String(all.length - i).padStart(4, "0")}.${blob.type.split("/")[1].replace("jpeg", "jpg")}`, blob });
        }
        download(await zip(files), parts > 1 ? `${title} ${part + 1} dari ${parts}.zip` : `${title}.zip`);
      }
    } catch {
      setError("Sebagian foto gagal diunduh. Periksa internetmu, lalu coba lagi.");
    }
    setZipping("");
  }

  async function deleteFromAlbum(photo: string) {
    if (!confirm("Hapus foto ini dari album? Tidak bisa dikembalikan.")) return;
    const res = await fetch(`/api/tamu/${id}/foto?f=${photo}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) return setError("Foto belum terhapus. Coba lagi.");
    setError("");
    setPhotos((old) => old?.filter((other) => other !== photo));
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
  if (shut) {
    return (
      <div className="m-auto grid justify-items-center gap-3 px-8 text-center">
        <h1 className="font-display text-[43px] leading-[1.1] wrap-break-word">{info.name}</h1>
        <p>{longDate(info.date)}</p>
        <p className="max-w-[36ch]">{info.full ? "Uji coba ini sudah dipakai lima tamu." : closed}</p>
        {/* Shots that never made it to the album are still on this phone. */}
        {shots.length > 0 && (
          <button type="button" className={`${button} gap-2 border border-white/25`} onClick={saveAll}>
            <Download className="size-5" aria-hidden />
            Simpan {shots.length} ke galeri
          </button>
        )}
      </div>
    );
  }

  const at = ready && frame !== "polos" ? frameLayout(frame, 1, size.w, size.h) : null;
  const percent = (part: number, whole: number) => `${(part / whole) * 100}%`;

  return (
    <>
      <header className="absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-4 bg-linear-to-b from-black/70 to-transparent px-4 pt-[max(.75rem,env(safe-area-inset-top))] pb-6 [text-shadow:0_1px_4px_rgba(0,0,0,.8)]">
        <div className="min-w-0">
          <h1 className="truncate font-display text-[22px] leading-tight">{info.name}</h1>
          <p className="text-[13px]">{info.scans.toLocaleString("id-ID")} tamu · {info.photos.toLocaleString("id-ID")} foto</p>
        </div>
        <button type="button" aria-label="Balik kamera" disabled={busy} onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-black/45">
          <SwitchCamera className="size-5" aria-hidden />
        </button>
      </header>

      {/* The camera takes the whole screen; the name and the controls lie on top of it. */}
      <div className="relative min-h-0 flex-1">
        {/* A framed print has to stay clear of both, so only it is inset. */}
        <div className={`absolute inset-0 grid place-items-center [container-type:size] ${at ? "pt-[calc(env(safe-area-inset-top)+68px)] pb-[calc(env(safe-area-inset-bottom)+152px)]" : ""}`}>
        {/* The video keeps its place in the tree whatever the frame, or it would lose its stream. */}
        <div
          className={at ? "relative" : "absolute inset-0"}
          style={at ? { width: `min(100cqw - 32px, (100cqh - 8px) * ${at.width / at.height})`, aspectRatio: `${at.width} / ${at.height}` } : undefined}
        >
          {/* No frame: contain, not cover, so what the guest frames is what gets saved. */}
          <video
            ref={video}
            autoPlay
            muted
            playsInline
            onLoadedMetadata={(e) => { setSize({ w: e.currentTarget.videoWidth, h: e.currentTarget.videoHeight }); onReady(); }}
            onResize={(e) => setSize({ w: e.currentTarget.videoWidth, h: e.currentTarget.videoHeight })}
            style={{ filter: lookFilter(LOOKS[look].mix), ...(at && { left: percent(at.pad, at.width), top: percent(at.pad, at.height), width: percent(at.w, at.width), height: percent(at.h, at.height) }) }}
            className={`${at ? "absolute object-cover" : "size-full object-contain"} ${mirrored ? "-scale-x-100" : ""}`}
          />
          {at && frame !== "polos" && <FrameArt kind={frame} videoW={size.w} videoH={size.h} type={info.type} date={longDate(info.date)} greeting={info.greeting} />}
        </div>
        </div>
        {countdown && (
          <p role="status" className="pointer-events-none absolute inset-0 grid place-content-center text-center [text-shadow:0_1px_8px_rgba(0,0,0,.8)]">
            <span className="font-display text-[96px] leading-none text-white">{countdown.seconds}</span>
            <span className="text-sm font-medium text-white">Foto {countdown.shot} dari {STRIP_SHOTS}</span>
          </p>
        )}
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
                    if (file) await keep(frame === "polos" ? file : await framed([file], frame).catch(() => file));
                    input.value = "";
                  }}
                />
              </label>
            )}
          </div>
        )}
        {ready && error && <p role="alert" className="absolute inset-x-4 top-[calc(env(safe-area-inset-top)+76px)] z-20 rounded-[9px] bg-black/80 px-3 py-2 text-center text-sm">{error}</p>}
      </div>

      <div className="absolute inset-x-0 bottom-0 z-10 grid grid-cols-1 gap-2 bg-linear-to-t from-black/80 via-black/55 to-transparent pt-6 pb-[max(.75rem,env(safe-area-inset-bottom))] [text-shadow:0_1px_4px_rgba(0,0,0,.8)]">
        {/* One row for both choices, so the picture keeps its height. */}
        <div className="flex items-center gap-2 pl-4">
          <button type="button" disabled={busy} onClick={() => setChoosing((c) => (c === "filter" ? "bingkai" : "filter"))} className="flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-white/50 bg-black/45 px-3 text-sm disabled:cursor-not-allowed">
            {choosing === "filter" ? <FrameIcon className="size-4" aria-hidden /> : <Palette className="size-4" aria-hidden />}
            {choosing === "filter" ? "Bingkai" : "Filter"}
          </button>
          <div role="radiogroup" aria-label={choosing === "filter" ? "Filter" : "Bingkai"} className="flex min-w-0 flex-1 gap-1 overflow-x-auto pr-4">
            {(choosing === "filter" ? Object.entries(LOOKS).map(([key, l]) => [key, l.label]) : Object.entries(FRAMES)).map(([key, label]) => (
              <button key={key} type="button" role="radio" aria-checked={(choosing === "filter" ? look : frame) === key} disabled={busy} onClick={() => (choosing === "filter" ? setLook(key as Look) : setFrame(key as Frame))} className="min-h-11 shrink-0 cursor-pointer rounded-full px-3.5 text-sm aria-checked:bg-white aria-checked:text-black aria-checked:[text-shadow:none]">
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-3 items-center justify-items-center px-5">
          <button type="button" onClick={openTray} aria-label={`Lihat jepretan, ${drafts.length} belum diunggah`} disabled={busy} className="relative grid size-14 cursor-pointer place-items-center rounded-[9px] bg-black/45">
            {drafts.length ? <Thumb blob={drafts[drafts.length - 1].blob} className="absolute inset-0 size-full rounded-[9px] object-cover" /> : <Images className="size-6" aria-hidden />}
            {drafts.length > 0 && <span className="absolute -top-2 -right-2 grid min-w-6 place-items-center rounded-full bg-white px-1.5 text-[13px] font-medium text-black">{drafts.length}</span>}
          </button>
          <button type="button" aria-label="Jepret" disabled={!ready || busy} onClick={shoot} className="size-18 cursor-pointer rounded-full border-4 border-white p-1 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40">
            <span className="block size-full rounded-full bg-white" />
          </button>
          <p className="text-center text-[13px]">Sisa unggah<br /><b className="text-lg font-medium">{unlimited ? "∞" : left}</b></p>
        </div>
        <p aria-live="polite" className="flex items-center justify-center gap-2 px-5 text-center text-xs empty:hidden">{sending && <Spinner className="size-3" />}{sending}</p>
      </div>

      <dialog ref={tray} onClose={() => { setTrayOpen(false); setShots([]); if (wantsAlbum) router.push("/dashboard"); else setAtAlbum(false); }} aria-label="Album acara" className="m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto bg-[#151413] text-white">
        <div className="flex min-h-full flex-col">
          <header className="relative grid min-h-[46svh] content-end">
            {/* eslint-disable-next-line @next/next/no-img-element -- already sized */}
            <img src={painting(info.type)} alt="" className="absolute inset-0 size-full object-cover object-[50%_30%]" />
            {/* The title sits on the photo, so the shade has to stay dark enough for white text on any picture. */}
            <div className="relative grid gap-4 bg-linear-to-t from-[#151413] via-[#151413]/75 to-transparent px-5 pt-24 pb-4 text-center">
              <h2 className="font-display text-[34px] leading-[1.1] text-balance wrap-break-word">{info.name}</h2>
              <div className="mx-auto grid w-full max-w-md grid-cols-3 divide-x divide-white/30">
                <Count value={info.photos} label="Momen" />
                <Count value={unlimited ? "∞" : left} label="Sisa jepret" />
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
              <>
              <button type="button" disabled={Boolean(zipping)} onClick={() => downloadAll(photos)} className={`${button} gap-2 border border-white/25`}>
                {zipping ? <Spinner className="size-5" /> : <Download className="size-5" aria-hidden />}
                {zipping || "Unduh semua foto (ZIP)"}
              </button>
              <ul aria-label="Foto dari tamu" className="grid grid-cols-3 gap-2">
                {photos.map((photo, i) => (
                  <li key={photo} className="relative">
                    <a href={`/api/tamu/${id}/foto?f=${photo}`} target="_blank" rel="noopener" className="relative block aspect-[3/4] overflow-hidden rounded-[9px]">
                      <Skeleton className="absolute inset-0" />
                      {/* eslint-disable-next-line @next/next/no-img-element -- already sized, behind the owner's cookie */}
                      <img src={`/api/tamu/${id}/foto?f=${photo}&kecil`} alt={`Foto tamu ${i + 1}`} loading="lazy" className="relative size-full object-cover" />
                    </a>
                    <button type="button" aria-label={`Hapus foto tamu ${i + 1}`} onClick={() => deleteFromAlbum(photo)} className="absolute right-1 bottom-1 grid size-11 cursor-pointer place-items-center rounded-full bg-black/70 text-white">
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
              </>
            )}

            {drafts.length === 0 ? (
              !wantsAlbum && <p className="py-8 text-center">Belum ada jepretanmu yang menunggu. Tutup layar ini lalu jepret.</p>
            ) : (
              <>
                <p className="text-center text-[15px]">{unlimited ? "Pilih foto untuk diunggah." : left > 0 ? `Pilih sampai ${left} foto untuk diunggah.` : "Jatah unggahmu sudah habis. Terima kasih sudah ikut memotret!"}</p>
                <ul className="grid grid-cols-3 gap-2">
                  {drafts.map((shot, i) => {
                    const on = ticked.includes(shot.key);
                    return (
                      <li key={String(shot.key)} className="relative">
                        <button type="button" aria-pressed={on} aria-label={`Pilih foto ${i + 1}`} disabled={!on && ticked.length >= left} onClick={() => setPicked(togglePick(ticked, shot.key, left))} className="block aspect-[3/4] w-full cursor-pointer overflow-hidden rounded-[9px] outline-offset-2 outline-white disabled:cursor-not-allowed disabled:opacity-50 aria-pressed:outline-3">
                          <Thumb blob={shot.blob} className="size-full bg-white/10 object-contain" />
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
            <p aria-live="polite" className="text-center text-sm">{sending || (used > 0 ? "Semua foto yang kamu unggah sudah terkirim." : "")}</p>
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

          {(info.owner || shots.length > 0) && (
            <div className="sticky bottom-0 mt-auto bg-[#151413] px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <div className="mx-auto flex max-w-md flex-wrap gap-3">
                {drafts.length > 0 && (
                  <button type="button" className={`${button} gap-2 border border-white/25`} disabled={busy || ticked.length === 0} onClick={upload}>
                    {busy ? <Spinner className="size-5" /> : <Upload className="size-5" aria-hidden />}
                    {ticked.length ? `Unggah ${ticked.length}` : "Unggah"}
                  </button>
                )}
                {shots.length > 0 && (
                  <button type="button" className={`${button} flex-1 gap-2 border border-white/25`} onClick={saveAll}>
                    <Download className="size-5" aria-hidden />
                    Simpan {shots.length} ke galeri
                  </button>
                )}
                {info.owner && (
                  <button type="button" onClick={() => { sheet.current?.showModal(); sheet.current?.focus(); }} className="inline-flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-[28.8px] bg-[#ebe8e2] font-medium text-black active:scale-[0.98]">
                    <QrCode className="size-5" aria-hidden />
                    Undang tamu
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
        <button type="button" aria-label={wantsAlbum ? "Kembali ke dashboard" : "Kembali ke kamera"} onClick={() => (wantsAlbum ? router.push("/dashboard") : tray.current?.close())} className="fixed top-[max(0.75rem,env(safe-area-inset-top))] right-3 grid size-11 cursor-pointer place-items-center rounded-full bg-black text-white">
          <X className="size-5" aria-hidden />
        </button>
      </dialog>
      {info.owner && <InviteSheet sheet={sheet} id={id} name={info.name} />}
    </>
  );
}
