import type { Metadata } from "next";
import { Header } from "../header";
import { Loader } from "./loader";

export const metadata: Metadata = { title: "Buat album | Vialensa", description: "Pilih tanggal, jumlah tamu, dan kamera untuk album acaramu, lalu aktifkan albumnya." };

export default function Page() {
  return (
    <div className="flex min-h-svh flex-col">
      <Header />
      <main className="flex flex-1 flex-col gutter pb-6"><Loader /></main>
    </div>
  );
}
