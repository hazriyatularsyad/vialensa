import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { prices } from "@/lib/activation";
import { priceFor } from "@/lib/pay";
import { ART, Crop, Hexagon } from "./art";
import { Demo } from "./demo";
import { Header } from "./header";
import { Hero } from "./hero";
import { Looks } from "./looks";
import { Parallax, Reveal } from "./motion";
import { guestsText, INCLUDED, REVEALS, rupiah, TRIAL, wa, QUOTAS } from "./order";
import { SampleCard } from "./sample-card";

const section = "gutter py-16 md:py-20 lg:py-28";
const title = "display text-[clamp(2.25rem,5vw,64px)] leading-[1.05]";
const outline = "pill border border-ink bg-transparent text-ink hover:text-paper";

const occasions: { type: string; title: string; text: string; src: string; at: [number, number]; zoom: number; filter?: string }[] = [
  { type: "wedding", title: "Pernikahan", text: "Dari akad sampai tamu terakhir pulang.", src: ART.couple, at: [45, 18], zoom: 1.5 },
  { type: "wisuda", title: "Wisuda", text: "Keluarga dan teman memotret dari sisinya masing-masing.", src: ART.scholar, at: [55, 28], zoom: 1.8, filter: "brightness(1.6)" },
  { type: "ulang-tahun", title: "Ulang tahun", text: "Tiup lilin, dilihat dari semua sudut meja.", src: ART.feast, at: [58, 40], zoom: 1.8 },
  { type: "umum", title: "Acara lain", text: "Lamaran, reuni, sampai gathering kantor.", src: ART.party, at: [80, 44], zoom: 2.8 },
];
const faqs = [
  ["Apakah tamu perlu mengunduh aplikasi?", "Tidak. Tamu scan QR dan memotret di browser HP. Kalau QR dibuka dari aplikasi chat dan kamera tidak muncul, buka di Chrome atau Safari."],
  ["Kapan tamu bisa memotret?", "Mulai sehari sebelum tanggal acara sampai akhir hari sesudahnya."],
  ["Bagaimana kalau tamunya lebih banyak dari paket?", "Tamu lain tetap bisa ikut selama jatah foto albumnya masih ada. Paket 50 tamu dengan 10 foto per tamu menampung 500 foto."],
  ["Bagaimana kalau sinyal di lokasi lemah?", "Foto disimpan dulu di HP tamu dan dikirim saat sinyal ada. Tamu sebaiknya tidak menutup halaman sebelum fotonya terkirim."],
  ["Bagaimana cara membayarnya?", "Isi email, lalu bayar online lewat Midtrans. Setelah pembayaran masuk, link albumnya kami kirim ke emailmu."],
  ["Bisakah foto dihapus?", "Bisa. Hubungi kami dan foto yang tidak layak kami hapus dari album."],
];

