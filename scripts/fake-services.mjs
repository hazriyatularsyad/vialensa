// Local stand-in for Supabase, Midtrans Snap and Resend (npm run fake). Keeps everything in memory; photos too.
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
const tables = { albums: [], scans: [] }, photos = new Map(), orders = {}, emails = []; let n = 0;

createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1:4599");
  const chunks = []; for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks);
  const send = (code, data, headers = {}) => { res.writeHead(code, { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type", "access-control-allow-methods": "PUT,OPTIONS", "content-type": "application/json", ...headers }); res.end(data ? JSON.stringify(data) : ""); };
  if (req.method === "OPTIONS") return send(204);
  if (url.pathname === "/snap/v1/transactions") { const o = JSON.parse(body); orders[o.transaction_details.order_id] = { ...o.transaction_details, finish: o.callbacks.finish, transaction_status: "pending" }; return send(201, { token: "fake", redirect_url: `http://127.0.0.1:4599/bayar/${o.transaction_details.order_id}` }); }
  if (url.pathname.startsWith("/bayar/")) {
    const o = orders[url.pathname.slice(7)];
    if (req.method === "POST") { o.transaction_status = "settlement"; res.writeHead(303, { location: `${o.finish}?order_id=${o.order_id}` }); return res.end(); }
    res.writeHead(200, { "content-type": "text/html" }); return res.end(`<h1>Midtrans tiruan</h1><p>Rp ${o.gross_amount}</p><form method="post"><button>Bayar</button></form>`);
  }
  if (url.pathname.startsWith("/v2/")) { const o = orders[url.pathname.split("/")[2]]; return send(200, o ? { ...o, gross_amount: `${o.gross_amount}.00` } : { status_code: "404" }); }
  if (url.pathname === "/emails") { if (req.method === "POST") emails.push(JSON.parse(body)); return send(200, req.method === "POST" ? { id: "fake" } : emails); }
  // Supabase: two tables and one private bucket.
  const table = url.pathname.match(/^\/rest\/v1\/vialensa_(albums|scans)$/)?.[1];
  if (table) {
    const rows = tables[table].filter((r) => [...url.searchParams].every(([k, v]) => !v.startsWith("eq.") || String(k === "data->>paid" ? r.data.paid : r[k]) === v.slice(3)));
    if (req.method === "POST") { const row = { id: table === "albums" ? randomUUID() : ++n, created_at: new Date().toISOString(), email: null, price: null, mailed: null, ...JSON.parse(body) }; tables[table].push(row); return send(201, [row]); }
    if (req.method === "PATCH") { rows.forEach((r) => Object.assign(r, JSON.parse(body))); return send(204); }
    if (req.method === "HEAD") return send(200, null, { "content-range": `0-0/${rows.length}` });
    return send(200, [...rows].reverse());
  }
  const object = url.pathname.match(/^\/storage\/v1\/object\/(list\/|upload\/sign\/)?vialensa(?:\/(.+))?$/);
  if (object) {
    const [, kind, path] = object;
    if (kind === "list/") {
      const { prefix, limit, offset = 0, search = "" } = JSON.parse(body);
      return send(200, [...photos.keys()].filter((p) => p.startsWith(`${prefix}/`) && p.includes(search)).reverse().slice(offset, offset + limit).map((p) => ({ name: p.slice(prefix.length + 1) })));
    }
    if (kind === "upload/sign/") {
      if (req.method === "PUT") { photos.set(path, { type: req.headers["content-type"], data: body }); return send(200, {}); }
      return photos.has(path) ? send(400, { statusCode: "409", error: "Duplicate" }) : send(200, { url: `/object/upload/sign/vialensa/${path}?token=fake` });
    }
    if (req.method === "POST") {
      if (photos.has(path)) return send(400, { statusCode: "409", error: "Duplicate" });
      photos.set(path, { type: req.headers["content-type"], data: body });
      return send(200, {});
    }
    if (req.method === "DELETE") return send(photos.delete(path) ? 200 : 404, {});
    const photo = photos.get(path);
    if (!photo) return send(404, {});
    res.writeHead(200, { "content-type": photo.type });
    return res.end(photo.data);
  }
  if (url.pathname === "/dump") return send(200, { ...tables, photos: [...photos].map(([path, p]) => ({ path, type: p.type, bytes: p.data.length })) });
  send(404, {});
}).listen(4599, "127.0.0.1", () => console.log("fake services on 4599"));
