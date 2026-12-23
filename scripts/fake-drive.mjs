// Local stand-in for Google Drive, Midtrans Snap and Resend (npm run fake-drive). Keeps everything in memory; photos too.
import { createServer } from "node:http";
const files = [], sessions = {}, orders = {}, emails = []; let n = 0;

createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1:4599");
  const chunks = []; for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks);
  const send = (code, data, headers = {}) => { res.writeHead(code, { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type", "access-control-allow-methods": "PUT,OPTIONS", "content-type": "application/json", ...headers }); res.end(data ? JSON.stringify(data) : ""); };
  if (req.method === "OPTIONS") return send(204);
  if (url.pathname === "/dump") return send(200, files.map(({ image, ...f }) => ({ ...f, image: image?.type })));
  if (url.pathname.startsWith("/thumb/")) { const { image } = files.find((f) => f.id === url.pathname.slice(7)); res.writeHead(200, { "content-type": image.type }); return res.end(image.data); }
  if (url.pathname === "/snap/v1/transactions") { const o = JSON.parse(body); orders[o.transaction_details.order_id] = { ...o.transaction_details, finish: o.callbacks.finish, transaction_status: "pending" }; return send(201, { token: "fake", redirect_url: `http://127.0.0.1:4599/bayar/${o.transaction_details.order_id}` }); }
  if (url.pathname.startsWith("/bayar/")) {
    const o = orders[url.pathname.slice(7)];
    if (req.method === "POST") { o.transaction_status = "settlement"; res.writeHead(303, { location: `${o.finish}?order_id=${o.order_id}` }); return res.end(); }
    res.writeHead(200, { "content-type": "text/html" }); return res.end(`<h1>Midtrans tiruan</h1><p>Rp ${o.gross_amount}</p><form method="post"><button>Bayar</button></form>`);
  }
  if (url.pathname.startsWith("/v2/")) { const o = orders[url.pathname.split("/")[2]]; return send(200, o ? { ...o, gross_amount: `${o.gross_amount}.00` } : { status_code: "404" }); }
  if (url.pathname === "/emails") { if (req.method === "POST") emails.push(JSON.parse(body)); return send(200, req.method === "POST" ? { id: "fake" } : emails); }
  if (url.pathname === "/token") return send(200, { access_token: "fake", expires_in: 3600 });
  if (url.pathname === "/drive/v3/files/generateIds") return send(200, { ids: [`fileid-${++n}`] });
  if (url.pathname.endsWith("/permissions")) { files.find((f) => url.pathname.includes(f.id)).shared = true; return send(200, {}); }
  const one = url.pathname.match(/^\/drive\/v3\/files\/([\w-]+)$/);
  if (one && one[1] !== "generateIds") {
    const f = files.find((f) => f.id === one[1]);
    if (!f) return send(404, {});
    if (req.method === "PATCH") { const patch = JSON.parse(body); Object.assign(f, patch, patch.appProperties && { appProperties: { ...f.appProperties, ...patch.appProperties } }); }
    return send(200, f);
  }
  if (url.pathname === "/drive/v3/files" && req.method === "GET" && url.searchParams.get("q").includes("in parents")) {
    const parent = url.searchParams.get("q").match(/'([\w-]+)'/)[1];
    const found = files.filter((f) => f.parents?.[0] === parent);
    return send(200, { files: (url.searchParams.get("orderBy") ? found.reverse() : found).map(({ image, ...f }) => ({ ...f, thumbnailLink: image && `http://127.0.0.1:4599/thumb/${f.id}` })) });
  }
  if (url.pathname === "/drive/v3/files" && req.method === "GET") {
    const wanted = [...url.searchParams.get("q").matchAll(/key='(\w+)' and value='((?:\\.|[^'])*)'/g)];
    return send(200, { files: files.filter((f) => wanted.every(([, key, value]) => f.appProperties?.[key] === value.replace(/\\(.)/g, "$1"))).reverse() });
  }
  if (url.pathname === "/drive/v3/files") { const f = { id: `folder-${++n}`, ...JSON.parse(body) }; files.push(f); return send(200, { id: f.id }); }
  if (url.pathname === "/upload/drive/v3/files") {
    const meta = JSON.parse(body);
    if (files.some((f) => f.id === meta.id)) return send(409, {});
    sessions[meta.id] = meta;
    return send(200, null, { location: `http://127.0.0.1:4599/put/${meta.id}` });
  }
  if (url.pathname.startsWith("/put/")) { files.push({ ...sessions[url.pathname.slice(5)], bytes: body.length, image: { type: req.headers["content-type"], data: body } }); return send(200, {}); }
  send(404, {});
}).listen(4599, "127.0.0.1", () => console.log("fake drive on 4599"));
