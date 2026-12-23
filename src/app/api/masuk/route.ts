import { sendLoginLinks } from "@/lib/activation";
import { fail } from "@/lib/http";
import { isEmail } from "@/lib/pay";
import { limiter } from "@/lib/session";

const perAddress = limiter(10, 60 * 60 * 1000);
const perEmail = limiter(3, 60 * 60 * 1000);

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!isEmail(body?.email)) return fail(400, "Alamat email belum benar.");
  if (perAddress(request.headers.get("x-forwarded-for")?.split(",")[0] ?? "local") || perEmail(body.email.toLowerCase())) return fail(429, "Terlalu sering mencoba. Coba lagi satu jam lagi.");
  try {
    await sendLoginLinks(body.email);
  } catch (e) {
    console.error(e);
    return fail(500, "Link belum bisa dikirim. Coba lagi sebentar.");
  }
  // The same answer either way, so this cannot be used to find out who has an album.
  return Response.json({ ok: true });
}
