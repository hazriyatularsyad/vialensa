import { adminReady, endAdmin, isAdmin, isPassword, startAdmin } from "@/lib/admin";
import { activateByHand, checkPayment, ownerLink } from "@/lib/activation";
import { TRIAL } from "@/app/order";
import { fail } from "@/lib/http";
import { limiter } from "@/lib/session";
import { getEvent, recentAlbums } from "@/lib/store";
import { phase } from "@/lib/validate";

const tooMany = limiter(10, 15 * 60 * 1000);
const signedOut = () => fail(401, "Masuk dulu sebagai admin.");

/** The newest orders, paid and not. */
export async function GET(request: Request) {
  try {
    if (!(await isAdmin(request))) return signedOut();
    const orders = (await recentAlbums()).map(({ event, created }) => {
      const paid = event.paid !== false;
      return {
        id: event.id, created, name: event.name, date: event.date,
        guests: event.tamu?.guests ?? null, quota: event.tamu?.quota ?? null,
        email: event.order?.email ?? "", price: event.order?.price ? Number(event.order.price) : null,
        paid, ended: phase(event.date) === "after", trial: event.tamu?.guests === TRIAL.guests,
        manual: event.manual ?? null, tries: event.payIds?.length ?? 0,
        link: paid ? ownerLink(event.id) : null,
      };
    });
    return Response.json({ orders });
  } catch (e) {
    console.error(e);
    return fail(500, "Pesanan belum bisa dimuat. Coba lagi sebentar.");
  }
}

/** Masuk. */
export async function POST(request: Request) {
  if (!adminReady()) return fail(503, "Halaman admin belum diaktifkan. Isi ADMIN_PASSWORD (minimal 16 karakter) di server.");
  if (tooMany(request.headers.get("x-forwarded-for")?.split(",")[0] ?? "local")) return fail(429, "Terlalu sering mencoba. Coba lagi 15 menit lagi.");
  const body = await request.json().catch(() => null);
  if (!isPassword(body?.password)) return fail(401, "Kata sandi salah.");
  try {
    return new Response(null, { status: 204, headers: { "set-cookie": await startAdmin() } });
  } catch (e) {
    console.error(e);
    return fail(500, "Belum bisa masuk. Coba lagi sebentar.");
  }
}

/** Asks Midtrans again, or activates an order by hand. */
export async function PATCH(request: Request) {
  const body = await request.json().catch(() => null);
  try {
    if (!(await isAdmin(request))) return signedOut();
    const event = await getEvent(String(body?.id ?? ""));
    if (!event) return fail(404, "Pesanan tidak ditemukan.");
    if (event.paid !== false) return fail(409, "Album ini sudah aktif. Muat ulang daftarnya.");
    if (body.action === "cek") return Response.json(await checkPayment(event));
    const note = typeof body.note === "string" ? body.note.trim() : "";
    if (body.action !== "aktifkan" || note.length < 3 || note.length > 200) return fail(400, "Tulis alasannya, 3 sampai 200 karakter.");
    return Response.json(await activateByHand(event, note));
  } catch (e) {
    console.error(e);
    return fail(500, body?.action === "cek" ? "Midtrans belum bisa dihubungi. Cek juga MIDTRANS_SERVER_KEY di server." : "Album belum bisa diaktifkan. Coba lagi sebentar.");
  }
}

/** Keluar. */
export async function DELETE(request: Request) {
  try {
    return new Response(null, { status: 204, headers: { "set-cookie": await endAdmin(request) } });
  } catch (e) {
    console.error(e);
    return fail(500, "Belum keluar. Coba lagi.");
  }
}
