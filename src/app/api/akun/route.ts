import { today } from "@/app/order";
import { ownerKey, payReady, prices } from "@/lib/activation";
import { priceFor } from "@/lib/pay";
import { getEvent } from "@/lib/store";
import { eventStats, isRevealed, type GuestEvent } from "@/lib/guest";
import { fail } from "@/lib/http";
import { clearOwnerCookie, ownedIds } from "@/lib/owner";

/** The albums this browser owns, paid and not. */
export async function GET(request: Request) {
  try {
    // shortcut: asks the database once per album on every call; store a summary if owners get many albums.
    const events = await Promise.all(ownedIds(request).map(getEvent));
    const albums = await Promise.all(
      // An unpaid order whose date has passed can no longer be bought, so it is not listed.
      events.filter((e): e is GuestEvent => Boolean(e?.tamu && e.guestFolder && (e.paid !== false || e.date >= today()))).map(async (event) => {
        const paid = event.paid !== false;
        const stats = paid ? await eventStats(event) : null;
        return {
          id: event.id,
          name: event.name,
          date: event.date,
          type: event.type,
          greeting: event.greeting ?? "",
          guests: event.tamu.guests!,
          quota: event.tamu.quota,
          paid,
          price: priceFor(prices(), event.tamu.guests!, event.tamu.quota) ?? null,
          email: event.order?.email ?? "",
          key: ownerKey(event.id),
          photos: stats?.photos ?? 0,
          scans: stats?.scans ?? 0,
          revealed: isRevealed(event),
          cover: isRevealed(event) && stats?.latest ? stats.latest.id : null,
        };
      }),
    );
    return Response.json({ albums, online: payReady() });
  } catch (e) {
    console.error(e);
    return fail(500, "Albummu belum bisa dimuat. Coba lagi sebentar.");
  }
}

/** Keluar. */
export async function DELETE() {
  return new Response(null, { status: 204, headers: { "set-cookie": clearOwnerCookie() } });
}
