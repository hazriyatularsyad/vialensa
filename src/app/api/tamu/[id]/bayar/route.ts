import { today } from "@/app/order";
import { startPayment } from "@/lib/activation";
import { getEvent } from "@/lib/drive";
import { fail } from "@/lib/http";
import { ownedIds } from "@/lib/owner";
import { isEmail } from "@/lib/pay";
import { limiter } from "@/lib/session";

const tooMany = limiter(10, 60 * 60 * 1000);

/** Another try at paying for an album that is still locked. */
export async function POST(request: Request, ctx: RouteContext<"/api/tamu/[id]/bayar">) {
  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  if (!isEmail(body?.email)) return fail(400, "Alamat email belum benar.");
  // The email typed here receives the owner link, so only the browser that placed the order may set it.
  if (!ownedIds(request).includes(id)) return fail(403, "Lanjutkan pembayaran dari browser yang dipakai saat memesan.");
  if (tooMany(id)) return fail(429, "Terlalu sering mencoba. Coba lagi satu jam lagi.");
  try {
    const event = await getEvent(id);
    if (!event) return fail(404, "Album tidak ditemukan.");
    if (event.paid !== false) return fail(409, "Album ini sudah aktif. Cek email kamu.");
    // Paying now would buy an album that no longer takes photos.
    if (event.date < today()) return fail(409, "Tanggal acaranya sudah lewat. Buat album baru dengan tanggal lain.");
    return Response.json({ id, pay: await startPayment(event, body.email) });
  } catch (e) {
    console.error(e);
    return fail(500, "Pembayaran gagal dibuka. Coba lagi sebentar.");
  }
}
