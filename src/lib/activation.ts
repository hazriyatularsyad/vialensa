import { TRIAL } from "@/app/order";
import { albumsOf, getEvent, markPaid, saveOrder, savePayId } from "./store";
import { isSettled, parsePrices, priceFor } from "./pay";
import { sign } from "./session";
import type { FotoEvent } from "./validate";

// Links sent by email come from configuration, never from a request header someone else controls.
const appUrl = () => (process.env.APP_URL || "http://localhost:3001").replace(/\/$/, "");
const sandbox = () => process.env.MIDTRANS_PRODUCTION !== "true";

export const prices = () => parsePrices(process.env.HARGA_PAKET);
export const payReady = () => Boolean(process.env.MIDTRANS_SERVER_KEY);

// shortcut: tied to APP_SECRET, so changing it voids links already sent; give it its own secret if that bites.
export const ownerKey = (id: string) => sign(`owner:${id}`);
export const ownerLink = (id: string) => `${appUrl()}/tamu/a/${id}/qr?k=${ownerKey(id)}`;

async function midtrans(host: "app" | "api", path: string, body?: object) {
  const base = process.env.MIDTRANS_API_BASE || `https://${host}.${sandbox() ? "sandbox." : ""}midtrans.com`;
  const res = await fetch(base + path, {
    method: body ? "POST" : "GET",
    headers: { accept: "application/json", "content-type": "application/json", authorization: `Basic ${Buffer.from(`${process.env.MIDTRANS_SERVER_KEY}:`).toString("base64")}` },
    body: body && JSON.stringify(body),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Midtrans error ${res.status}`);
  return data;
}

/** A Midtrans payment page for this album. Each attempt needs its own order id. */
export async function startPayment(event: FotoEvent, typed: string) {
  const email = typed.toLowerCase(); // "Rina@..." and "rina@..." must find the same albums at login
  const price = priceFor(prices(), event.tamu?.guests ?? 0, event.tamu?.quota ?? 0);
  if (price === undefined) throw new Error("Harga paket belum diatur.");
  await saveOrder(event.id, { email, price: String(price) });
  // Without Midtrans the order waits on the buyer's dashboard: paid through WhatsApp, activated from /admin.
  if (!payReady()) return "/dashboard";
  const orderId = `${event.id}.${Date.now().toString(36)}`;
  await savePayId(event, orderId);
  const { redirect_url } = await midtrans("app", "/snap/v1/transactions", {
    transaction_details: { order_id: orderId, gross_amount: price },
    customer_details: { email },
    callbacks: { finish: `${appUrl()}/tamu/a/${event.id}/bayar` },
  });
  return redirect_url as string;
}

async function sendMail(to: string, subject: string, text: string) {
  const res = await fetch(`${process.env.RESEND_API_BASE || "https://api.resend.com"}/emails`, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, text }),
  });
  if (!res.ok) throw new Error(`Email gagal terkirim (${res.status})`);
}

async function sendOwnerEmail(event: FotoEvent) {
  await sendMail(
    event.order!.email!,
    `Album "${event.name}" sudah aktif`,
    `${event.order!.price === "0" || event.manual ? "" : "Pembayaran diterima. "}Album "${event.name}" sudah aktif.\n\nBuka link ini untuk melihat foto album dan membuat QR untuk tamu:\n${ownerLink(event.id)}\n\nSimpan email ini. Jangan bagikan link di atas ke tamu, cukup bagikan QR-nya.`,
  );
  await saveOrder(event.id, { mailed: "1" });
}

/** "Masuk": the links go to the address that paid, so having the inbox is the proof. */
export async function sendLoginLinks(typed: string) {
  const email = typed.toLowerCase();
  const found = await Promise.all((await albumsOf(email)).map(getEvent));
  const events = found
    // Checked again here: these links must never reach another address, whatever the search returns.
    .filter((e) => e !== null && e.paid !== false && e.order?.email === email);
  if (!events.length) return;
  await sendMail(email, "Link masuk Vialensa", `Buka link albummu:\n\n${events.map((e) => `${e!.name}\n${ownerLink(e!.id)}`).join("\n\n")}\n\nJangan bagikan link ini ke tamu.`);
}

/** A free trial is active at once. It is remembered by email, one for each address. */
export async function startTrial(event: FotoEvent, email: string) {
  const order = { email, price: "0" };
  await saveOrder(event.id, order);
  // The dashboard already works in this browser, so a failed email does not stop the trial.
  await sendOwnerEmail({ ...event, order }).catch(console.error);
}

export async function hasTrial(email: string) {
  const events = await Promise.all((await albumsOf(email)).map(getEvent));
  return events.some((e) => e?.tamu?.guests === TRIAL.guests);
}

const running = new Map<string, Promise<{ paid: boolean; sent: boolean; email?: string }>>();

/**
 * Asks Midtrans itself whether the order is paid, so neither the webhook body nor the browser is trusted.
 * Safe to call again: a paid album is only emailed once, unless `resend`.
 */
export function confirmPayment(orderId: string, resend = false) {
  const busy = running.get(orderId);
  if (busy) return busy;
  const run = (async () => {
    const event = await getEvent(orderId.split(".")[0]);
    if (!event?.order?.email) return { paid: false, sent: false };
    if (event.paid === false) {
      const status = await midtrans("api", `/v2/${encodeURIComponent(orderId)}/status`);
      if (!isSettled(status, Number(event.order.price))) return { paid: false, sent: false };
      await markPaid(event);
    }
    let sent = Boolean(event.order.mailed);
    if (!sent || resend) {
      sent = await sendOwnerEmail(event).then(() => true, (e) => { console.error(e); return false; });
    }
    return { paid: true, sent, email: event.order.email.replace(/^(.).*(@.*)$/, "$1***$2") };
  })().finally(() => running.delete(orderId));
  running.set(orderId, run);
  return run;
}

/** For the admin: the latest attempts, since a buyer may open several payment pages and pay on an older one. */
export async function checkPayment(event: FotoEvent) {
  let failed: unknown;
  for (const payId of [...(event.payIds ?? [])].reverse()) {
    try {
      const result = await confirmPayment(payId);
      if (result.paid) return result;
    } catch (e) {
      // Midtrans does not know an attempt whose payment page was never used.
      if ((e as Error).message !== "Midtrans error 404") failed = e;
    }
  }
  if (failed) throw failed;
  return { paid: false, sent: false };
}

/** The admin vouches for the payment. The reason stays with the order. */
export async function activateByHand(event: FotoEvent, note: string) {
  const manual = { at: new Date().toISOString(), note };
  await markPaid(event, manual);
  const sent = Boolean(event.order?.email) && (await sendOwnerEmail({ ...event, manual }).then(() => true, (e) => { console.error(e); return false; }));
  return { paid: true, sent };
}
