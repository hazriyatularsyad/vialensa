"use client";

import { useScroll } from "motion/react";
import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ART } from "./art";

const PATIENCE = 4000; // ms before a slow connection gets the still picture instead
const FOCUS = { x: 0.62, y: 0.42, zoom: 1.5 }; // the laughing faces of the painting
const point = `${FOCUS.x * 100}% ${FOCUS.y * 100}%`;

/** The banner. The pictures are plain HTML; the 3D scene takes their place when the device can draw it. */
export function Hero({ children }: { children: ReactNode }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const wall = useRef<HTMLDivElement>(null);
  const phone = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"waiting" | "live" | "still">("waiting");
  const { scrollYProgress } = useScroll({ target: wall, offset: ["start start", "end start"] });

  useEffect(() => {
    let scene: { wake(): void; stop(): void } | undefined;
    let over = false;
    const still = () => { over = true; setMode("still"); };
    const patience = setTimeout(still, PATIENCE);
    (async () => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return still();
      const painting = wall.current!.querySelector("img")!, screen = phone.current!.querySelector("img")!;
      const [{ startHero }] = await Promise.all([import("./hero-scene"), painting.decode(), screen.decode()]);
      if (over) return;
      scene = startHero({ root: root.current!, canvas: canvas.current!, wall: wall.current!, phone: phone.current!, painting, screen, focus: FOCUS }, () => scrollYProgress.get());
      setMode("live");
    })().catch(() => { if (!over) still(); }).finally(() => clearTimeout(patience)); // no WebGL: the picture stays
    const off = scrollYProgress.on("change", () => scene?.wake());
    return () => { over = true; clearTimeout(patience); off(); scene?.stop(); };
  }, [scrollYProgress]);

  return (
    <section ref={root} className="gutter relative grid items-center gap-10 overflow-hidden pt-10 pb-16 md:grid-cols-[1fr_1.1fr] md:gap-8 md:py-12 lg:min-h-[calc(100svh-5rem)] lg:gap-14 lg:py-8">
      <div className="relative z-10">{children}</div>
      <div className="relative h-[440px] md:h-[min(78svh,760px,58vw)]">
        <div ref={wall} data-reveal className="absolute inset-y-0 right-0 left-[14%] overflow-hidden rounded-card transition-opacity duration-500 motion-reduce:opacity-100!" style={{ opacity: mode === "still" ? 1 : 0 }}>
          <Image src={ART.party} alt="Lukisan Jan Steen: pesta yang ramai di teras" fill loading="eager" fetchPriority="high" sizes="(min-width: 768px) 60vw, 130vw" className="object-cover" style={{ objectPosition: point, transformOrigin: point, scale: FOCUS.zoom }} />
        </div>
        <div ref={phone} className={`absolute bottom-[4%] left-0 h-[56%] ${mode === "live" ? "opacity-0" : ""}`}>
          <Image src="/contoh/kamera.jpg" alt="Halaman kamera di HP tamu: nama acara di atas, pilihan warna dan tombol jepret di bawah" width={780} height={1560} loading="eager" fetchPriority="high" sizes="320px" className="h-full w-auto rounded-[18px] border-4 border-ink" />
        </div>
      </div>
      <canvas ref={canvas} aria-hidden className={`pointer-events-none absolute inset-0 size-full ${mode === "live" ? "" : "invisible"}`} />
    </section>
  );
}
