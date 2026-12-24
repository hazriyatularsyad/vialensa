import { getPhoto, photoKeys, putPhoto } from "./queue.ts";
import { Refused, sendPhoto } from "./upload.ts";

let running = false;

/** Sends everything waiting on this device. One bad photo never blocks the rest. */
export async function drainQueue(on: { change: () => Promise<unknown>; error: (message: string) => void; refused?: () => unknown }) {
  if (running) return;
  running = true;
  try {
    let progress = true;
    while (progress) {
      progress = false;
      for (const key of await photoKeys()) {
        const photo = await getPhoto(key);
        if (!photo || photo.draft || photo.sent) continue; // drafts wait until the guest picks them
        try {
          await sendPhoto(photo, (fileId) => putPhoto(key, { ...photo, fileId }));
          // Kept on the device, so the guest can still save it to their gallery.
          // shortcut: sent photos are never pruned; add a limit if guests with no quota fill their phones.
          await putPhoto(key, { ...(await getPhoto(key))!, sent: true });
          progress = true;
          on.error("");
        } catch (e) {
          // Back to a draft: not retried on its own, still on the phone to save or send again.
          if (e instanceof Refused) {
            await putPhoto(key, { ...(await getPhoto(key))!, draft: true });
            await on.refused?.();
          }
          on.error((e as Error).message);
        }
        await on.change();
      }
    }
  } finally {
    running = false;
    await on.change();
  }
}
