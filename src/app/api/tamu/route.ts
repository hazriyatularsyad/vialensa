import { today } from "@/app/order";
import { payReady, prices, startPayment } from "@/lib/activation";
import { createEvent } from "@/lib/store";
import { fail } from "@/lib/http";
import { ownerCookie } from "@/lib/owner";
import { isEmail } from "@/lib/pay";
import { limiter } from "@/lib/session";
import { parseEvent } from "@/lib/validate";

const tooMany = limiter(5, 60 * 60 * 1000);

/** An order from the Vialensa site. The album stays locked until Midtrans reports it paid. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const input = parseEvent(body);
  // The guest count sets the price and the photo limit, so a public order must carry one.
  if (!input?.tamu?.guests) return fail(400, "Data pesanan belum lengkap. Periksa lagi jawabanmu.");
  if (input.date < today()) return fail(400, "Tanggal acaranya sudah lewat. Pilih tanggal lain.");
  if (!isEmail(body.email)) return fail(400, "Alamat email belum benar.");
  if (!payReady() || prices()[input.tamu.guests] === undefined) return fail(503, "Pembayaran belum bisa dipakai. Tulis ke WhatsApp kami.");
  if (tooMany(request.headers.get("x-forwarded-for")?.split(",")[0] ?? "local")) return fail(429, "Terlalu banyak pesanan dari jaringan ini. Coba lagi satu jam lagi, atau tulis ke WhatsApp kami.");
  let id: string | undefined;
  try {
    const event = await createEvent({ ...input, paid: false });
    id = event.id;
    return Response.json({ id, pay: await startPayment(event, body.email) }, { headers: { "set-cookie": ownerCookie(request, id) } });
  } catch (e) {
    console.error(e);
    // The id lets a retry pay for this album instead of creating another one.
    return Response.json({ id, error: "Pembayaran gagal dibuka. Coba lagi sebentar." }, { status: 500, headers: id ? { "set-cookie": ownerCookie(request, id) } : {} });
  }
}
