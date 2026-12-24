"use client";

import { Archive, Clock3, Gift, LogOut, Moon, PackageCheck, RefreshCw, Search, Sun, TriangleAlert, Wallet } from "lucide-react";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { longDate } from "@/lib/card";
import { Mark } from "../art";
import { guestsText, rupiah, UNLIMITED } from "../order";
import { Skeleton, Spinner } from "../spinner";

type Order = {
  id: string; created: string; name: string; date: string; guests: number | null; quota: number | null; email: string; price: number | null;
  paid: boolean; ended: boolean; trial: boolean; manual: { at: string; note: string } | null; tries: number; link: string | null;
};

const TABS = {
  belum: ["Belum dibayar", "Belum", TriangleAlert, (o: Order) => !o.paid],
  aktif: ["Aktif", "Aktif", PackageCheck, (o: Order) => o.paid && !o.trial && !o.ended],
  selesai: ["Selesai", "Selesai", Archive, (o: Order) => o.paid && !o.trial && o.ended],
  coba: ["Uji coba", "Coba", Gift, (o: Order) => o.trial],
} as const;
type Tab = keyof typeof TABS;

const systemDark = "(prefers-color-scheme: dark)";
const watchSystem = (changed: () => void) => {
  const media = matchMedia(systemDark);
  media.addEventListener("change", changed);
  return () => media.removeEventListener("change", changed);
};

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

  const tone = !o.paid ? "var(--coral)" : o.trial ? "var(--ink)" : o.manual ? "var(--ochre)" : "var(--teal)";
  return (
    <li className="adm-card adm-order">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <h2>{o.name}</h2>
          <p className="adm-muted break-all">{o.email || "Tanpa email"}</p>
        </div>
        <div className="grid justify-items-start gap-1 sm:justify-items-end">
          <p className="adm-status" style={{ "--tone": tone } as React.CSSProperties}><i aria-hidden />{payment(o)}</p>
          <p className="text-lg font-extrabold">{o.price ? rupiah(o.price) : o.trial ? "Rp 0" : "Harga belum tercatat"}</p>
        </div>
      </div>
      <p className="adm-muted">
        Acara {longDate(o.date)}. {o.guests && (o.guests === UNLIMITED ? "Tamu tanpa batas" : guestsText(o.guests))}{o.quota && `, ${o.quota >= UNLIMITED ? "foto tanpa batas" : `${o.quota} foto per tamu`}`}.
        {" "}Dipesan {new Date(o.created).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}.
      </p>
      {o.manual && <p className="wrap-break-word">Alasan ({new Date(o.manual.at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}): {o.manual.note}</p>}

      {!o.paid && (
        <div className="adm-actionsbox">
          {o.tries > 0 ? (
            <button type="button" disabled={Boolean(busy)} onClick={() => act("cek")} className="adm-primary w-full sm:w-fit">
              {busy === "cek" ? <Spinner className="size-4" /> : <RefreshCw className="size-4" aria-hidden />}Cek ke Midtrans
            </button>
          ) : <p className="adm-muted">Belum ada percobaan bayar yang tercatat.</p>}
          <form onSubmit={(e) => { e.preventDefault(); act("aktifkan"); }} className="grid gap-2">
            <label htmlFor={`note-${o.id}`}>Alasan mengaktifkan tanpa Midtrans</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input id={`note-${o.id}`} required minLength={3} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: transfer BCA sudah masuk" className="adm-field sm:flex-1" />
              <button disabled={Boolean(busy)} className="adm-secondary">{busy === "aktifkan" && <Spinner className="size-4" />}Aktifkan manual</button>
            </div>
          </form>
        </div>
      )}
      {o.link && (
        <button type="button" onClick={() => navigator.clipboard.writeText(o.link!).then(() => setMessage("Link pemilik tersalin. Kirim hanya ke pemesan."), () => setMessage("Link tidak bisa disalin di browser ini."))} className="adm-secondary w-full sm:w-fit">
          Salin link pemilik
        </button>
      )}
      <p role="status" className="empty:hidden">{message}</p>
    </li>
  );
}

