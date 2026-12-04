// Aviso de movimientos: cuando llegan alertas del banco y la app está cerrada, manda UN aviso por movimiento
// final (transferencia entre tus cuentas, compra o depósito) en vez de uno por cada SMS o correo.
// pg_cron la llama cada minuto (solo si hay alertas sin avisar) con su clave secreta.
// Las alertas siguen en la bandeja hasta que la app las lee; aquí solo se marcan como avisadas.
// Su tarea de cada 5 minutos ({recordar:true}) recuerda los movimientos que llevan 2 horas sin aprobar (uno por movimiento; de noche no).
// Al tocar un aviso se abre ese movimiento listo para aprobar. Cada envío guarda en push_log la respuesta del servicio.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { okPush, sendPush, vigentes } from "./webpush.ts";
import { deNoche, olvidados, recordatorio, recuerda, resumen, texto } from "./resumen.js";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const SITE = "https://misfinanzas-latam.github.io/mis-finanzas/";
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
// deno-lint-ignore no-explicit-any
type Any = any;
const hoyEn = (tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const menosDias = (d: string, n: number) => { const t = new Date(d + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() - n); return t.toISOString().slice(0, 10); };
const horaEn = (tz: string) => +new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hourCycle: "h23" }).format(new Date());
// cfg, cuentas, «Por revisar», reglas y lo anotado en los últimos 3 días (para unir y no repetir)
async function cargar(uid: string, hoy: string) {
  const { data: docs } = await admin.from("docs").select("id,body").eq("user_id", uid).or(`id.in.(cfg,cuentas,pend,reglas),body->>fecha.gte.${menosDias(hoy, 3)}`);
  const D: Any = { cfg: {}, cuentas: [], pend: [], reglas: [], items: [] };
  for (const x of docs || []) {
    if (x.id === "cfg") D.cfg = x.body || {};
    else if (x.id === "cuentas") D.cuentas = (x.body && x.body.list) || [];
    else if (x.id === "pend") D.pend = (x.body && x.body.list) || [];
    else if (x.id === "reglas") D.reglas = (x.body && x.body.list) || [];
    else if (x.body && x.body.fecha) D.items.push(x.body);
  }
  return D;
}
// manda a todos los teléfonos del usuario; devuelve la mejor respuesta y cuántos se entregaron
async function mandar(ss: Any[], m: Any, K: Any) {
  let estado = 0, motivo = "", n = 0;
  for (const s of ss) {
    const r = await sendPush(s, m, K.vapid_public, K.vapid_private);
    if (r.estado === 404 || r.estado === 410) await admin.from("push_subs").delete().eq("endpoint", s.endpoint);
    else if (okPush(r.estado)) n++;
    if (!okPush(estado)) { estado = r.estado; motivo = r.motivo; }
  }
  return { estado, motivo: motivo || null, n };
}

