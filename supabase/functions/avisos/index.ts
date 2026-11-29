// Aviso de movimientos: cuando llegan alertas del banco y la app está cerrada, manda UN aviso por movimiento
// final (transferencia entre tus cuentas, compra o depósito) en vez de uno por cada SMS o correo.
// pg_cron la llama cada minuto (solo si hay alertas sin avisar) con su clave secreta.
// Las alertas siguen en la bandeja hasta que la app las lee; aquí solo se marcan como avisadas.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { sendPush } from "./webpush.ts";
import { resumen, texto } from "./resumen.js";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const SITE = "https://misfinanzas-latam.github.io/mis-finanzas/";
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
// deno-lint-ignore no-explicit-any
type Any = any;
const hoyEn = (tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const menosDias = (d: string, n: number) => { const t = new Date(d + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() - n); return t.toISOString().slice(0, 10); };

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
    const { data: subs } = await admin.from("push_subs").select("*").eq("user_id", uid);
    const tz = (subs && subs[0] && subs[0].tz) || "America/El_Salvador", hoy = hoyEn(tz);
    const { data: docs } = await admin.from("docs").select("id,body").eq("user_id", uid).or(`id.in.(cfg,cuentas,pend,reglas),body->>fecha.gte.${menosDias(hoy, 3)}`);
    const D: Any = { cfg: {}, cuentas: [], pend: [], reglas: [], items: [] };
    for (const x of docs || []) {
      if (x.id === "cfg") D.cfg = x.body || {};
      else if (x.id === "cuentas") D.cuentas = (x.body && x.body.list) || [];
      else if (x.id === "pend") D.pend = (x.body && x.body.list) || [];
      else if (x.id === "reglas") D.reglas = (x.body && x.body.list) || [];
      else if (x.body && x.body.fecha) D.items.push(x.body);
    }
    let res: Any;
    try { res = resumen(rs, D, Date.now(), hoy); } catch (_e) { res = { enviar: [], marcar: rs.filter((r) => !r.avisado).map((r) => r.id) }; }
    const rec = Object.assign({ alertas: true, montos: false }, D.cfg.rec || {});
    if (rec.alertas !== false && subs && subs.length && res.enviar.length) {
      const L = res.enviar.length > 3
        ? [{ title: `${res.enviar.length} movimientos nuevos`, body: res.enviar.slice(0, 3).map((t: Any) => { const x = texto(t, D, false); return x.title; }).join(" · ") + "…", tag: "mov-varios" }]
        : res.enviar.map((t: Any) => ({ ...texto(t, D, rec.montos === true), tag: "mov-" + t.id }));
      for (const m of L) for (const s of subs) {
        try {
          const st = await sendPush(s, { title: m.title, body: m.body, url: SITE + "?esp=&tab=inicio", tag: m.tag }, K.vapid_public, K.vapid_private);
          if (st === 404 || st === 410) await admin.from("push_subs").delete().eq("endpoint", s.endpoint);
          else if (st < 300) enviados++;
        } catch (_e) { /* sigue */ }
      }
    }
    if (res.marcar.length) await admin.from("inbox").update({ avisado: new Date().toISOString() }).in("id", res.marcar);
  }
  return json({ ok: true, usuarios, enviados });
});
