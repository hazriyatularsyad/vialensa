import type { Metadata } from "next";

export const metadata: Metadata = { title: "Album foto | Vialensa", robots: { index: false, follow: false } };

export default function AlbumLayout({ children }: LayoutProps<"/tamu/a">) {
  return <div className="min-h-svh">{children}</div>;
}
