"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { bitmap, drawCard, guestUrl, longDate, PRESETS } from "@/lib/card";
import { api } from "@/lib/upload";
import { shiftDay, TYPES, type EventType } from "@/lib/validate";
import { button, field, painting } from "../../ui";
import { Loading, Spinner } from "@/app/spinner";

type Owned = { name: string; date: string; vendor: string; type: EventType; album: string | null };

export default function QrPage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <Suspense fallback={<Loading text="Memuat..." />}>
        <Editor />
      </Suspense>
    </main>
  );
}

function Editor() {
  const { id } = useParams<{ id: string }>();
  const owner = `/api/tamu/${id}/pemilik?k=${encodeURIComponent(useSearchParams().get("k") ?? "")}`;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [info, setInfo] = useState<Owned | null>(null);
  const [name, setName] = useState("");
  const [vendor, setVendor] = useState("");
  const [picked, setPicked] = useState("");
  const [background, setBackground] = useState<ImageBitmap>();
  const [error, setError] = useState("");
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    api<Owned>(owner).then(async (data) => {
      setName(data.name);
      setVendor(data.vendor);
      setPicked(data.type);
      setBackground(await bitmap(painting(data.type)));
      setInfo(data);
    }).catch((e) => setError((e as Error).message));
  }, [owner]);

  useEffect(() => {
    if (!info || !canvas.current) return;
    const card = { type: info.type, date: info.date, name: name.trim() || info.name, vendor: vendor.trim(), link: guestUrl(id) };
    drawCard(canvas.current, card, background).catch(() => setError("Kartu gagal digambar. Muat ulang halaman ini."));
  }, [info, id, name, vendor, background]);

  async function choose(key: string, source: Blob | string) {
    try {
      setBackground(await bitmap(source));
      setPicked(key);
      setError("");
    } catch {
      setError("Gambar tidak bisa dibaca. Pakai JPG atau PNG.");
    }
  }

  async function open() {
    if (!confirm("Buka album sekarang? Foto terbaru akan tampil di halaman tamu.")) return;
    setOpening(true);
    try {
      const { album } = await api<{ album: string }>(owner, {});
      setInfo((old) => old && { ...old, album });
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOpening(false);
    }
  }

  function download() {
    canvas.current?.toBlob((blob) => {
      if (!blob) return setError("Kartu gagal disimpan, coba lagi.");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `QR ${name.trim() || info!.name}.png`;
      a.click();
      URL.revokeObjectURL(a.href);
    }, "image/png");
  }

  if (!info) return error
    ? <div className="grid justify-items-start gap-4"><p role="alert">{error}</p><Link href="/masuk" className={button}>Minta link baru</Link></div>
    : <Loading text="Memuat..." />;

  return (
    <div className="grid items-start gap-8 md:grid-cols-[minmax(0,420px)_1fr] md:grid-rows-[auto_1fr] md:gap-x-16">
      <div className="grid gap-4 md:col-start-2 md:gap-8">
        <Link href="/dashboard" className="min-h-11 w-fit content-center underline">Ke dashboard</Link>
        <h1 className="font-display text-[43px] leading-[1.1] font-medium tracking-[-0.005em] text-balance wrap-break-word">{info.name}</h1>
        <div className="grid gap-3">
          {info.album ? (
            <Link href={info.album} className={button}>Lihat foto album</Link>
          ) : (
            <>
              <p>Album belum dibuka. Buka saat kamu siap melihat fotonya.</p>
              <button type="button" className={button} onClick={open} disabled={opening}>{opening ? <><Spinner className="mr-2 size-4" />Membuka album...</> : "Buka album sekarang"}</button>
            </>
          )}
        </div>
      </div>
      <canvas ref={canvas} role="img" aria-label={`Kartu QR ${name || info.name}`} className="mx-auto w-full max-w-[420px] rounded-[9px] md:sticky md:top-6 md:col-start-1 md:row-span-2 md:row-start-1" />
      <div className="grid gap-8 md:col-start-2">
        <div className="grid gap-3">
          <h2 className="font-display text-[30px] leading-[1.1] font-medium">QR untuk tamu</h2>
          <p>Tamu bisa memotret dari {longDate(shiftDay(info.date, -1))} sampai {longDate(shiftDay(info.date, 1))}. Taruh kartunya di meja tamu, pintu masuk, atau kirim lewat chat.</p>
        </div>
        {error && <p role="alert" className="border-y border-black py-3 font-medium">{error}</p>}
        <label className="grid gap-1 font-medium">
          Nama acara
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="off" className={field} />
        </label>
        <label className="grid gap-1 font-medium">
          Vendor foto (boleh kosong)
          <input value={vendor} onChange={(e) => setVendor(e.target.value)} maxLength={60} autoComplete="off" className={field} />
        </label>
        <fieldset className="grid gap-3">
          <legend className="mb-3 font-medium">Gambar latar</legend>
          <div className="grid grid-cols-4 gap-3">
            {TYPES.map((t) => (
              <button key={t} type="button" aria-pressed={picked === t} aria-label={`Lukisan ${PRESETS[t].label}`} onClick={() => choose(t, painting(t))} className="aspect-[3/4] cursor-pointer overflow-hidden rounded-[9px] outline-offset-3 outline-black aria-pressed:outline-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- same file the canvas draws, so it loads once */}
                <img src={painting(t)} alt="" className="size-full object-cover" />
              </button>
            ))}
          </div>
          <label className="min-h-11 cursor-pointer content-center underline has-focus-visible:outline-2">
            {picked === "sendiri" ? "Ganti gambar sendiri" : "Unggah gambar sendiri"}
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; if (file) choose("sendiri", file); e.target.value = ""; }} />
          </label>
        </fieldset>
        <div className="grid gap-3">
          <button type="button" className={button} onClick={download}>Unduh kartu QR</button>
          <a href={guestUrl(id)} target="_blank" rel="noopener" className="min-h-11 content-center text-center underline">Lihat halaman tamu</a>
          <p className="text-sm">Ukuran A6, siap cetak. Perubahan di sini hanya untuk kartu, jadi unduh sebelum menutup halaman.</p>
        </div>
      </div>
    </div>
  );
}