export default async function Page() {
  await connection(); // prices are read when asked, like on /harga
  const list = prices();
  const cheapest = Object.keys(list).map((guests) => [guests, priceFor(list, Number(guests), QUOTAS[0])!] as const).sort((a, b) => a[1] - b[1])[0];

  return (
    <>
      <Header />
      <main>
        <Hero>
          <Reveal className="grid justify-items-start gap-5 lg:gap-7">
            <h1 className="display text-[clamp(2.5rem,4.1vw,64px)] leading-[1.05]">Kumpulkan foto dari HP semua tamu</h1>
            <p className="max-w-[42ch] lg:text-lg">Tamu scan QR di acaramu, memotret di browser tanpa aplikasi, dan fotonya masuk ke satu album milikmu.</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/buat" className="pill">Buat album</Link>
              <Link href="/coba" className={outline}>Coba gratis</Link>
            </div>
          </Reveal>
        </Hero>

        <section id="cara-kerja" className={`${section} bg-bone`}>
          <Reveal><h2 className={`${title} max-w-[14ch]`}>Dari satu QR ke satu album</h2></Reveal>
          {/* Phones: picture beside text. From md: three columns that step down, following the order of events. */}
          <ol className="mt-10 grid gap-10 md:mt-14 md:grid-cols-[1.25fr_1fr_1fr] md:gap-8 lg:gap-14">
            <Step title="Kamu pajang kartu QR" text="Kartunya jadi otomatis setelah album aktif. Cetak untuk meja tamu, atau kirim lewat chat.">
              <SampleCard className="h-auto w-full rounded-card" />
            </Step>
            <Step title="Tamu scan, lalu memotret" text="Kamera terbuka di browser HP. Tamu memilih sendiri foto mana yang diunggah." className="md:mt-16" delay={0.12}>
              <Image src="/contoh/kamera.jpg" alt="Kamera tamu di layar HP" width={780} height={1560} sizes="(min-width: 768px) 28vw, 40vw" className="h-auto w-full rounded-card" />
            </Step>
            <Step title="Kamu buka albumnya" text="Semua foto tamu terkumpul di satu album yang bisa kamu buka dari dashboard." className="md:mt-32" delay={0.24}>
              <Image src="/contoh/album.jpg" alt="Album pemilik acara: jumlah foto, jumlah tamu, dan semua foto tamu" width={780} height={1560} sizes="(min-width: 768px) 28vw, 40vw" className="h-auto w-full rounded-card" />
            </Step>
          </ol>
        </section>

        <section id="coba-kamera" className="relative grid place-items-center overflow-hidden px-5 py-16 md:min-h-[860px] md:py-20">
          <Parallax from="-8%" to="8%" className="absolute inset-0" inner="absolute inset-x-0 -inset-y-[14%]">
            <Image src={ART.field} alt="" fill sizes="(min-width: 768px) 100vw, 250vw" className="object-cover" />
          </Parallax>
          <div className="relative grid w-full justify-items-center"><Demo /></div>
        </section>

        <section id="acara" className={`${section} grid gap-8 bg-ink text-paper lg:grid-cols-[1fr_1.4fr] lg:gap-16`}>
          <Reveal><h2 className={`${title} lg:sticky lg:top-12`}>Untuk acara apa?</h2></Reveal>
          <ul className="grid gap-2">
            {occasions.map((o) => (
              <li key={o.type}>
                <Link href={`/buat?acara=${o.type}`} className="group grid grid-cols-[5rem_1fr] items-center gap-5 rounded-card py-3 md:grid-cols-[7.5rem_1fr] md:gap-8">
                  <span className="relative size-20 overflow-hidden rounded-full md:size-30"><Crop src={o.src} at={o.at} zoom={o.zoom} filter={o.filter} sizes="400px" /></span>
                  <span className="grid gap-1">
                    <span className="display text-[30px] leading-[1.1] group-hover:italic md:text-[44px]">{o.title}</span>
                    <span className="text-[15px] md:text-base">{o.text}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section id="kamera" className={section}><Looks /></section>

        <section id="album" className={`${section} bg-ink text-center text-paper`}>
          <Reveal className="grid justify-items-center gap-5">
            <h2 className="section-title max-w-[12ch]">Kamu yang membuka albumnya</h2>
            <p className="max-w-[48ch]">Di halaman tamu hanya foto terbaru yang tampil. Semua foto dibuka lewat dashboard atau link di emailmu.</p>
          </Reveal>
          <dl className="mx-auto mt-12 grid max-w-4xl gap-10 sm:grid-cols-2 md:mt-16">
            {Object.values(REVEALS).map(([name, text]) => (
              <div key={name} className="grid content-start justify-items-center gap-3">
                <dt className="display text-[36px] leading-none italic">{name}</dt>
                <dd className="max-w-[36ch]">{text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="harga" className={section}>
          <Reveal><h2 className={`${title} max-w-[14ch]`}>Harga mengikuti tamu dan jepretan</h2></Reveal>
          <div className="mt-10 grid gap-5 md:mt-14 lg:grid-cols-[1fr_1.7fr]">
            <div className="grid content-between justify-items-start gap-8 rounded-card bg-bone p-6 md:p-8">
              <div className="grid gap-3">
                <h3 className="display text-[36px] leading-[1.1]">Gratis dulu</h3>
                <p className="max-w-[36ch]">Album uji coba untuk {TRIAL.guests} tamu, masing-masing {TRIAL.quota} foto. Langsung aktif, satu kali per email.</p>
              </div>
              <Link href="/coba" className={outline}>Coba gratis</Link>
            </div>
            <div className="notched grid justify-items-start gap-8 rounded-card bg-ink p-6 pt-10 text-paper md:p-8 md:pt-10">
              <div className="grid gap-3">
                {cheapest && <h3 className="display text-[clamp(2.25rem,5vw,60px)] leading-[1.05] lining-nums">Mulai {rupiah(cheapest[1])}</h3>}
                <p>{cheapest && `Untuk ${guestsText(Number(cheapest[0]))}, ${QUOTAS[0]} foto per tamu. `}Sekali bayar untuk satu acara, tanpa langganan.</p>
              </div>
              <ul className="grid gap-x-8 gap-y-3 text-[15px] sm:grid-cols-2">
                {INCLUDED.map((item) => <li key={item} className="grid grid-cols-[auto_1fr] items-baseline gap-3"><Hexagon filled />{item}</li>)}
              </ul>
              <Link href="/harga" className="pill pill-reverse">Lihat harga</Link>
            </div>
          </div>
        </section>

        <section id="faq" className={`${section} bg-bone`}>
          <div className="mx-auto max-w-3xl">
            <h2 className={title}>Tanya jawab</h2>
            <div className="mt-8 md:mt-12">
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
          </div>
        </section>
      </main>

      <footer className="gutter overflow-hidden bg-chalk pt-12 text-[15px]">
        <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-2">
          <nav aria-label="Kaki halaman" className="flex flex-wrap gap-x-6">
            {[["/buat", "Buat album"], ["/harga", "Harga"], ["/coba", "Coba gratis"], ["/masuk", "Masuk"]].map(([href, label]) => (
              <Link key={href} href={href} className="min-h-11 min-w-11 content-center hover:underline">{label}</Link>
            ))}
          </nav>
          <a href={wa("Halo Ranah Digital, saya mau tanya soal Vialensa.")} target="_blank" rel="noopener" className="min-h-11 content-center underline">WhatsApp 0851-1060-0610</a>
        </div>
        <p className="mt-6 max-w-[80ch] text-[13px] text-graphite">Vialensa oleh Ranah Digital. Foto di halaman ini contoh, diambil dari lukisan Jan Steen, Pieter Bruegel the Elder, Peter Paul Rubens, Rembrandt, dan Frans Hals. The Metropolitan Museum of Art, Open Access (CC0).</p>
        {/* The name is about 6.2em wide, so 15.8cqw fills the padded width without cropping. */}
        <div className="@container mt-8 pb-4">
          <p aria-hidden className="flex justify-center font-display text-[26cqw] leading-[1.1] font-medium tracking-[-0.009em] whitespace-nowrap select-none">Vialensa</p>
        </div>
      </footer>
    </>
  );
}

function Step({ title, text, className = "", delay, children }: { title: string; text: string; className?: string; delay?: number; children: React.ReactNode }) {
  return (
    <Reveal as="li" delay={delay} className={`grid grid-cols-[2fr_3fr] items-center gap-5 md:grid-cols-1 md:content-start md:gap-6 ${className}`}>
      {children}
      <div className="grid gap-2">
        <h3 className="display text-[26px] leading-[1.15] lg:text-[32px]">{title}</h3>
        <p className="max-w-[36ch] text-[15px] lg:text-base">{text}</p>
      </div>
    </Reveal>
  );
}
