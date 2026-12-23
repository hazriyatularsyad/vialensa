"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { clearDraft } from "@/app/order";
import { api } from "@/lib/upload";
import { button } from "../../ui";
import { Loading, Spinner } from "@/app/spinner";

type Status = { paid: boolean; sent: boolean; email?: string };

export default function PaymentPage() {
  return (
    <main className="mx-auto grid min-h-svh max-w-md content-center justify-items-center gap-5 px-6 py-10 text-center">
      <Suspense fallback={<Loading text="Mengecek pembayaran..." />}>
        <Payment />
      </Suspense>
    </main>
  );
}

const title = "font-display text-[43px] leading-[1.1] font-medium text-balance";

function Payment() {
  const { id } = useParams<{ id: string }>();
  const order = useSearchParams().get("order_id") ?? "";
  const [status, setStatus] = useState<Status>();
  const [error, setError] = useState("");
  const [resending, setResending] = useState(false);

  const check = useCallback((resend = false) => {
    if (!order.startsWith(`${id}.`)) return Promise.resolve();
    return api<Status>("/api/bayar", { order_id: order, resend }).then((s) => { setStatus(s); setError(""); }, (e) => setError((e as Error).message));
  }, [id, order]);

  useEffect(() => { check(); }, [check]);

  // Bank transfers land minutes later; keep looking while the page stays open.
  useEffect(() => {
    if (status?.paid) return;
    const timer = setInterval(() => check(), 5000);
    return () => clearInterval(timer);
  }, [check, status?.paid]);

  // The order is done; the next "Buat album" in this tab starts from a blank one.
  useEffect(() => { if (status?.paid) clearDraft(); }, [status?.paid]);

  if (!order.startsWith(`${id}.`)) return <><p role="alert">Link pembayaran tidak lengkap.</p><Link href="/dashboard" className={button}>Buka dashboard</Link></>;

  return (
    <div role="status" className="grid justify-items-center gap-5">
      {!status ? (error ? <p>{error}</p> : <Loading text="Mengecek pembayaran..." />) : !status.paid ? (
        <>
          <h1 className={title}>Menunggu pembayaran</h1>
          <Spinner className="size-8" />
          <p>Halaman ini berubah sendiri setelah pembayaranmu masuk. Kalau sudah menutupnya, link album tetap dikirim ke emailmu.</p>
          <p>Belum jadi membayar? Pesananmu tersimpan di <Link href="/dashboard" className="underline">dashboard</Link>.</p>
        </>
      ) : (
        <>
          <h1 className={title}>Albummu sudah aktif</h1>
          <p>
            {status.sent
              ? `Link album sudah dikirim ke ${status.email}. Dari link itu kamu bisa membuat QR untuk tamu dan melihat fotonya.`
              : `Albummu aktif, tetapi email ke ${status.email} belum terkirim.`}
          </p>
          <Link href="/dashboard" className={button}>Buka dashboard</Link>
          <button type="button" className="min-h-11 cursor-pointer underline" disabled={resending} onClick={() => { setResending(true); check(true).finally(() => setResending(false)); }}>{resending ? <><Spinner className="mr-2 inline size-4" />Mengirim...</> : "Kirim ulang email"}</button>
        </>
      )}
      {status && error && <p role="alert">{error}</p>}
    </div>
  );
}
