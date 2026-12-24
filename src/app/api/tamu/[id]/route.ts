import { addScan, saveGreeting } from "@/lib/store";
import { TRIAL } from "@/app/order";
import { fail } from "@/lib/http";
import { eventStats, forgetStats, isRevealed, isTrial, quotaCookie, seated, usedIds, withGuestEvent } from "@/lib/guest";
import { ownedIds } from "@/lib/owner";
import { isOpen, MAX_GREETING, parseGreeting } from "@/lib/validate";

const MAX_SCANS = 1000;

export async function GET(request: Request, ctx: RouteContext<"/api/tamu/[id]">) {
  const { id } = await ctx.params;
  const used = (eventId: string) => usedIds(request, eventId).length;
  return withGuestEvent(id, async (event) => {
    const { scans, photos, latest } = await eventStats(event);
    const revealed = isRevealed(event);
    const owner = ownedIds(request).includes(event.id);
    return Response.json({
      name: event.name,
      date: event.date,
      vendor: event.vendor,
      type: event.type,
      greeting: event.greeting ?? "",
      quota: event.tamu.quota,
      look: event.tamu.look ?? "asli",
      used: used(event.id),
      open: isOpen(event.date),
      full: isTrial(event) && !owner && !seated(request, event.id) && scans >= TRIAL.guests,
      owner,
      cover: revealed && latest ? latest.id : null,
      scans,
      photos,
    });
  });
}

/** The owner changes the words on the photo frames. */
export async function PATCH(request: Request, ctx: RouteContext<"/api/tamu/[id]">) {
  const { id } = await ctx.params;
  return withGuestEvent(id, async (event) => {
    if (!ownedIds(request).includes(event.id)) return fail(403, "Hanya pembuat album yang bisa mengubah ucapan.");
    const greeting = parseGreeting((await request.json().catch(() => null))?.greeting);
    if (greeting === null) return fail(400, `Ucapan paling panjang ${MAX_GREETING} karakter.`);
    await saveGreeting(event, greeting);
    return Response.json({ greeting });
  });
}

/** Counts one guest while the event is open. The page calls this once per device. */
// shortcut: trusts the page to call once; the cap keeps a script from filling the database with rows.
export async function POST(request: Request, ctx: RouteContext<"/api/tamu/[id]">) {
  const { id } = await ctx.params;
  return withGuestEvent(id, async (event) => {
    if (seated(request, event.id)) return Response.json({ ok: true });
    const joined = () => Response.json({ ok: true }, { headers: { "set-cookie": quotaCookie(event.id, []) } });
    // The owner looking at their own album is not a guest and takes no seat.
    if (ownedIds(request).includes(event.id)) return joined();
    // Scanning before the event opens is not attending: the page asks again next time.
    if (!isOpen(event.date)) return Response.json({ ok: false });
    const { scans } = await eventStats(event);
    // shortcut: two phones scanning in the same instant can both take the last trial seat.
    if (isTrial(event) && scans >= TRIAL.guests) return fail(403, "Uji coba ini sudah dipakai lima tamu.");
    if (event.scanFolder && scans < MAX_SCANS) {
      await addScan(event.scanFolder);
      forgetStats(event.id);
    }
    return joined();
  });
}
