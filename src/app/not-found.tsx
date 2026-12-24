import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Halaman tidak ditemukan | Vialensa" };

export default function NotFound() {
  return (
    <main className="grid min-h-svh place-content-center justify-items-center gap-4 px-6 text-center">
      <h1 className="display text-[43px] leading-[1.1]">Halaman tidak ditemukan</h1>
      <p className="max-w-[40ch]">Alamatnya mungkin salah ketik, atau halamannya sudah tidak ada.</p>
      <Link href="/" className="pill">Ke beranda</Link>
    </main>
  );
}
