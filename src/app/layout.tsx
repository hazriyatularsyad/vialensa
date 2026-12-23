import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import { Motion } from "./motion";
import "./globals.css";

const playfair = Playfair_Display({ variable: "--font-playfair", weight: ["400", "500"], style: ["normal", "italic"], subsets: ["latin"] });
const inter = Inter({ variable: "--font-inter", weight: ["400", "500"], subsets: ["latin"] });

const title = "Vialensa | Album foto acara dari HP para tamu";
const description = "Tamu scan satu QR, memotret dari HP sendiri, dan semua foto acara terkumpul di satu album. Dari Ranah Digital.";

export const metadata: Metadata = { title, description, openGraph: { title, description, type: "website" } };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${playfair.variable} ${inter.variable}`}>
      <body>
        <noscript><style>{"[data-reveal]{opacity:1!important;transform:none!important}"}</style></noscript>
        <Motion>{children}</Motion>
      </body>
    </html>
  );
}
