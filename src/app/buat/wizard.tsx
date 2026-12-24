"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ART, Crop, Hexagon } from "../art";
import { priceFor } from "@/lib/pay";
import { CHECKOUT, EMPTY, GUESTS, guestsText, KEY, longDate, LOOKS, MADE, QUOTAS, reachable, REVEALS, rupiah, STEPS, today, TYPES, UNLIMITED, wa, type Order } from "../order";
import { Spinner } from "@/app/spinner";

const questions: Record<(typeof STEPS)[number], string> = {
  type: "Acara apa yang kamu rencanakan?",
  date: "Kapan acaranya?",
  guests: "Berapa tamu yang akan memotret?",
  quota: "Berapa foto untuk setiap tamu?",
  look: "Kamera mana yang kamu pilih?",
  reveal: "Kapan fotonya boleh dilihat?",
  name: "Apa nama albumnya?",
};

function saved(): Order {
  try {
    let order = { ...EMPTY, ...JSON.parse(sessionStorage.getItem(KEY) ?? "{}") };
    const query = new URLSearchParams(location.search); // set by the header's "Untuk acara" menu and /harga
    const type = query.get("acara");
    const guests = Number(query.get("tamu"));
    const quota = Number(query.get("foto"));
    const before = order;
    order = { ...order, ...(type && Object.hasOwn(TYPES, type) && { type }), ...(GUESTS.some((n) => n === guests) && { guests }), ...(QUOTAS.some((n) => n === quota) && { quota }) };
    // An unpaid album keeps the package it was made with, so a new pick must not pay for the old one.
    if (order.guests !== before.guests || order.quota !== before.quota) {
      sessionStorage.removeItem(MADE);
      sessionStorage.setItem(KEY, JSON.stringify(order));
    }
    return order;
  } catch {
    return EMPTY; // storage blocked or edited by hand: start over
  }
}

/** The unpaid album of this order, so a second try pays for it instead of creating another. */
function savedAlbum() {
  try {
    return sessionStorage.getItem(MADE);
  } catch {
    return null;
  }
}

const onHash = (run: () => void) => {
  window.addEventListener("hashchange", run);
  return () => window.removeEventListener("hashchange", run);
};
const go = (step: number) => { location.hash = String(step + 1); };

