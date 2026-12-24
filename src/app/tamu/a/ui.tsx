"use client";

import { useEffect, useRef } from "react";
import type { EventType, Look } from "@/lib/validate";

export type Info = {
  name: string; date: string; vendor: string; type: EventType; quota: number; look: Look; used: number; open: boolean; full: boolean; owner: boolean;
  cover: string | null; scans: number; photos: number; greeting: string;
};

export const button = "inline-flex min-h-12 cursor-pointer items-center justify-center rounded-[28.8px] bg-black px-[17px] py-[9px] text-white hover:bg-[#595855] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40";
export const field = "min-h-12 w-full border-b border-black bg-transparent text-lg";

/** Oil paintings from The Met, Open Access (CC0): Rubens, Rembrandt, Hals, Steen. */
export const painting = (type: EventType) => `/lukisan/${type}.jpg`;

/** Counts up to the new value, so a photo arriving is noticed. */
export function Count({ value, label }: { value: number | "∞"; label: string }) {
  const digits = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  useEffect(() => {
    if (value === "∞") return void (digits.current!.textContent = value);
    const from = shown.current;
    const start = performance.now();
    const length = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 900;
    let frame = 0;
    const tick = (now: number) => {
      const t = length ? Math.min(Math.max((now - start) / length, 0), 1) : 1;
      shown.current = Math.round(from + (value - from) * (1 - (1 - t) ** 3));
      if (digits.current) digits.current.textContent = shown.current.toLocaleString("id-ID");
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return (
    <div className="grid justify-items-center gap-1">
      <span ref={digits} aria-hidden className="font-display text-[40px] leading-none font-medium lining-nums tabular-nums">0</span>
      <span className="text-[15px]"><span className="sr-only">{value === "∞" ? "Tanpa batas" : value.toLocaleString("id-ID")} </span>{label}</span>
    </div>
  );
}