Deno.serve(async (req) => {
  const { data: sec } = await admin.from("app_secrets").select("name,value").in("name", ["vapid_public", "vapid_private", "cron_key"]);
  const K = Object.fromEntries((sec || []).map((x: Any) => [x.name, x.value]));
  const k = req.headers.get("x-cron-key") || "", c = String(K.cron_key || "");
  let d = k.length === c.length && c ? 0 : 1;
  for (let i = 0; i < k.length && i < c.length; i++) d |= k.charCodeAt(i) ^ c.charCodeAt(i);
  if (d !== 0) return json({ ok: false, error: "No autorizado" }, 401);
  let body: Any = {};
  try { body = await req.json(); } catch (_e) { body = {}; }
  if (body.prueba) { // autoprueba con datos inventados: no lee ni escribe nada ni manda avisos
    const p = body.prueba, r = resumen(p.rows || [], p.D || {}, Date.parse(p.now) || Date.now(), p.hoy || hoyEn("America/El_Salvador"));
    return json({ ok: true, enviar: r.enviar.map((t: Any) => texto(t, p.D || {}, true)), marcar: r.marcar });
  }

  const { data: rows } = await admin.from("inbox").select("id,user_id,source,text,created_at,avisado").gte("created_at", new Date(Date.now() - 6 * 36e5).toISOString()).order("id");
  const porUsuario: Record<string, Any[]> = {};
  for (const r of rows || []) (porUsuario[r.user_id] ||= []).push(r);
  let enviados = 0, usuarios = 0;
  for (const [uid, rs] of Object.entries(porUsuario)) {
    if (!rs.some((r) => !r.avisado)) continue;
    usuarios++;
    const { data: todas } = await admin.from("push_subs").select("*").eq("user_id", uid);
    const subs = vigentes(todas || []);
    const tz = (subs[0] && subs[0].tz) || "America/El_Salvador", hoy = hoyEn(tz);
    const D = await cargar(uid, hoy);
    let res: Any;
    try { res = resumen(rs, D, Date.now(), hoy); } catch (_e) { res = { enviar: [], marcar: rs.filter((r) => !r.avisado).map((r) => r.id) }; }
    const rec = Object.assign({ alertas: true, montos: false }, D.cfg.rec || {});
    if (rec.alertas !== false && subs.length && res.enviar.length) {
      // al tocarlo se abre ese movimiento listo para aprobar; si son varios, «Por revisar»
      const L = res.enviar.length > 3
        ? [{ title: `${res.enviar.length} movimientos nuevos`, body: res.enviar.slice(0, 3).map((t: Any) => { const x = texto(t, D, false); return x.title; }).join(" · ") + "…", tag: "mov-varios-" + Date.now(), url: SITE + "?esp=&rev=1" }]
        : res.enviar.map((t: Any) => ({ ...texto(t, D, rec.montos === true), tag: "mov-" + t.id, url: SITE + "?esp=&rev=" + encodeURIComponent(t.id) }));
      for (const m of L) {
        const r = await mandar(subs, m, K);
        enviados += r.n;
        await admin.from("push_log").upsert({ user_id: uid, kind: m.tag, day: hoy, estado: r.estado, motivo: r.motivo, intentos: 1, sent_at: new Date().toISOString() });
      }
    }
    if (res.marcar.length) await admin.from("inbox").update({ avisado: new Date().toISOString() }).in("id", res.marcar);
  }
  // Recordatorio: movimientos que llevan 2 horas sin aprobar (lo llama su propia tarea, cada 5 minutos)
  let recordados = 0;
  if (body.recordar) {
    const { data: todas } = await admin.from("push_subs").select("*");
    const subsDe: Record<string, Any[]> = {};
    for (const s of todas || []) (subsDe[s.user_id] ||= []).push(s);
    for (const [uid, todasU] of Object.entries(subsDe)) {
      try {
        const ss = vigentes(todasU);
        const tz = ss[0].tz || "America/El_Salvador", hoy = hoyEn(tz);
        if (deNoche(horaEn(tz))) continue; // de noche no: salen a las 7 a. m.
        const D = await cargar(uid, hoy);
        if (!recuerda(D.cfg)) continue; // se apaga solo con «Recordarme si uno lleva 2 horas sin aprobar»
        const rec = Object.assign({ montos: false }, D.cfg.rec || {});
        const { data: bandeja } = await admin.from("inbox").select("id,source,text,created_at").eq("user_id", uid).order("id").limit(300);
        const o = olvidados(bandeja || [], D, Date.now(), hoy);
        if (!o.lista.length) continue;
        const { data: ya } = await admin.from("push_log").select("kind").eq("user_id", uid).in("kind", o.lista.map((t: Any) => "rev-" + t.id));
        const hechos = new Set((ya || []).map((x: Any) => x.kind));
        const nuevos = o.lista.filter((t: Any) => !hechos.has("rev-" + t.id));
        if (!nuevos.length) continue;
        // se apartan antes de mandar: si otra vuelta coincide, no se repite
        const { error } = await admin.from("push_log").insert(nuevos.map((t: Any) => ({ user_id: uid, kind: "rev-" + t.id, day: hoy })));
        if (error) continue;
        const r = await mandar(ss, recordatorio(nuevos, o.D, rec.montos === true, SITE), K);
        recordados += r.n;
        await admin.from("push_log").update({ estado: r.estado, motivo: r.motivo, intentos: 1, sent_at: new Date().toISOString() }).eq("user_id", uid).in("kind", nuevos.map((t: Any) => "rev-" + t.id));
      } catch (_e) { /* sigue con el siguiente usuario */ }
    }
  }
  return json({ ok: true, usuarios, enviados, recordados });
});