export function Wizard() {
  const [order, setOrder] = useState(saved);
  const asked = useSyncExternalStore(onHash, () => Number(location.hash.slice(1)) - 1);
  const step = Math.min(Math.max(Math.trunc(asked) || 0, 0), reachable(order));
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  // A new question replaces the old one in place, so move focus for keyboard and screen readers.
  useEffect(() => {
    if (first.current) first.current = false;
    else heading.current?.focus();
  }, [step]);

  // A link or reload past the first unanswered question: fix the hash, or the next answer would skip ahead.
  useEffect(() => {
    if (location.hash && asked !== step) location.replace(`#${step + 1}`);
  }, [asked, step]);

  function set(change: Partial<Order>) {
    const next = { ...order, ...change };
    setOrder(next);
    // The pick from the URL is saved now; left there, a reload would override a later change.
    if (location.search) history.replaceState(history.state, "", location.pathname + location.hash);
    try { sessionStorage.removeItem(MADE); sessionStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode: the draft just does not survive a reload */ }
  }

  if (step === CHECKOUT) return <Checkout order={order} heading={heading} />;
  const id = STEPS[step];

  return (
    <form className="flex flex-1 flex-col" onSubmit={(e) => { e.preventDefault(); go(step + 1); }}>
      <div role="img" aria-label={`Pertanyaan ${step + 1} dari ${CHECKOUT}`} className="flex justify-center gap-1.5 py-4">
        {STEPS.map((s, i) => <Hexagon key={s} filled={i <= step} />)}
      </div>
      <motion.div key={id} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }} className="m-auto grid w-full max-w-3xl justify-items-center gap-10 py-8 md:my-0 md:pt-[10svh] md:pb-12">
        <h1 ref={heading} id="question" tabIndex={-1} className="display text-center text-[clamp(2.25rem,5vw,52px)] leading-none outline-none">{questions[id]}</h1>

        {id === "type" && <Choices name={id} value={order.type} options={Object.entries(TYPES)} pick={(type) => set({ type: type as Order["type"] })} stacked />}
        {id === "date" && (
          <div className="grid justify-items-center gap-4 text-center">
            <input type="date" required min={today()} value={order.date} aria-labelledby="question" onChange={(e) => set({ date: e.target.value })} className="min-h-14 border-b border-ink bg-transparent px-2 text-[26px]" />
            <p>Tamu bisa memotret dari sehari sebelum sampai sehari sesudah tanggal ini.</p>
          </div>
        )}
        {id === "guests" && (
          <>
            <Choices name={id} value={order.guests} options={GUESTS.map((n) => [n, n === UNLIMITED ? "Tanpa batas" : String(n)])} pick={(n) => set({ guests: Number(n) as Order["guests"] })} />
            <p className="max-w-[44ch] text-center">Hitung yang akan memotret, bukan semua undangan. Harganya mengikuti jumlah ini dan jumlah foto per tamu, <a href="/harga" target="_blank" className="underline">lihat daftar harga</a>.</p>
          </>
        )}
        {id === "quota" && (
          <>
            {order.guests === UNLIMITED ? (
              <p className="display text-center text-[34px] leading-[1.1]">Tanpa batas, sama seperti jumlah tamunya</p>
            ) : (
              <>
                <Choices name={id} value={order.quota} options={QUOTAS.map((n) => [n, String(n)])} pick={(n) => set({ quota: Number(n) as Order["quota"] })} />
                <p aria-live="polite">{`${order.guests} tamu, hingga ${(order.guests * order.quota).toLocaleString("id-ID")} foto.`}</p>
              </>
            )}
          </>
        )}
        {id === "look" && (
          <>
            <div className="relative size-60 overflow-hidden rounded-full"><Crop src={ART.party} at={[80, 44]} zoom={2.8} filter={LOOKS[order.look][2]} sizes="800px" /></div>
            <Choices name={id} value={order.look} options={Object.entries(LOOKS).map(([k, v]) => [k, v[0]])} pick={(look) => set({ look: look as Order["look"] })} />
            <p aria-live="polite">{LOOKS[order.look][1]}</p>
            <p className="text-center text-[15px]">Ini filter awalnya. Tamu masih bisa menggantinya saat memotret.</p>
          </>
        )}
        {id === "reveal" && (
          <>
            <Choices name={id} value={order.reveal} options={Object.entries(REVEALS).map(([k, v]) => [k, v[0]])} pick={(reveal) => set({ reveal: reveal as Order["reveal"] })} />
            <p aria-live="polite" className="text-center">{REVEALS[order.reveal][1]}</p>
          </>
        )}
        {id === "name" && (
          <div className="grid w-full max-w-xl gap-4 text-center">
            <input required pattern=".*\S.*" title="Isi nama album" maxLength={80} value={order.name} aria-labelledby="question" placeholder="Rina & Budi" autoComplete="off" onChange={(e) => set({ name: e.target.value })} className="min-h-14 w-full border-b border-ink bg-transparent text-center text-[26px] placeholder:text-graphite" />
            <p>Nama ini tampil di kartu QR dan halaman tamu.</p>
          </div>
        )}
      </motion.div>
      <div className="mx-auto flex w-full max-w-md items-center gap-4">
        {step > 0 && <button type="button" onClick={() => go(step - 1)} className="min-h-11 cursor-pointer px-3 hover:underline">Kembali</button>}
        <button className="pill flex-1">{step === CHECKOUT - 1 ? "Lihat pesanan" : "Lanjut"}</button>
      </div>
    </form>
  );
}

function Choices({ name, value, options, pick, stacked }: { name: string; value: string | number; options: (readonly [string | number, string])[]; pick: (value: string) => void; stacked?: boolean }) {
  return (
    <div role="radiogroup" aria-labelledby="question" className={`flex flex-wrap justify-center gap-x-8 gap-y-3 ${stacked ? "flex-col items-center" : ""}`}>
      {options.map(([id, label]) => (
        <label key={id} className="relative grid cursor-pointer justify-items-center gap-2 px-1 has-focus-visible:outline-2 has-focus-visible:outline-offset-4">
          <input type="radio" required name={name} value={id} checked={value === id} onChange={(e) => pick(e.target.value)} className="peer absolute inset-0 cursor-pointer opacity-0" />
          <span className="display text-[clamp(2.125rem,5vw,43px)] leading-[1.1] peer-checked:italic">{label}</span>
          <span className="opacity-0 peer-checked:opacity-100"><Hexagon filled /></span>
        </label>
      ))}
    </div>
  );
}

const included = (order: Order): [string, string][] => [
  [order.guests === UNLIMITED ? "Kamera tamu tanpa batas" : `${order.guests} kamera tamu`, order.guests === UNLIMITED ? "Foto tanpa batas" : `${order.quota} foto per tamu`],
  ["QR dan link album", "Tanpa unduh aplikasi"],
  ["Waktu buka foto", REVEALS[order.reveal][0]],
  ["Galeri acaramu", "Online, hanya untukmu"],
];

