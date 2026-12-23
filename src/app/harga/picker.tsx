"use client";

import Link from "next/link";
import { useState } from "react";
import { Hexagon } from "../art";
import { GUESTS, guestsText, INCLUDED, rupiah, TRIAL, UNLIMITED } from "../order";

export function Picker({ prices }: { prices: Record<string, number> }) {
  const [guests, setGuests] = useState<number>(50);
  const trial = guests === TRIAL.guests;
  const price = prices[guests];

  return (
    <>
      <div className="mt-14 flex flex-wrap items-end justify-between gap-x-6 gap-y-2" aria-live="polite">
        <p className="display text-[34px] leading-[1.1] lining-nums">{guests === UNLIMITED ? "Tamu tanpa batas" : `Sampai ${guests} tamu`}</p>
        <p className="display text-[43px] leading-[1.1] lining-nums tabular-nums">{trial ? "Gratis" : price ? rupiah(price) : "Harga belum tersedia"}</p>
      </div>
      <fieldset className="mt-4 rounded-card bg-ink p-2 text-paper">
        <legend className="sr-only">Jumlah tamu yang akan memotret</legend>
        <div className="grid grid-cols-3 sm:grid-cols-9">
          {[TRIAL.guests, ...GUESTS].map((n) => (
            <label key={n} className="relative grid min-h-20 cursor-pointer place-content-center justify-items-center gap-1 rounded-card has-checked:bg-paper has-checked:text-ink has-focus-visible:outline-2">
              <input type="radio" name="tamu" value={n} checked={guests === n} onChange={() => setGuests(n)} className="absolute inset-0 cursor-pointer opacity-0" />
              <span className="display text-[clamp(1.75rem,3vw,32px)] leading-none lining-nums" aria-hidden>{n === UNLIMITED ? "∞" : n}</span>
              <span className="sr-only">{guestsText(n)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {trial && <p className="mt-4 text-center text-[15px]">Uji coba: {TRIAL.quota} foto per tamu, satu kali per email.</p>}
      <Link href={trial ? "/coba" : `/buat?tamu=${guests}`} className="pill mt-6 w-full">{trial ? "Coba gratis" : `Buat album ${guestsText(guests)}`}</Link>

      <h2 className="mt-14 text-[15px]">Sudah termasuk</h2>
      <ul className="mt-3 grid gap-x-8 gap-y-3 border-t border-ink pt-4 sm:grid-cols-2">
        {INCLUDED.map((item) => <li key={item} className="flex items-center gap-3"><Hexagon filled />{item}</li>)}
      </ul>
    </>
  );
}
