import { connection } from "next/server";
import { payReady, prices } from "@/lib/activation";

export async function GET() {
  await connection(); // read the setting when asked, not once at build time
  return Response.json({ prices: prices(), online: payReady() });
}