function Checkout({ order, heading }: { order: Order; heading: React.RefObject<HTMLHeadingElement | null> }) {
  const [email, setEmail] = useState("");
  const [vendor, setVendor] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [prices, setPrices] = useState<Record<string, number>>();
  const [online, setOnline] = useState(true); // false: no Midtrans yet, so the order is paid through WhatsApp
  const price = prices && priceFor(prices, order.guests, order.quota);
  const ready = price !== undefined && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  useEffect(() => {
    fetch("/api/tamu/harga").then((res) => (res.ok ? res.json() : Promise.reject())).then(
      (data) => { setPrices(data.prices); setOnline(data.online); },
      () => setError("Harga belum bisa dimuat. Muat ulang halaman ini."),
    );
    // Coming back from the payment page with the Back button restores this page as it was left.
    const back = () => setBusy(false);
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);

  async function activate() {
    setBusy(true);
    setError("");
    try {
      const made = savedAlbum();
      const res = await fetch(made ? `/api/tamu/${made}/bayar` : "/api/tamu", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...order, vendor, email }) });
      const data = await res.json().catch(() => ({}));
      if (data.id) try { sessionStorage.setItem(MADE, data.id); } catch { /* private mode: a retry creates a new album */ }
      if (!res.ok || !data.pay) throw new Error(data.error);
      location.assign(data.pay);
    } catch (e) {
      // fetch reports a dead connection as a TypeError with an English message.
      setError((!(e instanceof TypeError) && (e as Error).message) || "Pembayaran belum bisa dibuka. Periksa internetmu, lalu coba lagi.");
      setBusy(false);
    }
  }

  const rows: [string, ReactNode][] = [
    ["Jenis acara", order.type && TYPES[order.type]],
    ["Tanggal", longDate(order.date)],
    ["Jumlah tamu", order.guests === UNLIMITED ? "Tanpa batas" : order.guests],
    ["Foto per tamu", order.guests === UNLIMITED ? "Tanpa batas" : order.quota],
    ["Kamera", LOOKS[order.look][0]],
    ["Album dibuka", REVEALS[order.reveal][0]],
    ["Nama album", order.name],
  ];

  return (
    <div className="mx-auto grid w-full max-w-5xl flex-1 content-center gap-10 py-10 md:grid-cols-[1fr_400px] md:gap-16">
      <section>
        <h1 ref={heading} tabIndex={-1} className="display text-[clamp(2.5rem,5vw,52px)] leading-none outline-none">Albummu siap diaktifkan</h1>
        <dl className="mt-10 border-t border-ink">
          {rows.map(([label, value], i) => (
            <div key={label} className="flex items-center gap-4 border-b border-ink py-1">
              <dt className="w-32 shrink-0 text-[15px]">{label}</dt>
              <dd className="min-w-0 flex-1 font-medium wrap-break-word">{value}</dd>
              <dd><a href={`#${i + 1}`} aria-label={`Ubah ${label.toLowerCase()}`} className="inline-block min-h-11 content-center px-2 text-[15px] underline">Ubah</a></dd>
            </div>
          ))}
        </dl>
        <h2 className="display mt-12 text-[34px] leading-[1.1]">Sudah termasuk</h2>
        <ul className="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-2">
          {included(order).map(([what, detail]) => (
            <li key={what} className="grid grid-cols-[auto_1fr] items-center gap-x-3">
              <Hexagon filled />
              <span className="font-medium">{what}</span>
              <span className="col-start-2 text-[15px]">{detail}</span>
            </li>
          ))}
        </ul>
      </section>

      <form
        className="notched grid content-start gap-6 self-start rounded-card bg-ink p-6 pt-10 text-paper md:sticky md:top-6"
        onSubmit={(e) => { e.preventDefault(); if (ready) activate(); }}
      >
        <div>
          <p className="text-[15px]">Paket {guestsText(order.guests)}{order.guests !== UNLIMITED && `, hingga ${(order.guests * order.quota).toLocaleString("id-ID")} foto`}</p>
          <p aria-live="polite" className="display mt-3 text-[43px] leading-[1.1]">{price !== undefined ? rupiah(price) : prices ? "Harga belum tersedia" : <span className="flex items-center justify-center gap-3 text-2xl"><Spinner className="size-6" />Memuat harga...</span>}</p>
        </div>
        <label className="grid gap-1 text-[15px]">
          Email untuk link album
          <input type="email" required maxLength={100} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-describedby="email-note" className="min-h-11 border-b border-paper bg-transparent text-base" />
          <span id="email-note">Link album dikirim ke sini setelah pembayaran.</span>
        </label>
        <label className="grid gap-1 text-[15px]">
          Vendor foto (boleh kosong)
          <input maxLength={60} autoComplete="organization" value={vendor} onChange={(e) => setVendor(e.target.value)} className="min-h-11 border-b border-paper bg-transparent text-base" />
        </label>
        <button disabled={!ready || busy} className="pill pill-reverse">{busy ? <><Spinner className="mr-2 size-4" />Sebentar...</> : online ? "Aktifkan album" : "Pesan album"}</button>
        {error && <p role="alert" className="border-y border-paper py-3 text-[15px]">{error}</p>}
        <p className="text-[15px]">{online ? "Pembayaran diproses oleh Midtrans." : "Pesananmu dicatat dulu, lalu kamu bayar lewat WhatsApp."} Ada kendala? <a href={wa("Halo Ranah Digital, saya butuh bantuan mengaktifkan album Vialensa.")} target="_blank" rel="noopener" className="underline">Tulis ke kami</a>.</p>
      </form>
    </div>
  );
}
