"use client";

import { Download, Link as LinkIcon, MessageCircle } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState, type RefObject } from "react";
import { guestUrl } from "@/lib/card";
import { Skeleton } from "@/app/spinner";

const pill = "inline-flex min-h-13 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[28.8px] px-2 text-[15px] font-medium max-[359px]:text-[13px] active:scale-[0.98]";
const quiet = `${pill} border border-white/20 bg-white/8 hover:bg-white/15`;

export function InviteSheet({ sheet, id, name }: { sheet: RefObject<HTMLDialogElement | null>; id: string; name: string }) {
  const [url, setUrl] = useState("");
  const [qr, setQr] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    const link = guestUrl(id);
    QRCode.toDataURL(link, { width: 660, margin: 2 }).then((image) => { setUrl(link); setQr(image); }, () => { setUrl(link); setNote("QR gagal dibuat. Kirim tautannya saja."); });
  }, [id]);

  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: name, url });
      else {
        await navigator.clipboard.writeText(url);
        setNote("Tautan tamu disalin.");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setNote(url); // closing the share sheet is not an error
    }
  }

  return (
    // Keep this outside other dialogs: React bubbles "close", which would close the album too.
    <dialog
      ref={sheet}
      tabIndex={-1}
      aria-labelledby="invite-title"
      onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto outline-none bg-[#1b1916] text-white backdrop:bg-black/70 backdrop:backdrop-blur-sm open:animate-[sheet_.25s_ease-out]"
    >
      <div>
        <button type="button" aria-label="Tutup" onClick={() => sheet.current?.close()} className="mx-auto grid h-11 w-24 cursor-pointer place-items-center">
          <span className="h-1.5 w-16 rounded-full bg-white/30" />
        </button>

        <div className="mx-auto grid max-w-md gap-2 px-6 pb-4 text-center">
          <h2 id="invite-title" className="font-display text-[26px] leading-[1.15] text-balance">Undang tamu ke acaramu.</h2>
          <p className="text-[15px] text-balance text-white/70">Tamu yang scan QR ini langsung masuk ke kamera. Jepretan mereka masuk ke album {name}.</p>
        </div>

        <div className="border-y border-white/10 py-5">
          <div className="mx-auto w-[min(64vw,260px,32dvh)] rounded-[24px] bg-[#ebe8e2] p-4">
            {qr ? (
              // eslint-disable-next-line @next/next/no-img-element -- a data URL made in the browser
              <img src={qr} alt={`Kode QR untuk ikut memotret di ${name}`} width={660} height={660} className="w-full rounded-[14px]" />
            ) : <Skeleton className="aspect-square text-black" />}
          </div>
        </div>

        <div className="mx-auto grid max-w-md grid-cols-2 gap-3 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <a href={`https://wa.me/?text=${encodeURIComponent(`Ikut memotret di ${name}: ${url}`)}`} target="_blank" rel="noopener" className={`${pill} col-span-2 bg-[#25d366] text-[#062e16] hover:bg-[#3ddf77]`}>
            <MessageCircle className="size-5" aria-hidden />
            Kirim ke WhatsApp
          </a>
          <button type="button" onClick={share} className={qr ? quiet : `${quiet} col-span-2`}>
            <LinkIcon className="size-5" aria-hidden />
            Bagikan tautan
          </button>
          {qr && (
            <a href={qr} download={`QR ${name}.png`} className={quiet}>
              <Download className="size-5" aria-hidden />
              Simpan QR
            </a>
          )}
          <p aria-live="polite" className="col-span-2 text-center text-sm break-all">{note}</p>
        </div>
      </div>
    </dialog>
  );
}
