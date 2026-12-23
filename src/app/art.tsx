import Image from "next/image";

// Oil paintings from The Met, Open Access (CC0), resized to 2400px.
export const ART = {
  party: "/lukisan/steen.jpg", // Jan Steen, Merry Company on a Terrace
  field: "/lukisan/bruegel.jpg", // Pieter Bruegel the Elder, The Harvesters
  couple: "/lukisan/rubens.jpg", // Peter Paul Rubens, Rubens, Helena Fourment, and Their Son Frans
  scholar: "/lukisan/rembrandt.jpg", // Rembrandt, Aristotle with a Bust of Homer
  feast: "/lukisan/hals.jpg", // Frans Hals, Merrymakers at Shrovetide
};

/** Crops into a painting around a point (percent). The parent sets the size and clips. */
export function Crop({ src, at, zoom = 1, filter, sizes = "400px" }: { src: string; at: [number, number]; zoom?: number; filter?: string; sizes?: string }) {
  const point = `${at[0]}% ${at[1]}%`;
  return <Image src={src} alt="" fill sizes={sizes} className="object-cover" style={{ objectPosition: point, transformOrigin: point, scale: zoom, filter }} />;
}

/** A short form with a painting beside it. Phones get the form alone, so the keyboard has room. */
export const Beside = ({ src, at, zoom, children }: { src: string; at: [number, number]; zoom: number; children: React.ReactNode }) => (
  <main className="gutter grid flex-1 py-5 md:grid-cols-2 md:gap-10 lg:gap-16">
    <div className="mx-auto grid w-full max-w-md content-center gap-6 py-8">{children}</div>
    <div className="relative hidden overflow-hidden rounded-card md:block"><Crop src={src} at={at} zoom={zoom} sizes="90vw" /></div>
  </main>
);

export const Hexagon = ({ filled = false }: { filled?: boolean }) => (
  <svg viewBox="0 0 12 12" className="size-3 shrink-0" aria-hidden>
    <path d="M6 .7 10.6 3.4v5.2L6 11.3 1.4 8.6V3.4Z" fill={filled ? "currentColor" : "none"} stroke="currentColor" />
  </svg>
);

export const Mark = () => (
  <svg viewBox="0 0 32 32" className="size-8" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
    <circle cx="16" cy="16" r="15" />
    <path d="m9 10 7 13 7-13" />
  </svg>
);
