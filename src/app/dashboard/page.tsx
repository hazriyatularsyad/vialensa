"use client";

import { Camera, Images, LogOut, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { longDate } from "@/lib/card";
import { THEMES } from "@/lib/frame-art";
import { MAX_GREETING, phase, shiftDay, type EventType } from "@/lib/validate";
import { Mark } from "../art";
import { guestsText, rupiah, TRIAL, UNLIMITED, wa } from "../order";
import { painting } from "../tamu/a/ui";
import { Skeleton, Spinner } from "@/app/spinner";

type Album = {
  id: string; name: string; date: string; type: EventType; guests: number; quota: number;
  paid: boolean; revealed: boolean; price: number | null; email: string; key: string; photos: number; scans: number; cover: string | null; greeting: string;
};

const manage = (a: Album) => `/tamu/a/${a.id}/qr?k=${a.key}`;

/** The words on the guests' photo frames. Empty means the default for this kind of event. */
function Greeting({ album }: { album: Album }) {
  const [text, setText] = useState(album.greeting);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNote("");
    try {
      const res = await fetch(`/api/tamu/${album.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ greeting: text }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error);
      setText(data.greeting);
      setNote(data.greeting ? "Tersimpan." : "Kembali ke ucapan bawaan.");
    } catch (error) {
      setNote((error as Error).message || "Ucapan belum tersimpan. Coba lagi.");
    }
    setSaving(false);
  }

  return (
    <form onSubmit={save} className="grid gap-2">
      <label htmlFor={`greeting-${album.id}`} className="text-[15px]">Ucapan di bingkai foto</label>
      <div className="flex gap-2">
        <input id={`greeting-${album.id}`} value={text} onChange={(e) => { setText(e.target.value); setNote(""); }} maxLength={MAX_GREETING} placeholder={THEMES[album.type].greeting} className="min-h-12 min-w-0 flex-1 rounded-pill border border-paper/30 bg-transparent px-4 placeholder:text-paper/60" />
        <button type="submit" disabled={saving} className="pill pill-reverse">{saving ? <Spinner className="size-4" /> : "Simpan"}</button>
      </div>
      <p role="status" className="text-[13px] text-paper/70">{note}</p>
    </form>
  );
}

export default function DashboardPage() {
  const [albums, setAlbums] = useState<Album[]>();
  const [online, setOnline] = useState(true);
  const [error, setError] = useState("");
  const [paying, setPaying] = useState("");
  const router = useRouter();

  const load = useCallback(() => {
    fetch("/api/akun").then(async (res) => {
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setAlbums(data.albums);
      setOnline(data.online);
      setError("");
    }).catch(() => setError("Albummu belum bisa dimuat. Periksa internetmu, lalu coba lagi."));
  }, []);

  useEffect(() => {
    load();
    // Coming back from the payment page with the Back button restores this page as it was left.
    const back = () => { setPaying(""); load(); };
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, [load]);

  async function pay(album: Album) {
    setPaying(album.id);
    setError("");
    try {
      const res = await fetch(`/api/tamu/${album.id}/bayar`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: album.email }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error);
      location.assign(data.pay);
    } catch (e) {
      setError((e as Error).message || "Pembayaran belum bisa dibuka. Coba lagi.");
      setPaying("");
    }
  }

  async function signOut() {
    if (!confirm("Keluar? Untuk masuk lagi, minta link lewat email.")) return;
    await fetch("/api/akun", { method: "DELETE" });
    router.push("/");
  }

  const active = albums?.filter((a) => a.paid) ?? [];
  const drafts = albums?.filter((a) => !a.paid) ?? [];

  return (
    <div className="flex min-h-svh flex-col gap-2 bg-ink text-paper md:grid md:grid-cols-[260px_1fr] md:gap-0">
      {/* On phones the albums come before the drafts and the account, so the aside dissolves into the page. */}
      <aside className="contents md:flex md:flex-col md:gap-8 md:border-r md:border-paper/10 md:px-4 md:py-5">
        <Link href="/" className="order-1 mx-5 mt-5 flex min-h-11 items-center gap-2 md:m-0 md:order-none"><Mark /><span className="display text-xl">Vialensa</span></Link>
        <nav aria-label="Dashboard" className="hidden md:block">
          <span aria-current="page" className="flex min-h-12 items-center gap-3 rounded-card bg-paper px-4 font-medium text-ink"><Images className="size-5" aria-hidden />Foto</span>
        </nav>

        {drafts.length > 0 && (
          <section aria-labelledby="drafts" className={`mx-5 grid gap-3 md:mx-0 ${active.length ? "order-3" : "order-1 mt-4 md:mt-0"}`}>
            <h2 id="drafts" className="text-[15px] text-paper/70">Draft belum dibayar</h2>
            {drafts.map((a) => (
              <article key={a.id} className="grid gap-2 rounded-card border border-dashed border-paper/30 p-4">
                <h3 className="font-medium wrap-break-word">{a.name}</h3>
                <p className="text-[13px] text-paper/70">{longDate(a.date)}. {a.guests === UNLIMITED ? "Tamu tanpa batas" : `Sampai ${guestsText(a.guests)}`}, {a.quota >= UNLIMITED ? "foto tanpa batas" : `${a.quota} foto per tamu`}</p>
                <p className="display text-[26px] lining-nums">{a.price ? rupiah(a.price) : "Harga belum tersedia"}</p>
                {online ? (
                  <button type="button" disabled={!a.price || Boolean(paying)} onClick={() => pay(a)} className="pill pill-reverse">
                    {paying === a.id ? <><Spinner className="mr-2 size-4" />Membuka...</> : "Bayar sekarang"}
                  </button>
                ) : (
                  <>
                    <p className="text-[13px] text-paper/70">Pesananmu sudah tercatat. Album aktif setelah pembayaran kami terima.</p>
                    <a href={wa(`Halo Ranah Digital, saya mau bayar album Vialensa "${a.name}" (${longDate(a.date)}), ${a.price ? rupiah(a.price) : "harga belum tampil"}. Nomor pesanan: ${a.id.slice(0, 8)}.`)} target="_blank" rel="noopener" className="pill pill-reverse">Bayar lewat WhatsApp</a>
                  </>
                )}
              </article>
            ))}
          </section>
        )}

        {albums && albums.length > 0 && (
          <div className="order-3 mx-5 my-5 grid gap-2 rounded-card border border-paper/10 p-4 md:mx-0 md:mt-auto md:mb-0">
            <p className="text-[13px] wrap-break-word text-paper/70">{(active[0] ?? drafts[0]).email}</p>
            <button type="button" onClick={signOut} className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-left hover:underline"><LogOut className="size-4" aria-hidden />Keluar</button>
          </div>
        )}
      </aside>

      <main className="order-2 grid content-start gap-6 px-5 py-4 md:px-10 md:py-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="display text-[56px] leading-none">Foto</h1>
          <Link href="/buat" className="pill pill-reverse gap-2"><Plus className="size-4" aria-hidden />Acara baru</Link>
        </div>

        {error && (
          <p role="alert" className="rounded-card border border-paper/30 p-4">{error} <button type="button" onClick={load} className="cursor-pointer underline">Coba lagi</button></p>
        )}

        {!albums ? (
          !error && <div role="status" aria-label="Memuat album" className="w-full max-w-[370px]"><Skeleton className="aspect-[3/4] rounded-card!" /></div>
        ) : albums.length === 0 ? (
          <div className="grid max-w-md gap-4">
            <p>Belum ada album di browser ini. Kalau sudah pernah membuat album, masuk dengan emailmu.</p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <Link href="/masuk" className="pill pill-reverse">Masuk</Link>
              <Link href="/coba" className="min-h-11 content-center underline">Coba gratis</Link>
            </div>
          </div>
        ) : (
          <>
            {active.length > 0 && <h2 className="text-[15px] text-paper/70">Aktif</h2>}
            <ul className="grid gap-6 sm:grid-cols-[repeat(auto-fill,minmax(280px,370px))]">
              {active.map((a) => (
                <li key={a.id} className="grid content-start gap-3">
                  <div className="relative aspect-square overflow-hidden rounded-card sm:aspect-[3/4]">
                  {/* eslint-disable-next-line @next/next/no-img-element -- already sized, and the cover keeps changing */}
                  <img src={a.cover ? `/api/tamu/${a.id}/cover?v=${a.cover}` : painting(a.type)} alt="" onError={(e) => { e.currentTarget.src = painting(a.type); }} className="absolute inset-0 size-full object-cover" />
                  <Link href={`/tamu/a/${a.id}?album`} className="absolute inset-0 flex flex-col justify-between bg-linear-to-b from-black/80 via-black/10 to-black/70 p-6 -outline-offset-4">
                    <span className="grid gap-1">
                      <span className="display text-[34px] leading-[1.1] wrap-break-word">{a.name}</span>
                      <span className="text-[15px]">{longDate(a.date)}</span>
                    </span>
                    <span className="flex items-center justify-between gap-3">
                      <span className="underline">Lihat foto album</span>
                      <span className="inline-flex items-center gap-2 rounded-pill bg-black/70 px-3 py-1.5 text-[15px]"><Camera className="size-4" aria-hidden />{a.photos.toLocaleString("id-ID")} foto</span>
                    </span>
                  </Link>
                  </div>
                  <p className="text-[15px] text-paper/70">
                    {phase(a.date) === "after" ? "Masa memotret sudah selesai." : `Tamu bisa memotret dari ${longDate(shiftDay(a.date, -1))} sampai ${longDate(shiftDay(a.date, 1))}.`}
                  </p>
                  {/* The guest QR is under "Undang tamu" in the album; only an unopened album still needs this page. */}
                  {!a.revealed && <Link href={manage(a)} className="pill pill-reverse">QR dan buka album</Link>}
                  <Greeting album={a} />
                  {a.guests === TRIAL.guests && (
                    <div className="grid gap-3 rounded-card border border-paper/20 p-4">
                      <p><span className="rounded-pill bg-paper px-2.5 py-0.5 text-[13px] font-medium text-ink">Uji coba</span></p>
                      <p className="text-[15px]">{Math.min(a.scans, a.guests)} dari {a.guests} tamu sudah membuka, {a.photos} dari {a.guests * a.quota} foto terisi. Album penuh dibuat terpisah, jadi foto uji coba tidak ikut pindah.</p>
                      <Link href="/buat" className="min-h-11 content-center text-center text-[15px] underline">Buat album penuh</Link>
                    </div>
                  )}
                </li>
              ))}
              <li className="grid min-h-40 rounded-card border border-dashed border-paper/30 sm:aspect-[3/4]">
                <Link href="/buat" className="grid place-content-center justify-items-center gap-4 rounded-card hover:bg-paper/5">
                  <span className="grid size-16 place-items-center rounded-card border border-paper/20"><Plus aria-hidden /></span>
                  Buat acara
                </Link>
              </li>
            </ul>
          </>
        )}

        <Link href="/masuk" className="mt-6 min-h-11 w-fit content-center justify-self-center text-[15px] text-paper/70 underline">Albummu tidak ada di sini?</Link>
      </main>
    </div>
  );
}
