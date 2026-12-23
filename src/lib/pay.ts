// Pure payment rules, kept apart from the network so they can be tested.

/** "10:69000,25:99000" from HARGA_PAKET, as guests -> rupiah. Bad entries are dropped. */
export const parsePrices = (text = ""): Record<number, number> =>
  Object.fromEntries(text.split(",").map((pair) => /^\s*([1-9]\d*):([1-9]\d*)\s*$/.exec(pair)).filter((m) => m !== null).map((m) => [Number(m[1]), Number(m[2])]));

// Percent of the HARGA_PAKET price for each number of shots per guest; HARGA_PAKET is the 10-shot price.
export const SHOT_RATES: Record<number, number> = { 5: 80, 10: 100, 15: 120, 20: 135, 25: 150 };

/** The one place a package is priced: the pages show it and checkout charges it. Ends in 9.000 like the base prices. */
export function priceFor(prices: Record<string, number>, guests: number, quota: number): number | undefined {
  const base = prices[guests];
  const rate = SHOT_RATES[quota] ?? 100;
  // The unlimited package (10.000 guests) has unlimited shots, at its one price.
  if (base === undefined || rate === 100 || guests === 10_000) return base;
  return Math.max(1000, Math.round((base * rate) / 1_000_000) * 10_000 - 1000);
}

/** Money has arrived only for these Midtrans states, and only for the exact amount asked. */
export const isSettled = (s: { transaction_status?: string; fraud_status?: string; gross_amount?: string }, price: number) =>
  (s.transaction_status === "settlement" || (s.transaction_status === "capture" && s.fraud_status === "accept")) && Number(s.gross_amount) === price;

// 100 keeps it inside a sensible address length.
export const isEmail = (v: unknown): v is string => typeof v === "string" && v.length <= 100 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
