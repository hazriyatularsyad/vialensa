"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Spinner } from "@/app/spinner";

const field = "min-h-11 border-b border-ink bg-transparent";

export function Form() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/coba", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, email }) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
      router.push("/dashboard");
    } catch (e) {
      // fetch reports a dead connection as a TypeError with an English message.
      setError((!(e instanceof TypeError) && (e as Error).message) || "Uji coba belum bisa dibuat. Periksa internetmu, lalu coba lagi.");
      setBusy(false);
    }
  }

  return (
    <form className="grid gap-6" onSubmit={(e) => { e.preventDefault(); start(); }}>
      <label className="grid gap-2">
        Nama acara
        <input required pattern=".*\S.*" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" className={field} />
      </label>
      <label className="grid gap-2">
        Email untuk link album
        <input type="email" required maxLength={100} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
      </label>
      {error && <p role="alert" className="border-y border-ink py-3 text-[15px]">{error}</p>}
      <button disabled={busy} className="pill disabled:opacity-50">{busy ? <><Spinner className="mr-2 size-4" />Membuat album...</> : "Mulai uji coba"}</button>
    </form>
  );
}
