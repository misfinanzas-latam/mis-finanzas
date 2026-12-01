// Conectar Gmail con un toque (OAuth de Google, permiso de solo lectura).
// POST (con la sesión del usuario) -> devuelve la URL de Google.
// GET  (vuelta de Google con ?code&state) -> regresa a la app; aquí no se guarda nada.
// POST {accion:"fin", code, state} (con la sesión) -> guarda el permiso solo si lo pidió esa misma cuenta.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { nuevoState, vuelta, puedeTerminar } from "./estado.js";

const CID = Deno.env.get("GOOGLE_CLIENT_ID") || "";
const CSEC = Deno.env.get("GOOGLE_CLIENT_SECRET") || "";
const SITE = "https://misfinanzas-latam.github.io/mis-finanzas/";
const SELF = Deno.env.get("SUPABASE_URL") + "/functions/v1/gmail-oauth";
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, GET, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const back = (q: string) => Response.redirect(SITE + "?gmail=" + q, 302);
// Seguridad: el permiso de Gmail se guarda cifrado (AES-GCM) con una llave que solo existe en el servidor de funciones.
const te = new TextEncoder();
let TK: CryptoKey | null = null;
async function llave() {
  if (TK) return TK;
  const base = await crypto.subtle.importKey("raw", te.encode(CSEC), "HKDF", false, ["deriveKey"]);
  TK = await crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: te.encode("mis-finanzas"), info: te.encode("gmail-refresh-token-v1") }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  return TK;
}
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
async function sellar(t: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await llave(), te.encode(t)));
  return "v1:" + b64(iv) + ":" + b64(c);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (!CID || !CSEC) return req.method === "GET" ? back("sin-configurar") : json({ ok: false, error: "Falta configurar Google en el servidor" }, 503);
  const url = new URL(req.url);

  if (req.method === "POST") {
    const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const { data, error } = await admin.auth.getUser(jwt);
    if (error || !data.user) return json({ ok: false, error: "Inicia sesión" }, 401);
    // Con verificación en dos pasos activada, conectar Gmail exige haber puesto el código.
    let aal = "";
    try { aal = JSON.parse(atob(jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).aal || ""; } catch (_e) { aal = ""; }
    const mfa = (data.user.factors || []).some((f: { status: string }) => f.status === "verified");
    if (mfa && aal !== "aal2") return json({ ok: false, error: "Confirma tu código de verificación" }, 403);
    let body: { accion?: string; code?: string; state?: string } = {};
    try { body = await req.json(); } catch (_e) { body = {}; }

    if (body.accion === "fin") {
      const ok = await puedeTerminar(String(body.state || ""), data.user.id, CSEC);
      if ("error" in ok) return json({ ok: false, error: ok.error }, ok.error === "otra-cuenta" ? 403 : 400);
      const code = String(body.code || "").slice(0, 1000);
      if (!code) return json({ ok: false, error: "error" }, 400);
      const tr = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ code, client_id: CID, client_secret: CSEC, redirect_uri: SELF, grant_type: "authorization_code" }),
      });
      const tk = await tr.json();
      if (!tk.refresh_token || !tk.access_token) return json({ ok: false, error: "sin-permiso" }, 400);
      if (!String(tk.scope || "").includes("gmail.readonly")) return json({ ok: false, error: "sin-permiso" }, 400);
      const prof = await (await fetch("https://gmail.googleapis.com/gmail/v1/users/me/profile", { headers: { Authorization: "Bearer " + tk.access_token } })).json();
      // Lo que ya está en el correo no se importa: solo lo nuevo desde ahora.
      const ls = await (await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=100&q=" + encodeURIComponent("newer_than:3d"), { headers: { Authorization: "Bearer " + tk.access_token } })).json();
      const seen = (ls.messages || []).map((m: { id: string }) => m.id);
      const { error: e2 } = await admin.from("gmail_links").upsert({ user_id: ok.u, email: prof.emailAddress || null, refresh_token: await sellar(tk.refresh_token), seen, last_check: new Date().toISOString(), last_error: null });
      if (e2) return json({ ok: false, error: "error" }, 500);
      await admin.from("inbox").insert({ user_id: ok.u, source: "gmail", text: "MF-CONEXION gmail" });
      return json({ ok: true });
    }

    const state = await nuevoState(data.user.id, CSEC);
    const g = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    g.search = new URLSearchParams({
      client_id: CID, redirect_uri: SELF, response_type: "code", access_type: "offline", prompt: "consent",
      scope: "https://www.googleapis.com/auth/gmail.readonly", state,
    }).toString();
    return json({ ok: true, url: g.toString() });
  }

  // GET: vuelta de Google. No se guarda nada aquí: la app termina con su sesión.
  return Response.redirect(await vuelta(url.searchParams, CSEC, SITE), 302);
});
