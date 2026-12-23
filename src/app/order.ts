// Options must match what the server accepts (src/lib/validate.ts).
export const TYPES = { wedding: "Pernikahan", wisuda: "Wisuda", "ulang-tahun": "Ulang tahun", umum: "Acara lainnya" } as const;
export const UNLIMITED = 10_000;
/** The free trial. Its guest count is not sold, so it also marks a trial album. */
export const TRIAL = { guests: 5, quota: 2 } as const;
export const GUESTS = [10, 25, 50, 100, 150, 200, 300, UNLIMITED] as const;
export const guestsText = (n: number) => (n === UNLIMITED ? "tamu tanpa batas" : `${n} tamu`);
export const QUOTAS = [5, 10, 15, 20, 25] as const;
export const REVEALS = {
  langsung: ["Langsung", "Foto terbaru dari tamu langsung tampil sebagai cover."],
  nanti: ["Nanti", "Foto baru terlihat saat kamu membuka album dari link di email, jadi ada kejutan sesudah acara."],
} as const;
export const LOOKS = {
  asli: ["Asli", "Warna apa adanya dari kamera HP.", "none"],
  digicam: ["Digicam", "Terang dan tajam, seperti kamera digital lama.", "brightness(1.1) contrast(1.15) saturate(0.85)"],
  pop: ["Pop", "Warna cerah dan ramai.", "brightness(1.05) contrast(1.1) saturate(1.5)"],
  malam: ["Malam", "Bayangan lebih terang untuk ruangan redup.", "brightness(1.35) contrast(1.05) saturate(0.9)"],
  mono: ["Mono", "Hitam putih.", "brightness(1.05) contrast(1.15) saturate(0)"],
} as const;

/** What every package has: the landing page and /harga list the same. */
export const INCLUDED = [
  "Satu QR untuk semua tamu",
  "Tanpa aplikasi dan tanpa akun",
  "Jatah 5 sampai 25 foto per tamu, atau tanpa batas di paket tanpa batas",
  "Lima pilihan kamera",
  "Kartu QR dengan nama acara, tanggal, dan latar pilihan",
  "Semua foto terkumpul di satu album online",
];

export type Order = {
  type: keyof typeof TYPES | "";
  date: string;
  guests: (typeof GUESTS)[number];
  quota: (typeof QUOTAS)[number];
  look: keyof typeof LOOKS;
  reveal: keyof typeof REVEALS;
  name: string;
};
export const EMPTY: Order = { type: "", date: "", guests: 50, quota: 10, look: "asli", reveal: "langsung", name: "" };

/** Session storage: the order being filled in, and the unpaid album made from it. */
export const KEY = "kamera-tamu-order";
export const MADE = "kamera-tamu-album";
export function clearDraft() {
  try { sessionStorage.removeItem(KEY); sessionStorage.removeItem(MADE); } catch { /* storage blocked: nothing was saved */ }
}

export const STEPS = ["type", "date", "guests", "quota", "look", "reveal", "name"] as const;
export const CHECKOUT = STEPS.length;

export const today = (now = new Date()) => now.toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
export const longDate = (date: string) => new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "UTC" }).format(new Date(date));
export const rupiah = (n: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

/** The furthest step this order may open: the first unanswered question, or checkout. */
export function reachable(order: Order, now = today()) {
  if (!order.type) return 0;
  if (!order.date || order.date < now) return 1;
  return order.name.trim() ? CHECKOUT : CHECKOUT - 1;
}

export const WA_NUMBER = process.env.NEXT_PUBLIC_WA_NUMBER || "6285110600610";
export const wa = (text: string) => `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`;
