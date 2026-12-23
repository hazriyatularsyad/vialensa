// Pure payment rules, kept apart from the network so they can be tested.

/** "10:69000,25:99000" from HARGA_PAKET, as guests -> rupiah. Bad entries are dropped. */
export const parsePrices = (text = ""): Record<number, number> =>
  Object.fromEntries(text.split(",").map((pair) => /^\s*([1-9]\d*):([1-9]\d*)\s*$/.exec(pair)).filter((m) => m !== null).map((m) => [Number(m[1]), Number(m[2])]));

/** Money has arrived only for these Midtrans states, and only for the exact amount asked. */
export const isSettled = (s: { transaction_status?: string; fraud_status?: string; gross_amount?: string }, price: number) =>
  (s.transaction_status === "settlement" || (s.transaction_status === "capture" && s.fraud_status === "accept")) && Number(s.gross_amount) === price;

// 100 keeps it inside Drive's 124 byte limit for a private property.
export const isEmail = (v: unknown): v is string => typeof v === "string" && v.length <= 100 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
