"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { ART, Crop } from "./art";

const QUOTA = 10;
// One party, seen by six guests: every shot is a different corner of the same painting.
const shots: { by: string; at: [number, number]; zoom: number }[] = [
  { by: "Dewi", at: [80, 44], zoom: 3 },
  { by: "Om Rudi", at: [23, 78], zoom: 2.8 },
  { by: "Meja 4", at: [36, 42], zoom: 3.2 },
  { by: "Sari", at: [52, 58], zoom: 2.8 },
  { by: "Tim kantor", at: [90, 8], zoom: 3 },
  { by: "Tante Ida", at: [14, 44], zoom: 3.2 },
];

export function Demo() {
  const [taken, setTaken] = useState(0);
  const next = shots[taken % shots.length];
  const last = Array.from({ length: Math.min(taken, 4) }, (_, i) => taken - 1 - i);

  return (
    <figure className="notched relative w-full max-w-[400px] rounded-card bg-ink p-6 pt-10 text-paper">
      <h2 className="display mb-4 text-[clamp(1.75rem,8vw,34px)] leading-[1.1]">Coba jadi tamunya</h2>
      <div className="relative aspect-[4/3] overflow-hidden">
        <motion.div key={taken} initial={{ opacity: 0, scale: 1.08 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6 }} className="absolute inset-0">
          <Crop src={ART.party} at={next.at} zoom={next.zoom} sizes="1200px" />
        </motion.div>
      </div>
      <div className="mt-4 grid grid-cols-3 items-center">
        <span className="text-[15px]">Sisa {QUOTA - taken}</span>
        <button
          type="button"
          aria-label={taken < QUOTA ? "Coba jepret" : "Ulangi contoh"}
          onClick={() => setTaken((n) => (n < QUOTA ? n + 1 : 0))}
          className="size-14 cursor-pointer justify-self-center rounded-full border-2 border-paper bg-paper bg-clip-content p-1 active:p-2"
        />
        <span className="text-right text-[15px]">{next.by}</span>
      </div>
      <ul aria-label="Contoh album" className="mt-4 grid max-w-[292px] grid-cols-4 gap-3">
        {last.map((n) => {
          const shot = shots[n % shots.length];
          return (
            <motion.li key={n} layout initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} aria-label={`Foto dari ${shot.by}`} className="relative aspect-square overflow-hidden rounded-full">
              <Crop src={ART.party} at={shot.at} zoom={shot.zoom} />
            </motion.li>
          );
        })}
        {Array.from({ length: 4 - last.length }, (_, i) => <li key={`kosong-${i}`} aria-hidden className="aspect-square rounded-full border border-dashed border-paper/40" />)}
      </ul>
      <figcaption aria-live="polite" className="mt-4 pr-6 text-[15px]">
        {taken < QUOTA ? "Tekan tombol bulat. Satu pesta, tiap tamu melihat sudut yang lain." : "Jatah habis. Tekan sekali lagi untuk mengulang."}
      </figcaption>
    </figure>
  );
}
