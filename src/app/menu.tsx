"use client";

import Link from "next/link";
import { useRef } from "react";

const links = [
  ["/buat", "Buat album"],
  ["/coba", "Coba gratis"],
  ["/#cara-kerja", "Cara kerja"],
  ["/#acara", "Untuk acara"],
  ["/#kamera", "Warna kamera"],
  ["/harga", "Harga"],
  ["/#faq", "Tanya jawab"],
];

export function Menu({ account }: { account: { href: string; label: string } }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} className="min-h-11 cursor-pointer px-2 text-[15px] hover:underline">Menu</button>
      <dialog ref={dialog} aria-label="Menu" className="m-0 h-dvh max-h-none w-screen max-w-none bg-ink py-5 gutter text-paper md:py-7">
        <div className="flex justify-end">
          <button type="button" onClick={close} className="-mr-2 min-h-11 cursor-pointer px-2 text-[15px] hover:underline">Tutup</button>
        </div>
        <nav aria-label="Menu utama" className="grid min-h-[calc(100dvh-7rem)] place-content-center justify-items-center gap-3">
          {links.map(([href, label]) => (
            <Link key={href} href={href} onClick={close} className="display text-[min(52px,7dvh,11vw)] leading-tight whitespace-nowrap hover:italic">{label}</Link>
          ))}
          <Link href={account.href} onClick={close} className="mt-6 min-h-11 content-center text-[15px] hover:underline">{account.label}</Link>
        </nav>
      </dialog>
    </>
  );
}
