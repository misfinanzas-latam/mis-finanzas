// Recibe alertas de compra (SMS o correo) y las deja en la bandeja del usuario.
// Autenticación: clave personal del usuario (se compara su hash SHA-256 con alert_keys).
// Desplegada con verify_jwt = false porque la llaman Atajos de iPhone y Google Apps Script.
// Siri («Oye Siri, anota un gasto»): manda los campos monto y en; responde con texto para que Siri confirme.
// El atajo puede armarlo Apple Intelligence a partir de una instrucción, así que el texto se acepta como
// texto plano, JSON o formulario, con el campo "text" o con otro nombre (texto, mensaje, contenido…).
// Un atajo de SMS o correo que llega sin texto es la prueba (▶) desde Atajos: solo marca la conexión.
// source=smsh: SMS del historial que el atajo «Mis Finanzas Revisar SMS» saca de Mensajes (ver historial.js).
import { createClient } from "jsr:@supabase/supabase-js@2";
import { histDesde, histFilas } from "./historial.js";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-alert-key",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

// "12.5", "12,50", "$1,234.56", "1.234,56" → número
function parseMonto(x: string): number | null {
  let t = x.replace(/usd|\$|\s/gi, "").replace(/−/g, "-");
  if (!t) return null;
  const lc = t.lastIndexOf(","), ld = t.lastIndexOf(".");
  if (lc > ld) t = /,\d{1,2}$/.test(t) ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  else t = t.replace(/,/g, "");
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
const usd = (n: number) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const txt = (t: string, s = 200) => new Response(t, { status: s, headers: { ...CORS, "Content-Type": "text/plain; charset=utf-8" } });

// --- cuerpo ---
const CAMPOS = ["text", "texto", "mensaje", "message", "contenido", "content", "body", "cuerpo", "sms", "alerta", "correo", "email", "asunto", "subject", "msg", "input", "entrada"];
const RESERVADOS = new Set(["key", "clave", "source", "fuente", "monto", "en", "lugar"]);
function textoDe(v: unknown, prof = 0): string {
  if (v == null || prof > 4) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return v.map((x) => textoDe(x, prof + 1).trim()).filter(Boolean).join("\n");
  if (typeof v === "object") {
    const o: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) o[k.trim().toLowerCase()] = x;
    const pref = CAMPOS.filter((k) => k in o).map((k) => textoDe(o[k], prof + 1).trim()).filter(Boolean);
    const L = pref.length ? pref : Object.entries(o).filter(([k]) => !RESERVADOS.has(k)).map(([, x]) => textoDe(x, prof + 1).trim()).filter(Boolean);
    return [...new Set(L)].join("\n");
  }
  return "";
}
const campo = (o: Record<string, unknown>, ...ks: string[]) => {
  for (const k of ks) { const x = o[k]; if (x != null && typeof x !== "object" && String(x).trim()) return String(x); }
  return "";
};
// Lo que mande el atajo → campos (en minúsculas) y el texto de la alerta
async function leerCuerpo(req: Request): Promise<{ o: Record<string, unknown>; text: string }> {
  const ct = (req.headers.get("content-type") || "").toLowerCase();
  let o: Record<string, unknown> | null = null, raw = "";
  if (ct.includes("multipart/form-data")) {
    const f = await req.formData();
    o = {};
    for (const [k, x] of f.entries()) o[k] = typeof x === "string" ? x : await x.text();
  } else {
    raw = await req.text();
    const t = raw.trim();
    if (ct.includes("json") || /^\{[\s\S]*\}$/.test(t)) {
      try {
        const b = JSON.parse(t);
        o = b && typeof b === "object" && !Array.isArray(b) ? b : { text: b };
      } catch (_e) { o = null; }
    } else if (ct.includes("x-www-form-urlencoded") && /=/.test(t)) {
      o = Object.fromEntries(new URLSearchParams(t));
    }
  }
  if (!o) return { o: {}, text: raw };
  const low: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(o)) low[k.trim().toLowerCase()] = x;
  return { o: low, text: textoDe(low) };
}
// --- fin cuerpo ---

