"use client";

import { useEffect, useRef } from "react";
import { bitmap, drawCard } from "@/lib/card";

/** The same card an owner prints. Scanning this one opens the sample camera on this page. */
export function SampleCard({ className }: { className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    bitmap("/lukisan/wedding.jpg")
      .then((background) => canvas.current && drawCard(canvas.current, { type: "wedding", name: "Rina & Budi", date: "2027-06-12", vendor: "", link: `${location.origin}/#coba-kamera` }, background))
      .catch(console.error); // the caption beside it still says what the card is
  }, []);
  return <canvas ref={canvas} role="img" aria-label="Contoh kartu QR: nama acara, tanggal, kode QR, dan tulisan Scan untuk ikut memotret" width={1240} height={1748} className={className} />;
}
