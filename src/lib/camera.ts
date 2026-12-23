"use client";

import { useEffect, useRef, useState } from "react";
import { LOOKS, type Look } from "./validate";
import { applyLook } from "./look";

// ImageCapture (Android Chrome) gives full sensor photos; elsewhere we grab the video frame.
type Capture = new (track: MediaStreamTrack) => { takePhoto(): Promise<Blob> };

export function useCamera(live: boolean, facing: "environment" | "user", onError: (message: string) => void, look: Look = "asli") {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  // Front cameras and webcams act like a mirror; a rear camera must not, or signs come out backwards.
  const [mirrored, setMirrored] = useState(false);

  useEffect(() => {
    if (!live) return;
    let stream: MediaStream | undefined;
    let closed = false;
    const failed = () => onError("Kamera tidak bisa dibuka. Izinkan akses kamera di browser, lalu muat ulang halaman.");
    if (!navigator.mediaDevices) return failed();
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: facing, width: { ideal: 4096 }, height: { ideal: 2160 } } })
      .then((s) => {
        if (closed) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        if (video.current) video.current.srcObject = s;
      })
      .catch(failed);
    return () => { closed = true; setReady(false); stream?.getTracks().forEach((t) => t.stop()); };
  }, [live, facing, onError]);

  async function capture(): Promise<Blob | null> {
    const v = video.current!;
    const track = (v.srcObject as MediaStream).getVideoTracks()[0];
    const Capture = (window as unknown as { ImageCapture?: Capture }).ImageCapture;
    const photo = Capture ? await new Capture(track).takePhoto().catch(() => null) : null;
    if (photo && look === "asli" && !mirrored) return photo;
    const source = photo ? await createImageBitmap(photo) : v;
    const canvas = document.createElement("canvas");
    canvas.width = photo ? source.width : v.videoWidth;
    canvas.height = photo ? source.height : v.videoHeight;
    const c = canvas.getContext("2d")!;
    if (mirrored) c.setTransform(-1, 0, 0, 1, canvas.width, 0);
    c.drawImage(source, 0, 0);
    if (look !== "asli") {
      // Safari ignores canvas filters, so the look is applied to the pixels.
      const image = c.getImageData(0, 0, canvas.width, canvas.height);
      applyLook(image.data, LOOKS[look].mix);
      c.putImageData(image, 0, 0);
    }
    return new Promise((done) => canvas.toBlob(done, "image/jpeg", 0.92));
  }

  function onReady() {
    const track = (video.current!.srcObject as MediaStream).getVideoTracks()[0];
    setMirrored(track.getSettings().facingMode !== "environment");
    setReady(true);
  }

  return { video, ready, mirrored, onReady, capture };
}

const pad = (n: number) => String(n).padStart(2, "0");
export const fileName = (d = new Date()) =>
  `foto-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}-${String(d.getMilliseconds()).padStart(3, "0")}`;
