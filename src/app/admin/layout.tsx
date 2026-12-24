import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "./admin.css";

const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"] });

export const metadata: Metadata = { title: "Admin | Vialensa", robots: { index: false, follow: false } };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <div className={manrope.variable}>{children}</div>;
}
