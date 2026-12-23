"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Mark } from "./art";
import { Menu } from "./menu";

const groups = [
  {
    label: "Cara kerja",
    links: [["/#cara-kerja", "Dari QR sampai album"], ["/#coba-kamera", "Contoh kamera tamu"], ["/#kamera", "Warna kamera"], ["/#album", "Kapan album terbuka"], ["/#faq", "Tanya jawab"]],
  },
  {
    label: "Untuk acara",
    links: [["/buat?acara=wedding", "Pernikahan"], ["/buat?acara=wisuda", "Wisuda"], ["/buat?acara=ulang-tahun", "Ulang tahun"], ["/buat?acara=umum", "Acara lain"]],
  },
];

/** "Masuk" turns into "Dashboard" once this browser owns a paid album. */
function useAccount() {
  const [active, setActive] = useState(false);
  useEffect(() => {
    fetch("/api/akun")
      .then((res) => res.json())
      .then((data) => setActive(Boolean(data.albums?.some((a: { paid: boolean }) => a.paid))))
      .catch(() => {}); // the menu stays usable as "Masuk"
  }, []);
  return active ? ({ href: "/dashboard", label: "Dashboard" } as const) : ({ href: "/masuk", label: "Masuk" } as const);
}

const item = "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-pill px-3 text-[15px] whitespace-nowrap text-paper/80 hover:text-paper";

export function Header() {
  const account = useAccount();
  return (
    <header className="gutter pt-3 md:pt-4">
      <div className="flex min-h-16 items-center justify-between gap-3 rounded-card border border-paper/10 bg-ink px-3 text-paper md:px-5">
        <Link href="/" className="flex min-h-11 items-center gap-2">
          <Mark />
          <span className="display text-xl whitespace-nowrap">Vialensa</span>
        </Link>

        <nav aria-label="Menu utama" className="hidden items-center gap-2 lg:flex">
          {groups.map(({ label, links }, i) => (
            <div key={label}>
              <button type="button" popoverTarget={`nav-${i}`} className={item}>{label}<ChevronDown className="size-4" aria-hidden /></button>
              <div id={`nav-${i}`} popover="auto" className="inset-auto m-0 mt-2 min-w-56 rounded-card border border-paper/10 bg-ink p-2 text-paper [position-area:bottom_span-right] [&:popover-open]:grid">
                {links.map(([href, text]) => (
                  <Link key={href} href={href} onClick={() => document.getElementById(`nav-${i}`)?.hidePopover()} className={`${item} hover:bg-paper/10`}>{text}</Link>
                ))}
              </div>
            </div>
          ))}
          <Link href="/harga" className={item}>Harga</Link>
          <Link href="/coba" className={item}>Coba gratis</Link>
        </nav>

        <div className="flex items-center gap-1 md:gap-3">
          <Link href={account.href} className={`${item} max-sm:hidden`}>{account.label}</Link>
          <Link href="/buat" className="pill pill-reverse whitespace-nowrap max-[380px]:hidden">Buat album</Link>
          <div className="lg:hidden"><Menu account={account} /></div>
        </div>
      </div>
    </header>
  );
}
