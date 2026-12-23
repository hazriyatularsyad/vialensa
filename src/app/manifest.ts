import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Vialensa",
    short_name: "Vialensa",
    start_url: "/",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [192, 512].map((n) => ({ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: "image/png" })),
  };
}
