"use client";

import Link from "next/link";
import { useState } from "react";
import { ART, Beside } from "../art";
import { Header } from "../header";
import { Spinner } from "@/app/spinner";

export default function MasukPage() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState("");

  async function send() {
    setState("busy");
    setError("");
    try {
      const res = await fetch("/api/masuk", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
      setState("sent");
    } catch (e) {
      // fetch reports a dead connection as a TypeError with an English message.
      setError((!(e instanceof TypeError) && (e as Error).message) || "Link belum bisa dikirim. Periksa internetmu, lalu coba lagi.");
      setState("idle");
    }
  }

  return (
    <div className="flex min-h-svh flex-col">
      <Header />
      <Beside src={ART.couple} at={[45, 18]} zoom={1.2}>
        <h1 className="display text-[43px] leading-[1.1]">Masuk</h1>
        {state === "sent" ? (
          <p role="status">Kalau {email} punya album aktif, link masuknya sudah kami kirim. Buka email itu di HP atau laptop ini.</p>
        ) : (
          <form className="grid gap-6" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <label className="grid gap-2">
              Email yang dipakai waktu membuat album
              <input type="email" required maxLength={100} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="min-h-11 border-b border-ink bg-transparent" />
            </label>
            {error && <p role="alert" className="border-y border-ink py-3 text-[15px]">{error}</p>}
            <button disabled={state === "busy"} className="pill disabled:opacity-50">{state === "busy" ? <><Spinner className="mr-2 size-4" />Mengirim...</> : "Kirim link masuk"}</button>
          </form>
        )}
        <p className="text-[15px]">Belum punya album? <Link href="/buat" className="-my-3 inline-block py-3 underline">Buat album</Link></p>
      </Beside>
    </div>
  );
}
