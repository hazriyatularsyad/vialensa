import type { Metadata } from "next";

export const metadata: Metadata = { title: "Masuk | Vialensa", description: "Minta link lewat email untuk membuka album acaramu lagi." };

export default function MasukLayout({ children }: LayoutProps<"/masuk">) {
  return children;
}
