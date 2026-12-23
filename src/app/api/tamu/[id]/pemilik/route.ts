import { ownerKey } from "@/lib/activation";
import { openAlbum } from "@/lib/store";
import { isRevealed, withGuestEvent } from "@/lib/guest";
import { fail } from "@/lib/http";
import { ownerCookie } from "@/lib/owner";
import { same } from "@/lib/session";

/** Only the link in the buyer's email carries the key. */
const owner = (request: Request, id: string) => same(new URL(request.url).searchParams.get("k") ?? "", ownerKey(id));
const denied = () => fail(403, "Link ini tidak berlaku. Buka lagi dari email konfirmasi.");

export async function GET(request: Request, ctx: RouteContext<"/api/tamu/[id]/pemilik">) {
  const { id } = await ctx.params;
  if (!owner(request, id)) return denied();
  return withGuestEvent(id, async (event) =>
    Response.json(
      { name: event.name, date: event.date, vendor: event.vendor, type: event.type, album: isRevealed(event) ? event.url : null },
      // Opening the emailed link signs this browser in.
      { headers: { "set-cookie": ownerCookie(request, event.id) } },
    ),
  );
}

/** The buyer of a "nanti" album decides when to open it. */
export async function POST(request: Request, ctx: RouteContext<"/api/tamu/[id]/pemilik">) {
  const { id } = await ctx.params;
  if (!owner(request, id)) return denied();
  return withGuestEvent(id, async (event) => {
    await openAlbum(event);
    return Response.json({ album: event.url });
  });
}
