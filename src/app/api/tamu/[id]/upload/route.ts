import { countFiles, startUpload } from "@/lib/store";
import { isTrial, quotaCookie, seated, usedIds, withGuestEvent } from "@/lib/guest";
import { fail } from "@/lib/http";
import { isOpen, parseUpload, photoLimit } from "@/lib/validate";

export async function POST(request: Request, ctx: RouteContext<"/api/tamu/[id]/upload">) {
  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  return withGuestEvent(id, async (event) => {
    const input = parseUpload({ ...body, folderId: event.guestFolder });
    if (!input || input.size > 12 * 1024 * 1024) return fail(403, "File tidak bisa dikirim.");
    if (!isOpen(event.date)) return fail(403, "Album ini sudah tidak menerima foto.");
    if (isTrial(event) && !seated(request, event.id)) return fail(403, "Uji coba ini sudah dipakai lima tamu.");
    const used = usedIds(request, event.id);
    const retry = input.fileId && used.includes(input.fileId) ? input.fileId : undefined;
    if (!retry && used.length >= event.tamu.quota) return fail(403, "Jatah fotomu sudah habis.");
    if (!retry && (await countFiles(event.guestFolder)) >= photoLimit(event.tamu)) return fail(403, "Album sudah penuh.");

    const started = await startUpload({ ...input, fileId: retry });
    const ids = retry ? used : [...used, started.fileId];
    // A browser drops a cookie over 4 KB, so without a quota only the latest ids are kept, enough for retries.
    return Response.json(started, { headers: { "set-cookie": quotaCookie(event.id, ids.slice(-60)) } });
  });
}
