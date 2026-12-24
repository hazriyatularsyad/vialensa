import type { Metadata } from "next";
import { Cormorant_Garamond, Great_Vibes, Inter, Playfair_Display } from "next/font/google";
import { Motion } from "./motion";
import { SITE } from "./site";
import "./globals.css";

const playfair = Playfair_Display({ variable: "--font-playfair", weight: ["400", "500"], style: ["normal", "italic"], subsets: ["latin"] });
const inter = Inter({ variable: "--font-inter", weight: ["400", "500"], subsets: ["latin"] });
// Only the photo frames use these two, so pages do not preload them.
const script = Great_Vibes({ variable: "--font-frame-script", weight: "400", subsets: ["latin"], preload: false });
const serif = Cormorant_Garamond({ variable: "--font-frame-text", weight: "600", subsets: ["latin"], preload: false });

const title = "Vialensa | Album foto acara dari HP para tamu";
const description = "Tamu scan satu QR, memotret dari HP sendiri, dan semua foto acara terkumpul di satu album. Dari Ranah Digital.";

export const metadata: Metadata = { metadataBase: new URL(SITE), title, description, openGraph: { title, description, type: "website" } };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${playfair.variable} ${inter.variable} ${script.variable} ${serif.variable}`}>
      <body>
        <noscript><style>{"[data-reveal]{opacity:1!important;transform:none!important}"}</style></noscript>
        <Motion>{children}</Motion>
      </body>
    </html>
  );
}
