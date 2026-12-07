// Vermittlungsdienst "kasse-drive" (Supabase Edge Function)
// Hält die dauerhafte Google-Anmeldung und schreibt die Sicherungen der Kasse in Google Drive.
// Geheimnisse (als Function Secrets hinterlegen, nie im Code):
//   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, APP_ORIGIN (z. B. https://delile-kurdistan.github.io)
// SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY stellt Supabase automatisch bereit.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const env = (k: string) => Deno.env.get(k) ?? "";
const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
const ORIGIN = env("APP_ORIGIN");
const FOLDER = "Friseurmobil Kasse";
const SCOPE = "openid email https://www.googleapis.com/auth/drive.file";

const cors = { "Access-Control-Allow-Origin": ORIGIN || "null", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const page = (title: string, text: string) => new Response(`<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><body style="font:18px -apple-system,sans-serif;text-align:center;padding:60px 24px;color:#1c1c1e"><h2>${title}</h2><p>${text}</p></body></html>`, { headers: { "Content-Type": "text/html; charset=utf-8" } });

async function sha(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
const okId = (s: unknown) => typeof s === "string" && /^[A-Za-z0-9_-]{16,80}$/.test(s);

async function accessToken(refresh: string) {
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env("GOOGLE_CLIENT_ID"), client_secret: env("GOOGLE_CLIENT_SECRET"), refresh_token: refresh, grant_type: "refresh_token" }) });
  const j = await r.json();
  if (!r.ok || !j.access_token) throw new Error("Google-Anmeldung abgelaufen oder widerrufen");
  return j.access_token as string;
}
async function drive(token: string, url: string, init: RequestInit = {}) {
  const r = await fetch(url, { ...init, headers: { Authorization: "Bearer " + token, ...(init.headers || {}) } });
  if (!r.ok) throw new Error("Google Drive: " + r.status + " " + (await r.text()).slice(0, 200));
  return r;
}
async function ensureFolder(token: string, acc: { sub: string; folder_id: string | null }) {
  if (acc.folder_id) {
    const r = await fetch(`https://www.googleapis.com/drive/v3/files/${acc.folder_id}?fields=id,trashed`, { headers: { Authorization: "Bearer " + token } });
    if (r.ok && !(await r.json()).trashed) return acc.folder_id;
  }
  const r = await drive(token, "https://www.googleapis.com/drive/v3/files?fields=id", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: FOLDER, mimeType: "application/vnd.google-apps.folder" }) });
  const id = (await r.json()).id as string;
  await db.from("kasse_accounts").update({ folder_id: id }).eq("sub", acc.sub);
  return id;
}
async function findFile(token: string, folder: string, name: string) {
  const q = encodeURIComponent(`'${folder}' in parents and name = '${name.replace(/'/g, "\\'")}' and trashed = false`);
  const r = await drive(token, `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)&pageSize=1`);
  const f = (await r.json()).files as { id: string }[];
  return f.length ? f[0].id : null;
}
async function putFile(token: string, folder: string, name: string, content: string) {
  const id = await findFile(token, folder, name);
  if (id) { await drive(token, `https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: content }); return id; }
  const boundary = "kasse" + crypto.randomUUID();
  const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: [folder] })}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${content}\r\n--${boundary}--`;
  const r = await drive(token, "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id", { method: "POST", headers: { "Content-Type": "multipart/related; boundary=" + boundary }, body });
  return (await r.json()).id as string;
}
/* Gerät prüfen: Kennung + geheimer Schlüssel, der nur auf dem iPad liegt */
async function device(b: { device?: string; key?: string }) {
  if (!okId(b.device) || !okId(b.key)) return null;
  const { data } = await db.from("kasse_devices").select("device_id,key_hash,sub").eq("device_id", b.device).maybeSingle();
  if (!data || data.key_hash !== await sha(b.key!)) return null;
  const { data: acc } = await db.from("kasse_accounts").select("sub,email,refresh_token,folder_id").eq("sub", data.sub).maybeSingle();
  return acc ? { dev: data, acc } : null;
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const route = url.pathname.split("/").pop();
  const self = `${env("SUPABASE_URL")}/functions/v1/kasse-drive`;
  try {
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });

    if (req.method === "GET" && route === "auth") {
      const dev = url.searchParams.get("device"), key = url.searchParams.get("key");
      if (!okId(dev) || !okId(key)) return page("Verbindung nicht möglich", "Ungültige Anfrage.");
      const state = crypto.randomUUID() + crypto.randomUUID();
      await db.from("kasse_oauth_state").delete().lt("created_at", new Date(Date.now() - 3600e3).toISOString());
      await db.from("kasse_oauth_state").insert({ state, device_id: dev, key_hash: await sha(key!) });
      const g = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      g.search = new URLSearchParams({ client_id: env("GOOGLE_CLIENT_ID"), redirect_uri: self + "/callback", response_type: "code", scope: SCOPE, access_type: "offline", prompt: "consent", state }).toString();
      return Response.redirect(g.toString(), 302);
    }

    if (req.method === "GET" && route === "callback") {
      const code = url.searchParams.get("code"), state = url.searchParams.get("state");
      if (!code || !state) return page("Verbindung abgebrochen", "Die Anmeldung bei Google wurde nicht abgeschlossen. Du kannst dieses Fenster schließen.");
      const { data: st } = await db.from("kasse_oauth_state").select("*").eq("state", state).maybeSingle();
      if (!st) return page("Verbindung nicht möglich", "Die Anfrage ist abgelaufen. Bitte in der Kasse erneut auf „Mit Google Drive verbinden“ tippen.");
      await db.from("kasse_oauth_state").delete().eq("state", state);
      const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ code, client_id: env("GOOGLE_CLIENT_ID"), client_secret: env("GOOGLE_CLIENT_SECRET"), redirect_uri: self + "/callback", grant_type: "authorization_code" }) });
      const tok = await r.json();
      if (!r.ok || !tok.access_token) return page("Verbindung nicht möglich", "Google hat die Anmeldung abgelehnt.");
      const info = await (await drive(tok.access_token, "https://www.googleapis.com/oauth2/v3/userinfo")).json();
      const { data: old } = await db.from("kasse_accounts").select("refresh_token,folder_id").eq("sub", info.sub).maybeSingle();
      const refresh = tok.refresh_token || (old && old.refresh_token);
      if (!refresh) return page("Verbindung nicht möglich", "Google hat keine dauerhafte Freigabe erteilt. Bitte erneut verbinden.");
      await db.from("kasse_accounts").upsert({ sub: info.sub, email: info.email || "", refresh_token: refresh, folder_id: old ? old.folder_id : null, updated_at: new Date().toISOString() });
      await db.from("kasse_devices").upsert({ device_id: st.device_id, key_hash: st.key_hash, sub: info.sub });
      await ensureFolder(tok.access_token, { sub: info.sub, folder_id: old ? old.folder_id : null });
      return page("Google Drive ist verbunden", "Angemeldet als " + (info.email || "Google-Konto") + ". Du kannst dieses Fenster jetzt schließen und zur Kasse zurückkehren.");
    }

    if (req.method !== "POST") return json({ error: "Unbekannte Anfrage" }, 404);
    if (ORIGIN && req.headers.get("origin") !== ORIGIN) return json({ error: "Herkunft nicht erlaubt" }, 403);
    const b = await req.json();
    const d = await device(b);
    if (route === "status") return json(d ? { connected: true, email: d.acc.email, folder: FOLDER, lastUpload: d.dev.last_upload ?? null } : { connected: false });
    if (!d) return json({ error: "Dieses Gerät ist nicht verbunden" }, 401);

    if (route === "disconnect") { await db.from("kasse_devices").delete().eq("device_id", d.dev.device_id); return json({ ok: true }); }

    const token = await accessToken(d.acc.refresh_token);
    const folder = await ensureFolder(token, d.acc);

    if (route === "upload") {
      const name = String(b.name || ""), content = String(b.content || "");
      if (!/^[A-Za-z0-9 ._-]{3,120}\.json$/.test(name) || content.length < 2 || content.length > 20_000_000) return json({ error: "Ungültige Sicherung" }, 400);
      await putFile(token, folder, name, content);
      if (b.daily && /^[A-Za-z0-9 ._-]{3,120}\.json$/.test(String(b.daily))) await putFile(token, folder, String(b.daily), content);
      const now = new Date().toISOString();
      await db.from("kasse_devices").update({ last_upload: now }).eq("device_id", d.dev.device_id);
      return json({ ok: true, ts: now });
    }
    if (route === "list") {
      const q = encodeURIComponent(`'${folder}' in parents and trashed = false`);
      const r = await drive(token, `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime,size)&orderBy=modifiedTime desc&pageSize=100`);
      return json({ files: (await r.json()).files });
    }
    if (route === "download") {
      if (!okId(b.fileId)) return json({ error: "Ungültige Datei" }, 400);
      const meta = await (await drive(token, `https://www.googleapis.com/drive/v3/files/${b.fileId}?fields=parents`)).json();
      if (!(meta.parents || []).includes(folder)) return json({ error: "Datei gehört nicht zur Kasse" }, 403);
      const r = await drive(token, `https://www.googleapis.com/drive/v3/files/${b.fileId}?alt=media`);
      return json({ content: await r.text() });
    }
    return json({ error: "Unbekannte Anfrage" }, 404);
  } catch (e) {
    return json({ error: String((e as Error).message || e) }, 500);
  }
});
