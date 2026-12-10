// Widget de saldos para el iPhone (app Scriptable): devuelve la última foto de saldos que guardó Mis Finanzas.
// Autenticación: clave personal de solo lectura en el encabezado x-widget-key; se compara su hash SHA-256 con widget.key_hash.
// Desplegada con verify_jwt = false porque la llama Scriptable, sin sesión de Supabase.
// No cambia nada, salvo vaciar la fila de un usuario que ya no existe.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { claveOk, nuevas, respuesta } from "./datos.js";

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

async function sha256(t: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method !== "GET") return json({ ok: false, error: "Usa GET" }, 405);
  const key = (req.headers.get("x-widget-key") || "").trim();
  if (!claveOk(key)) return json({ ok: false, error: "Clave no válida" }, 401);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: w, error } = await sb.from("widget").select("user_id,datos,actualizado").eq("key_hash", await sha256(key)).maybeSingle();
  if (error) return json({ ok: false, error: "Error interno" }, 500);
  if (!w) return json({ ok: false, error: "Clave no válida" }, 401);
  // Las dos consultas van a la vez para responder más rápido.
  // La tabla no tiene llave foránea: si la cuenta ya no existe, se vacía la fila y la clave deja de servir.
  const [{ data: u, error: eu }, { data: ib }] = await Promise.all([
    sb.auth.admin.getUserById(w.user_id),
    sb.from("inbox").select("source,text").eq("user_id", w.user_id).order("id").limit(200),
  ]);
  if (!u?.user && (eu as { status?: number } | null)?.status === 404) {
    await sb.from("widget").update({ key_hash: null, datos: null, actualizado: null }).eq("user_id", w.user_id);
    return json({ ok: false, error: "Clave no válida" }, 401);
  }
  return json(respuesta(w.datos, w.actualizado, nuevas(ib)));
});