async function sha256(t: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const url = new URL(req.url);
  // GET …?source=smsh: el atajo pregunta desde qué día buscar SMS en Mensajes (responde AAAA-MM-DD)
  if (req.method === "GET" && (url.searchParams.get("source") || "").trim().toLowerCase() === "smsh") {
    const kg = (req.headers.get("x-alert-key") || url.searchParams.get("key") || "").trim();
    if (!/^[a-f0-9]{32,128}$/i.test(kg)) return txt("Clave no válida", 401);
    const sg = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const { data: kk, error: eg } = await sg.from("alert_keys").select("user_id").eq("key_hash", await sha256(kg)).maybeSingle();
    if (eg) return txt("Error interno", 500);
    if (!kk) return txt("Clave no válida", 401);
    const { data: ds, error: ed } = await sg.from("docs").select("id,body").eq("user_id", kk.user_id).in("id", ["bita", "cuentas"]);
    if (ed) return txt("Error interno", 500);
    return txt(histDesde(ds || [], new Date()));
  }
  if (req.method !== "POST") return json({ ok: false, error: "Usa POST" }, 405);
  let key = req.headers.get("x-alert-key") || url.searchParams.get("key") || "";
  let text = "", source = url.searchParams.get("source") || "otro", monto = "", en = "", fecha = "";
  let o: Record<string, unknown> = {};
  try {
    const c = await leerCuerpo(req);
    o = c.o; fecha = campo(c.o, "fecha", "date", "fecha_hora", "fechahora", "datetime");
    key = campo(c.o, "key", "clave") || key; source = campo(c.o, "source", "fuente") || source;
    monto = campo(c.o, "monto"); en = campo(c.o, "en", "lugar"); text = c.text;
  } catch (_e) {
    return json({ ok: false, error: "Formato no válido" }, 400);
  }
  const todo = text.trim().slice(0, 600_000); // el historial puede traer muchos SMS unidos en un solo texto
  key = key.trim(); text = todo.slice(0, 4500); source = source.trim().toLowerCase().slice(0, 20) || "otro";
  const siri = source === "siri" || !!monto.trim();
  let nota = "";
  if (siri) {
    source = "siri";
    if (!/^[a-f0-9]{32,128}$/i.test(key)) return txt("Tu enlace no es válido. Cópialo otra vez desde la app.", 401);
    const n = parseMonto(monto.trim());
    if (n == null || !(n > 0) || n > 10_000_000) return txt("No entendí el monto. Intenta de nuevo.", 400);
    const m = Math.round(n * 100) / 100, lugar = en.replace(/\s+/g, " ").trim().slice(0, 80);
    text = "MF-SIRI " + JSON.stringify({ m, en: lugar });
    nota = "Anotado: " + usd(m) + (lugar ? " en " + lugar : "");
  }
  if (!/^[a-f0-9]{32,128}$/i.test(key)) return json({ ok: false, error: "Clave no válida" }, 401);
  if (!text && (source === "sms" || source === "correo" || source === "smsh")) text = "MF-CONEXION " + source; // prueba con ▶ desde Atajos
  if (!text) return json({ ok: false, error: "Falta el texto de la alerta" }, 400);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: k, error: e1 } = await sb.from("alert_keys").select("user_id").eq("key_hash", await sha256(key)).maybeSingle();
  if (e1) return json({ ok: false, error: "Error interno" }, 500);
  if (!k) return siri ? txt("Tu enlace ya no es válido. Cópialo otra vez desde la app.", 401) : json({ ok: false, error: "Clave no válida" }, 401);

  const desde = new Date(Date.now() - 3600_000).toISOString();
  // Historial (smsh): su propio límite, para que traer muchos SMS viejos no frene las alertas de siempre.
  // Llegan ya marcados como avisados: nunca generan avisos ni recordatorios.
  if (source === "smsh") {
    const filas = /^MF-CONEXION/.test(text) ? [text] : histFilas(o, todo, fecha);
    if (!filas.length) return json({ ok: false, error: "Falta el texto del mensaje" }, 400);
    const { count: ch } = await sb.from("inbox").select("id", { count: "exact", head: true }).eq("user_id", k.user_id).eq("source", "smsh").gte("created_at", desde);
    if ((ch ?? 0) + filas.length > 3000) return json({ ok: false, error: "Demasiados mensajes en una hora" }, 429);
    const ahora = new Date().toISOString();
    const { error: eh } = await sb.from("inbox").insert(filas.map((t) => ({ user_id: k.user_id, source: "smsh", text: t, avisado: ahora })));
    if (eh) return json({ ok: false, error: "No se pudo guardar" }, 500);
    return json({ ok: true, n: filas.length });
  }
  const { count } = await sb.from("inbox").select("id", { count: "exact", head: true }).eq("user_id", k.user_id).neq("source", "smsh").gte("created_at", desde);
  if ((count ?? 0) >= 120) return siri ? txt("Son demasiados en una hora. Intenta más tarde.", 429) : json({ ok: false, error: "Demasiadas alertas en una hora" }, 429);

  const { error: e2 } = await sb.from("inbox").insert({ user_id: k.user_id, source, text });
  if (e2) return siri ? txt("No se pudo guardar. Intenta de nuevo.", 500) : json({ ok: false, error: "No se pudo guardar" }, 500);
  return siri ? txt(nota) : json({ ok: true });
});
