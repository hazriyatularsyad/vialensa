import type { Metadata } from "next";
import { connection } from "next/server";
import { prices } from "@/lib/activation";
import { Hexagon } from "../art";
import { Header } from "../header";
import { wa } from "../order";
import { Picker } from "./picker";

export const metadata: Metadata = { title: "Harga | Vialensa", description: "Sekali bayar untuk satu acara. Harganya mengikuti jumlah tamu dan jepretan per tamu." };

const faqs = [
  ["Apakah ini langganan?", "Tidak. Kamu bayar sekali untuk satu acara, tanpa biaya bulanan."],
  ["Bagaimana memilih jumlah tamu?", "Hitung tamu yang akan memotret, bukan semua undangan."],
  ["Ada yang gratis?", "Ada uji coba: 5 tamu, masing-masing 2 foto, satu kali per email."],
  ["Kalau tamu lebih dari 300?", "Pilih paket tanpa batas."],
  ["Bayarnya lewat apa?", "Lewat Midtrans. Metode yang tersedia tampil di halaman pembayaran."],
  ["Kapan albumnya aktif?", "Setelah pembayaran masuk, atau langsung untuk uji coba. Link album kami kirim ke emailmu."],
];

export default async function HargaPage() {
  await connection(); // read the setting when asked, not once at build time
  return (
    <div className="flex min-h-svh flex-col">
      <Header />
      <main className="mx-auto w-full max-w-3xl px-6 pb-20">
        <h1 className="display pt-14 text-center text-[clamp(2.5rem,6vw,64px)] leading-none md:pt-20">Sekali bayar untuk acaramu</h1>
        <Picker prices={prices()} />

        <section aria-labelledby="tanya" className="mt-24">
          <h2 id="tanya" className="display text-center text-[43px] leading-[1.1]">Soal harga</h2>
          <div className="mt-10 border-b border-ink">
            {faqs.map(([q, a]) => (
              <details key={q} className="group border-t border-ink">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg leading-[1.33] md:text-[22px] [&::-webkit-details-marker]:hidden">
                  {q}
                  <span className="shrink-0 group-open:rotate-90"><Hexagon /></span>
                </summary>
                <p className="max-w-[65ch] pb-6">{a}</p>
              </details>
            ))}
          </div>
          <p className="mt-6 text-center text-[15px]">Masih ada pertanyaan? <a href={wa("Halo Ranah Digital, saya mau tanya soal harga Vialensa.")} target="_blank" rel="noopener" className="-my-3 inline-block py-3 underline">Tulis ke kami</a></p>
        </section>
      </main>
    </div>
  );
}
