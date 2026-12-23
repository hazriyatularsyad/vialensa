"use client";

import { useState } from "react";
import { ART, Crop, Hexagon } from "./art";
import { LOOKS } from "./order";

type Look = keyof typeof LOOKS;

export function Looks() {
  const [look, setLook] = useState<Look>("asli");
  return (
    <div className="grid items-center gap-8 md:grid-cols-2 md:gap-12 lg:gap-20">
      <div className="relative aspect-square overflow-hidden rounded-card md:aspect-[4/5] lg:max-h-[720px] lg:w-full">
        <Crop src={ART.party} at={[58, 52]} zoom={1.5} filter={LOOKS[look][2]} sizes="(min-width: 768px) 75vw, 150vw" />
      </div>
      <div className="grid gap-6 md:gap-8">
        <div className="grid gap-4">
          <h2 className="display text-[clamp(2.25rem,5vw,64px)] leading-[1.05]">Pilih warna kameranya</h2>
          <p className="max-w-[44ch]">Kamera tamu terbuka dengan pilihanmu. Tamu masih bisa menggantinya saat memotret.</p>
        </div>
        <fieldset>
          <legend className="sr-only">Warna kamera</legend>
          <div className="flex flex-wrap gap-x-6 gap-y-1 md:grid">
            {(Object.keys(LOOKS) as Look[]).map((id) => (
              <label key={id} className="relative flex min-h-12 w-fit cursor-pointer items-center gap-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-4">
                <input type="radio" name="contoh-warna" value={id} checked={look === id} onChange={() => setLook(id)} className="absolute inset-0 cursor-pointer opacity-0" />
                <Hexagon filled={look === id} />
                <span className={`display text-[28px] leading-[1.2] md:text-[36px] ${look === id ? "italic" : ""}`}>{LOOKS[id][0]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <p aria-live="polite" className="min-h-12">{LOOKS[look][1]}</p>
      </div>
    </div>
  );
}
