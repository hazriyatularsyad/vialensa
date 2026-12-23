import { confirmPayment } from "@/lib/activation";
import { fail } from "@/lib/http";
import { limiter } from "@/lib/session";

const tooManyResends = limiter(3, 60 * 60 * 1000);

/** Midtrans notification URL, also called by the page the buyer lands on. Only the order id is read. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const order = String(body?.order_id ?? "");
  // Midtrans' "test notification" sends a made up id: answer 200 so it is not retried.
  if (!/^[\w-]{5,200}\.[a-z0-9]+$/.test(order)) return Response.json({ paid: false, sent: false });
  const resend = body.resend === true;
  if (resend && tooManyResends(order.split(".")[0])) return fail(429, "Email sudah dikirim beberapa kali. Coba lagi satu jam lagi.");
  try {
    return Response.json(await confirmPayment(order, resend));
  } catch (e) {
    console.error(e);
    return fail(500, "Status pembayaran belum bisa dicek. Coba lagi sebentar.");
  }
}
