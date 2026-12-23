import { fetchPhoto, photoPath } from "@/lib/store";
import { eventStats, isRevealed, withGuestEvent } from "@/lib/guest";
import { fail } from "@/lib/http";

/** The newest guest photo, passed through because the bucket is private. */
export async function GET(_request: Request, ctx: RouteContext<"/api/tamu/[id]/cover">) {
  const { id } = await ctx.params;
  return withGuestEvent(id, async (event) => {
    const latest = isRevealed(event) ? (await eventStats(event)).latest : null;
    if (!latest) return fail(404, "Belum ada foto.");
    const image = await fetchPhoto(photoPath(event.guestFolder, latest.id)!);
    const type = image.headers.get("content-type") ?? "";
    if (!image.ok || !/^image\/(jpeg|png|webp)$/.test(type)) return fail(502, "Foto belum bisa ditampilkan.");
    return new Response(image.body, { headers: { "content-type": type, "x-content-type-options": "nosniff", "cache-control": "private, max-age=3600" } });
  });
}
