// Run once: GOOGLE_CLIENT_ID=... GOOGLE_CLIENT_SECRET=... node scripts/google-token.mjs
// Needs an OAuth client of type "Desktop app", with the consent screen published "In production".
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";

const { GOOGLE_CLIENT_ID: client_id, GOOGLE_CLIENT_SECRET: client_secret } = process.env;
if (!client_id || !client_secret) throw new Error("Isi GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET.");
const state = randomBytes(16).toString("hex");
let redirect_uri;

const server = createServer(async (req, res) => {
  const url = new URL(req.url, redirect_uri);
  if (url.searchParams.get("state") !== state) return res.writeHead(404).end();
  const code = url.searchParams.get("code");
  if (!code) return res.end("Dibatalkan.");
  const token = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ client_id, client_secret, code, redirect_uri, grant_type: "authorization_code" }),
  }).then((r) => r.json());
  res.end("Selesai. Kembali ke terminal.");
  console.log(token.refresh_token ? `\nGOOGLE_REFRESH_TOKEN=${token.refresh_token}` : token);
  server.close();
});

server.listen(0, "127.0.0.1", () => {
  redirect_uri = `http://127.0.0.1:${server.address().port}`;
  const params = new URLSearchParams({ client_id, redirect_uri, state, response_type: "code", scope: "https://www.googleapis.com/auth/drive.file", access_type: "offline", prompt: "consent" });
  console.log(`Buka di browser:\nhttps://accounts.google.com/o/oauth2/v2/auth?${params}`);
});
