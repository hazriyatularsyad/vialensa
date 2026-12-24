"use client";

import { LogOut, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { longDate } from "@/lib/card";
import { Mark } from "../art";
import { guestsText, rupiah, UNLIMITED } from "../order";
import { Skeleton, Spinner } from "../spinner";

type Order = {
  id: string; created: string; name: string; date: string; guests: number | null; quota: number | null; email: string; price: number | null;
  paid: boolean; ended: boolean; trial: boolean; manual: { at: string; note: string } | null; tries: number; link: string | null;
};

const TABS = {
  belum: ["Belum dibayar", (o: Order) => !o.paid],
  aktif: ["Aktif", (o: Order) => o.paid && !o.trial && !o.ended],
  selesai: ["Selesai", (o: Order) => o.paid && !o.trial && o.ended],
  coba: ["Uji coba", (o: Order) => o.trial],
} as const;
type Tab = keyof typeof TABS;

async function call(method: string, body?: object) {
  const res = await fetch("/api/admin", { method, headers: { "content-type": "application/json" }, body: body && JSON.stringify(body) }).catch(() => null);
  const data = await res?.json().catch(() => ({}));
  return { status: res?.status ?? 0, data, error: res?.ok ? "" : data?.error || "Tidak tersambung. Periksa internetmu, lalu coba lagi." };
}

const payment = (o: Order) => (!o.paid ? "Belum dibayar" : o.trial ? "Gratis" : o.manual ? "Diaktifkan manual" : "Lunas");

function Row({ order: o, changed }: { order: Order; changed: (text: string) => void }) {
  const [busy, setBusy] = useState<"" | "cek" | "aktifkan">("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");

  async function act(action: "cek" | "aktifkan") {
    if (action === "aktifkan" && !confirm(`Aktifkan "${o.name}" tanpa pembayaran Midtrans? Ini tidak bisa dibatalkan dari halaman ini.`)) return;
    setBusy(action);
    setMessage("");
    const { data, error } = await call("PATCH", { id: o.id, action, note });
    setBusy("");
    if (error) return setMessage(error);
    if (!data.paid) return setMessage("Midtrans belum mencatat pembayaran untuk pesanan ini.");
    changed(`"${o.name}" sudah aktif. ${data.sent ? "Email link album terkirim ke pemesan." : "Email tidak terkirim, jadi salin link pemilik di tab Aktif dan kirim sendiri."}`);
  }

  return (
    <li className="grid gap-4 rounded-card border border-paper/20 p-4 md:p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <h2 className="text-lg font-medium wrap-break-word">{o.name}</h2>
          <p className="text-[15px] break-all text-paper/80">{o.email || "Tanpa email"}</p>
        </div>
        <div className="sm:text-right">
          <p className="font-medium">{payment(o)}</p>
          <p className="text-[15px] text-paper/80 lining-nums">{o.price ? rupiah(o.price) : o.trial ? "Rp 0" : "Harga belum tercatat"}</p>
        </div>
      </div>
      <p className="text-[15px] text-paper/80">
        Acara {longDate(o.date)}. {o.guests && (o.guests === UNLIMITED ? "Tamu tanpa batas" : guestsText(o.guests))}{o.quota && `, ${o.quota >= UNLIMITED ? "foto tanpa batas" : `${o.quota} foto per tamu`}`}.
        {" "}Dipesan {new Date(o.created).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}.
      </p>
      {o.manual && <p className="text-[15px] wrap-break-word">Alasan ({new Date(o.manual.at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}): {o.manual.note}</p>}

      {!o.paid && (
        <div className="grid gap-4 border-t border-paper/20 pt-4">
          {o.tries > 0 ? (
            <button type="button" disabled={Boolean(busy)} onClick={() => act("cek")} className="pill pill-reverse w-full gap-2 sm:w-fit">
              {busy === "cek" ? <Spinner className="size-4" /> : <RefreshCw className="size-4" aria-hidden />}Cek ke Midtrans
            </button>
          ) : <p className="text-[15px] text-paper/80">Belum ada percobaan bayar yang tercatat.</p>}
          <form onSubmit={(e) => { e.preventDefault(); act("aktifkan"); }} className="grid gap-2">
            <label htmlFor={`note-${o.id}`} className="text-[15px]">Alasan mengaktifkan tanpa Midtrans</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input id={`note-${o.id}`} required minLength={3} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: transfer BCA sudah masuk" className="min-h-12 min-w-0 flex-1 rounded-pill border border-paper/40 bg-transparent px-4 placeholder:text-paper/60" />
              <button disabled={Boolean(busy)} className="pill gap-2 border border-paper/40">{busy === "aktifkan" && <Spinner className="size-4" />}Aktifkan manual</button>
            </div>
          </form>
        </div>
      )}
      {o.link && (
        <button type="button" onClick={() => navigator.clipboard.writeText(o.link!).then(() => setMessage("Link pemilik tersalin. Kirim hanya ke pemesan."), () => setMessage("Link tidak bisa disalin di browser ini."))} className="min-h-11 w-fit cursor-pointer text-left text-[15px] underline">
          Salin link pemilik
        </button>
      )}
      <p role="status" className="text-[15px] empty:hidden">{message}</p>
    </li>
  );
}

export default function AdminPage() {
  const [orders, setOrders] = useState<Order[] | null>(); // null: signed out
  const [tab, setTab] = useState<Tab>("belum");
  const [search, setSearch] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const load = useCallback(() => call("GET").then(({ status, data, error }) => {
    if (status === 401) return setOrders(null);
    setError(error);
    if (!error) setOrders(data.orders);
  }), []);
  useEffect(() => { load(); }, [load]);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await call("POST", { password });
    setError(error);
    if (!error) { setPassword(""); await load(); }
    setBusy(false);
  }

  const words = search.trim().toLowerCase();
  const found = orders?.filter((o) => !words || `${o.name} ${o.email} ${o.id}`.toLowerCase().includes(words)) ?? [];
  const shown = found.filter(TABS[tab][1]);

  return (
    <div className="min-h-svh bg-ink text-paper">
      <main className="mx-auto grid max-w-4xl content-start gap-6 px-5 py-5 md:py-8">
        <div className="flex items-center justify-between gap-4">
          <h1 className="flex items-center gap-2"><Mark /><span className="display text-xl">Vialensa admin</span></h1>
          {orders && (
            <button type="button" onClick={async () => { const { error } = await call("DELETE"); if (error) setError(error); else setOrders(null); }} className="inline-flex min-h-11 cursor-pointer items-center gap-2 hover:underline"><LogOut className="size-4" aria-hidden />Keluar</button>
          )}
        </div>

        {orders === null ? (
          <form onSubmit={signIn} className="mx-auto mt-16 grid w-full max-w-sm gap-6">
            <label className="grid gap-2">
              Kata sandi admin
              <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="min-h-12 rounded-pill border border-paper/40 bg-transparent px-4" />
            </label>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy} className="pill pill-reverse">{busy ? <Spinner className="size-4" /> : "Masuk"}</button>
          </form>
        ) : (
          <>
            {error && <p role="alert" className="rounded-card border border-paper/30 p-4">{error} <button type="button" onClick={load} className="cursor-pointer underline">Coba lagi</button></p>}
            <p role="status" className="rounded-card border border-paper/30 p-4 empty:hidden">{done}</p>
            <label className="grid gap-2 text-[15px]">
              Cari nama acara, email, atau nomor pesanan
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} className="min-h-12 rounded-pill border border-paper/40 bg-transparent px-4 text-base" />
            </label>
            <div role="group" aria-label="Status pesanan" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(Object.keys(TABS) as Tab[]).map((key) => (
                <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)} className="pill border border-paper/30 aria-pressed:bg-paper aria-pressed:text-ink">
                  {TABS[key][0]} ({found.filter(TABS[key][1]).length})
                </button>
              ))}
            </div>
            {!orders ? !error && <div role="status" aria-label="Memuat pesanan"><Skeleton className="h-40 rounded-card!" /></div>
              : shown.length === 0 ? <p className="py-10 text-center text-paper/80">{words ? "Tidak ada pesanan yang cocok di sini." : "Belum ada pesanan di sini."}</p>
              : <ul className="grid gap-4">{shown.map((o) => <Row key={o.id} order={o} changed={(text) => { setDone(text); load(); }} />)}</ul>}
            {orders && orders.length >= 200 && <p className="text-[15px] text-paper/80">Hanya 200 pesanan terbaru yang tampil.</p>}
          </>
        )}
      </main>
    </div>
  );
}
