import { deletePhoto, fetchPhoto, fetchThumb, listAllPhotos, photoPath } from "@/lib/store";
import { forgetStats, isRevealed, withGuestEvent } from "@/lib/guest";
import { fail } from "@/lib/http";
import { SHOWN } from "@/lib/validate";
import { ownedIds } from "@/lib/owner";

/** The owner's view of the guest photos: the list, or one of them with ?f=. */
export async function GET(request: Request, ctx: RouteContext<"/api/tamu/[id]/foto">) {
  const { id } = await ctx.params;
  if (!ownedIds(request).includes(id)) return fail(403, "Hanya pemilik acara yang bisa melihat foto.");
  return withGuestEvent(id, async (event) => {
    const query = new URL(request.url).searchParams;
    const wanted = query.get("f");
    if (!isRevealed(event)) return wanted ? fail(403, "Album belum dibuka.") : Response.json({ photos: null });
    if (!wanted) return Response.json({ photos: (await listAllPhotos(event.guestFolder)).map((f) => f.id) });
    const path = photoPath(event.guestFolder, wanted);
    if (!path) return fail(404, "Foto tidak ditemukan.");
    const image = await (query.has("kecil") ? fetchThumb(event.guestFolder, wanted) : fetchPhoto(path));
    const type = image.headers.get("content-type") ?? "";
    if (!image.ok || !SHOWN.test(type)) return fail(502, "Foto belum bisa ditampilkan.");
    return new Response(image.body, { headers: { "content-type": type, "x-content-type-options": "nosniff", "cache-control": "private, max-age=3600" } });
  });
}

/** The owner takes a photo out of the album for good. The guest's quota stays spent. */
export async function DELETE(request: Request, ctx: RouteContext<"/api/tamu/[id]/foto">) {
  const { id } = await ctx.params;
  if (!ownedIds(request).includes(id)) return fail(403, "Hanya pemilik acara yang bisa menghapus foto.");
  return withGuestEvent(id, async (event) => {
    const wanted = new URL(request.url).searchParams.get("f") ?? "";
    if (!isRevealed(event) || !photoPath(event.guestFolder, wanted)) return fail(404, "Foto tidak ditemukan.");
    await deletePhoto(event.guestFolder, wanted);
    forgetStats(event.id);
    return new Response(null, { status: 204 });
  });
}
