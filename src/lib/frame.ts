import { frameFonts, paintFrame } from "./frame-art.ts";
import type { EventType } from "./validate";

export const FRAMES = { polos: "Polos", polaroid: "Polaroid", strip: "Photobooth" } as const;
export type Frame = keyof typeof FRAMES;
export const STRIP_SHOTS = 3;

/** One set of numbers for the saved picture and the live preview. A strip crops every shot to 4:3,
 * a polaroid crops anything taller than 3:4, or a phone's 9:16 print would be a thin sliver on screen. */
export function frameLayout(frame: "polaroid" | "strip", count: number, videoW: number, videoH: number) {
  const w = frame === "strip" ? 1080 : Math.min(videoW, 1600);
  const h = frame === "strip" ? 810 : Math.round(Math.min((w * videoH) / videoW, (w * 4) / 3));
  const pad = Math.round(w * 0.072), gap = Math.round(w * 0.045), bottom = Math.round(w * 0.39);
  return { width: w + 2 * pad, height: pad + count * h + (count - 1) * gap + bottom, w, h, pad, gap, bottom };
}

/** The centred part of a source that fills a w×h slot without stretching. */
export function coverCrop(sourceW: number, sourceH: number, w: number, h: number) {
  const scale = Math.max(w / sourceW, h / sourceH);
  return [(sourceW - w / scale) / 2, (sourceH - h / scale) / 2, w / scale, h / scale] as const;
}

export const frameSlots = (at: ReturnType<typeof frameLayout>, count: number) =>
  Array.from({ length: count }, (_, i) => ({ x: at.pad, y: at.pad + i * (at.h + at.gap), w: at.w, h: at.h }));

export async function framePhotos(shots: Blob[], frame: "polaroid" | "strip", type: EventType, date: string, greeting?: string): Promise<Blob> {
  const images = await Promise.all(shots.map((shot) => createImageBitmap(shot)));
  const at = frameLayout(frame, images.length, images[0].width, images[0].height);
  const slots = frameSlots(at, images.length);
  const fonts = await frameFonts();

  const canvas = document.createElement("canvas");
  canvas.width = at.width;
  canvas.height = at.height;
  const c = canvas.getContext("2d")!;
  images.forEach((image, i) => c.drawImage(image, ...coverCrop(image.width, image.height, at.w, at.h), slots[i].x, slots[i].y, at.w, at.h));
  paintFrame(c, at, slots, type, date, fonts, greeting); // on top, so the decorations overlap the photo corners
  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("canvas"))), "image/jpeg", 0.92));
}