function Metric({ title, icon, value, detail, tone }: { title: string; icon: React.ReactNode; value: string; detail: string; tone?: "teal" }) {
  return (
    <article className="adm-card adm-metric" data-tone={tone}>
      <header><span>{title}</span><span aria-hidden>{icon}</span></header>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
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
  const [chosen, setTheme] = useState<"light" | "dark">();
  const prefersDark = useSyncExternalStore(watchSystem, () => matchMedia(systemDark).matches, () => false);
  const theme = chosen ?? (prefersDark ? "dark" : "light");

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
  const shown = found.filter(TABS[tab][3]);
  const paid = orders?.filter((o) => o.paid && !o.trial) ?? [];
  const waiting = orders?.filter((o) => !o.paid) ?? [];
  const total = (list: Order[]) => rupiah(list.reduce((sum, o) => sum + (o.price ?? 0), 0));
  const themeButton = (
    <button type="button" onClick={() => setTheme(theme === "light" ? "dark" : "light")} className="adm-icon" aria-label={theme === "light" ? "Ganti ke tema gelap" : "Ganti ke tema terang"}>
      {theme === "light" ? <Moon className="size-4" aria-hidden /> : <Sun className="size-4" aria-hidden />}
    </button>
  );

  return (
    <div className="adm" data-theme={theme}>
      {/* eslint-disable-next-line @next/next/no-img-element -- decoration, already sized */}
      <img className="adm-bg" src="/lukisan/wedding.jpg" alt="" />
      {orders === null ? (
        <main className="adm-center">
          <form onSubmit={signIn} className="adm-login adm-glass">
            <div className="flex items-center justify-between gap-3">
              <h1 className="flex items-center gap-2 text-xl font-extrabold"><Mark />Vialensa admin</h1>
              {themeButton}
            </div>
            <label className="grid gap-2">
              Kata sandi admin
              <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="adm-field" />
            </label>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy} className="adm-primary">{busy ? <Spinner className="size-4" /> : "Masuk"}</button>
          </form>
        </main>
      ) : (
        <div className="adm-shell">
          <header className="adm-top adm-glass">
            <div className="adm-brand"><Mark /><div><strong>VIALENSA</strong><small>Admin</small></div></div>
            <div className="adm-ask">
              <span className="adm-orb" aria-hidden />
              <input type="search" aria-label="Cari nama acara, email, atau nomor pesanan" placeholder="Cari acara, email, atau nomor" value={search} onChange={(e) => setSearch(e.target.value)} />
              <Search className="size-4" aria-hidden />
            </div>
            <div className="adm-actions">
              {themeButton}
              <button type="button" onClick={load} className="adm-icon" aria-label="Muat ulang pesanan"><RefreshCw className="size-4" aria-hidden /></button>
              <button type="button" onClick={async () => { const { error } = await call("DELETE"); if (error) setError(error); else setOrders(null); }} className="adm-icon" aria-label="Keluar"><LogOut className="size-4" aria-hidden /></button>
            </div>
          </header>

          <div className="adm-wrap">
            <nav aria-label="Status pesanan" className="adm-dock adm-glass">
              {(Object.keys(TABS) as Tab[]).map((key) => {
                const [label, short, Icon, match] = TABS[key];
                const n = found.filter(match).length;
                return (
                  <button key={key} type="button" aria-pressed={tab === key} aria-label={`${label} (${n})`} onClick={() => setTab(key)}>
                    <Icon className="size-4" aria-hidden />
                    <span aria-hidden>{short} ({n})</span>
                  </button>
                );
              })}
            </nav>
            <main className="adm-stage adm-glass">
              <div className="adm-head">
                <div>
                  <h1>{TABS[tab][0]}</h1>
                  <p>{shown.length} pesanan{words ? " cocok dengan pencarian" : ""}{orders && orders.length >= 200 ? ". Hanya 200 pesanan terbaru yang dihitung." : ""}</p>
                </div>
              </div>
              {error && <p role="alert" className="adm-note">{error} <button type="button" onClick={load} className="underline">Coba lagi</button></p>}
              <p role="status" className="adm-note">{done}</p>
              {!orders ? !error && <div role="status" aria-label="Memuat pesanan"><Skeleton className="h-40 rounded-card!" /></div> : (
                <>
                  <div className="adm-metrics">
                    <Metric title="Pendapatan" tone="teal" icon={<Wallet className="size-4" />} value={total(paid)} detail={`${paid.length} pesanan, ${paid.filter((o) => o.manual).length} diaktifkan manual`} />
                    <Metric title="Acara berjalan" icon={<PackageCheck className="size-4" />} value={String(paid.filter((o) => !o.ended).length)} detail="lunas, belum lewat" />
                    <Metric title="Belum dibayar" icon={<Clock3 className="size-4" />} value={String(waiting.length)} detail={`senilai ${total(waiting)}`} />
                    <Metric title="Uji coba" icon={<Gift className="size-4" />} value={String(orders.filter((o) => o.trial).length)} detail="album gratis" />
                  </div>
                  {shown.length === 0 ? <p className="adm-empty">{words ? "Tidak ada pesanan yang cocok di sini." : "Belum ada pesanan di sini."}</p>
                    : <ul className="adm-list">{shown.map((o) => <Row key={o.id} order={o} changed={(text) => { setDone(text); load(); }} />)}</ul>}
                </>
              )}
            </main>
          </div>
        </div>
      )}
    </div>
  );
}
