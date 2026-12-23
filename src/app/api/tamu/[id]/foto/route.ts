import { fetchThumbnail, listPhotos } from "@/lib/drive";
import { isRevealed, withGuestEvent } from "@/lib/guest";
import { fail } from "@/lib/http";
import { ownedIds } from "@/lib/owner";

// shortcut: the newest 100 only; the rest are in the Drive folder. Page through when albums outgrow it.
const LIMIT = 100;

/** The owner's view of the guest photos: the list, or one of them with ?f=. */
export async function GET(request: Request, ctx: RouteContext<"/api/tamu/[id]/foto">) {
  const { id } = await ctx.params;
  if (!ownedIds(request).includes(id)) return fail(403, "Hanya pemilik acara yang bisa melihat foto.");
  return withGuestEvent(id, async (event) => {
    const wanted = new URL(request.url).searchParams.get("f");
    if (!isRevealed(event)) return wanted ? fail(403, "Album belum dibuka.") : Response.json({ photos: null });
    const ready = (await listPhotos(event.guestFolder, LIMIT)).filter((f) => f.thumbnailLink);
    if (!wanted) return Response.json({ photos: ready.map((f) => f.id) });
    // Only a file from this album's own folder, so the id cannot be used to read anything else on the Drive.
    const photo = ready.find((f) => f.id === wanted);
    if (!photo) return fail(404, "Foto tidak ditemukan.");
    const image = await fetchThumbnail(photo.thumbnailLink!);
    const type = image.headers.get("content-type") ?? "";
    if (!image.ok || !/^image\/(jpeg|png|webp)$/.test(type)) return fail(502, "Foto belum bisa ditampilkan.");
    return new Response(image.body, { headers: { "content-type": type, "x-content-type-options": "nosniff", "cache-control": "private, max-age=3600" } });
  });
}
