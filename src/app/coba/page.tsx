import type { Metadata } from "next";
import { ART, Beside } from "../art";
import { Header } from "../header";
import { TRIAL } from "../order";
import { Form } from "./form";

export const metadata: Metadata = { title: "Coba gratis | Vialensa", description: "Uji coba gratis untuk 5 tamu, masing-masing 2 foto." };

export default function CobaPage() {
  return (
    <div className="flex min-h-svh flex-col">
      <Header />
      <Beside src={ART.party} at={[80, 44]} zoom={1.6}>
        <h1 className="display text-[43px] leading-[1.1]">Coba gratis</h1>
        <p>Kartu QR-mu langsung jadi. Scan dari HP lain, memotret, lalu lihat fotonya masuk ke albummu.</p>
        <p>Untuk {TRIAL.guests} tamu, masing-masing {TRIAL.quota} foto. Tanpa pembayaran, satu kali per email. Foto bisa diunggah sampai besok.</p>
        <Form />
      </Beside>
    </div>
  );
}
