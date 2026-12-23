import { TRIAL, today } from "@/app/order";
import { hasTrial, startTrial } from "@/lib/activation";
import { createEvent } from "@/lib/store";
import { fail } from "@/lib/http";
import { ownerCookie } from "@/lib/owner";
import { isEmail } from "@/lib/pay";
import { limiter } from "@/lib/session";
import { parseEvent } from "@/lib/validate";

const perAddress = limiter(5, 60 * 60 * 1000);
const perEmail = limiter(1, 60 * 1000); // two taps must not make two trials

/** A free trial album: today's date, five guests, two photos each, once per email. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const input = parseEvent({ name: body?.name, date: today(), type: "umum" });
  if (!input) return fail(400, "Isi nama acaranya, paling panjang 80 huruf.");
  if (!isEmail(body.email)) return fail(400, "Alamat email belum benar.");
  const email = body.email.toLowerCase();
  if (perAddress(request.headers.get("x-forwarded-for")?.split(",")[0] ?? "local")) return fail(429, "Terlalu sering mencoba dari jaringan ini. Coba lagi satu jam lagi.");
  if (perEmail(email)) return fail(429, "Tunggu satu menit, lalu coba lagi.");
  try {
    if (await hasTrial(email)) return fail(409, "Email ini sudah pernah uji coba. Buka lewat menu Masuk.");
    const event = await createEvent({ ...input, tamu: { ...TRIAL, reveal: "langsung", look: "asli" } });
    await startTrial(event, email);
    return Response.json({ id: event.id }, { headers: { "set-cookie": ownerCookie(request, event.id) } });
  } catch (e) {
    console.error(e);
    return fail(500, "Uji coba belum bisa dibuat. Coba lagi sebentar.");
  }
}
