"use client";

import Link from "next/link";
import { useState } from "react";
import { priceFor } from "@/lib/pay";
import { Hexagon } from "../art";
import { EMPTY, GUESTS, guestsText, INCLUDED, QUOTAS, rupiah, TRIAL, UNLIMITED } from "../order";
import { NumberSlider } from "./slider";

export function Picker({ prices }: { prices: Record<string, number> }) {
  const [guests, setGuests] = useState<number>(50);
  const [chosen, setQuota] = useState<number>(EMPTY.quota);
  const trial = guests === TRIAL.guests;
  const quota = trial ? TRIAL.quota : chosen;
  const unlimited = guests === UNLIMITED;
  const price = priceFor(prices, guests, quota);

  return (
    <>
      <div className="mt-14 flex flex-wrap items-end justify-between gap-x-6 gap-y-2" aria-live="polite">
        <p className="display text-[34px] leading-[1.1] lining-nums">{guests === UNLIMITED ? "Tamu tanpa batas" : `Sampai ${guests} tamu`}</p>
        <p className="display text-[43px] leading-[1.1] lining-nums tabular-nums">{trial ? "Gratis" : price ? rupiah(price) : "Harga belum tersedia"}</p>
      </div>
      <div className="mt-4 grid gap-4 rounded-card bg-ink py-4 text-paper">
        <NumberSlider
          name="tamu"
          legend="Jumlah tamu yang akan memotret"
          value={guests}
          onChange={setGuests}
          options={[TRIAL.guests, ...GUESTS].map((n) => ({ value: n, text: n === UNLIMITED ? "∞" : String(n), spoken: guestsText(n) }))}
        />
        {/* The trial has one fixed number, so the row is rebuilt when it starts or ends. */}
        <NumberSlider
          key={trial ? "trial" : unlimited ? "unlimited" : "paid"}
          name="jepretan"
          legend="Jepretan per tamu"
          value={unlimited ? UNLIMITED : quota}
          onChange={setQuota}
          options={(trial ? [TRIAL.quota] : unlimited ? [UNLIMITED] : QUOTAS).map((n) => ({ value: n, text: n === UNLIMITED ? "∞" : String(n), spoken: n === UNLIMITED ? "jepretan tanpa batas" : `${n} jepretan` }))}
        />
      </div>
      <p className="mt-4 text-center text-[15px]">
        {trial
          ? `Uji coba: ${TRIAL.quota} foto per tamu, satu kali per email.`
          : unlimited ? "Tamu dan jepretan sama-sama tanpa batas." : `Hingga ${(guests * quota).toLocaleString("id-ID")} foto. Harga menyesuaikan jumlah tamu dan jepretan.`}
      </p>
      <Link href={trial ? "/coba" : `/buat?tamu=${guests}&foto=${quota}`} className="pill mt-6 w-full">{trial ? "Coba gratis" : `Buat album ${guestsText(guests)}`}</Link>

      <h2 className="mt-14 text-[15px]">Sudah termasuk</h2>
      <ul className="mt-3 grid gap-x-8 gap-y-3 border-t border-ink pt-4 sm:grid-cols-2">
        {INCLUDED.map((item) => <li key={item} className="flex items-center gap-3"><Hexagon filled />{item}</li>)}
      </ul>
    </>
  );
}
