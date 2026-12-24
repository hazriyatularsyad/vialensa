import { randomUUID } from "node:crypto";
import { claimSlot, countFiles, startUpload } from "@/lib/store";
import { guestId, isTrial, quotaCookie, seated, usedIds, withGuestEvent } from "@/lib/guest";
import { fail } from "@/lib/http";
import { isOpen, MAX_GUESTS, parseUpload, photoLimit } from "@/lib/validate";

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

    // shortcut: a browser that drops its cookies is a new guest; the album limit bounds the damage.
    const guest = guestId(request, event.id) ?? randomUUID();
    let fileId = retry;
    if (!fileId && event.tamu.quota < MAX_GUESTS) {
      // The cookie alone can be read by many requests at once, so the slot is taken in storage.
      const slot = await claimSlot(event.id, guest, event.tamu.quota, used.length, input.name);
      if (slot === null) return fail(403, "Jatah fotomu sudah habis.");
      fileId = `${guest}-${slot}`;
    }

    const started = await startUpload({ ...input, fileId });
    // The small copy is a nicety: the photo goes up with or without it.
    const small = started.url ? await startUpload({ ...input, folderId: `kecil/${event.guestFolder}`, fileId: started.fileId }).catch(() => null) : null;
    const ids = used.includes(started.fileId) ? used : [...used, started.fileId];
    // A browser drops a cookie over 4 KB, so without a quota only the latest ids are kept, enough for retries.
    return Response.json({ ...started, thumb: small?.url ?? null }, { headers: { "set-cookie": quotaCookie(event.id, ids.slice(-60), guest) } });
  });
}
