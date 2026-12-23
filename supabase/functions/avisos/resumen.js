// Junta las alertas del banco que siguen en la bandeja y decide qué avisar: UN aviso por movimiento final
// (una transferencia entre tus cuentas, una compra o un depósito), nunca uno por cada SMS o correo.
// Usa la misma lectura y unión que la app (nucleo.js, generado de www/index.html).
import { usar, makePend, pendAdd, sinDinero, trfPendT, pataTrf, fmt } from "./nucleo.js";

export const QUIETO = 40e3;      // espera a que dejen de llegar alertas del mismo momento
export const ESPERA = 4 * 60e3;  // una mitad de transferencia espera a la otra hasta 4 min

const util = (r) => r.source !== "siri" && r.source !== "ticket" && r.source !== "smsh" && !/^MF-(CONEXION|SIRI)/.test(r.text || "") && !sinDinero(r.text);
const ids = (t) => new Set([t.id, ...(t.ids || [])]);

// rows: todo lo que sigue en la bandeja del usuario ({id, source, text, created_at, avisado})
// D: {cfg, cuentas, items, pend, reglas} del usuario · hoy: "AAAA-MM-DD" en su zona horaria
export function resumen(rows, D, now, hoy) {
  const nuevos = rows.filter((r) => !r.avisado), viejos = rows.filter((r) => r.avisado);
  if (!nuevos.length) return { enviar: [], marcar: [] };
  const t0 = nuevos.map((r) => Date.parse(r.created_at) || now);
  if (now - Math.max(...t0) < QUIETO && now - Math.min(...t0) < ESPERA) return { enviar: [], marcar: [] }; // todavía están llegando
  D = { cfg: D.cfg || {}, cuentas: D.cuentas || [], items: D.items || [], reglas: D.reglas || [], pend: (D.pend || []).map((p) => ({ ...p })) };
  usar(D, hoy);
  const pend = (r) => { const p = makePend(r.text, r.source, r.id), t = Date.parse(r.created_at || ""); if (t) p.ts = t; return p; };
  for (const r of viejos) if (util(r)) pendAdd(pend(r), D); // ya avisadas: entran calladas
  const antes = new Map(D.pend.map((p) => [p.id, p.tipo]));
  const tocados = new Map(), enviar = [], marcar = new Set();
  for (const r of nuevos) {
    marcar.add(r.id);
    if (!util(r)) continue;
    const q = pendAdd(pend(r), D);
    if (q.k === "conv") enviar.push(q.t);
    else if (q.k !== "done") tocados.set(q.t.id, q.t);
  }
  const bancos = D.cuentas.filter((c) => !c.sys && !/efectivo/i.test(c.tipo || "")).length;
  for (const t of tocados.values()) {
    if (!D.pend.includes(t)) continue;
    const prev = antes.get(t.id);
    if (prev !== undefined && !(prev !== "trf" && t.tipo === "trf")) continue; // ya estaba avisado o por revisar
    if (t.tipo !== "trf" && t.monto != null && t.cuenta && bancos > 1 && pataTrf(t) && now - (t.ts || 0) < ESPERA) {
      for (const r of nuevos) if (ids(t).has("p" + r.id)) marcar.delete(r.id); // espera a la otra mitad
      continue;
    }
    enviar.push(t);
  }
  return { enviar, marcar: [...marcar] };
}

// título y texto del aviso; M: mostrar montos en la pantalla bloqueada. En iPhone un aviso de una app web no puede llevar botones
// ni imágenes: el título dice qué fue (con su ícono), la segunda línea de qué cuenta, y al tocarlo la app lo abre con «Aceptar» y «Rechazar».
// corto: el nombre del movimiento, para los avisos que juntan varios.
export function texto(t, D, M) {
  const n = (id) => { const c = (D.cuentas || []).find((x) => x.id === id); return c ? c.nombre || c.banco : "tu cuenta"; };
  const $ = M && t.monto != null ? fmt(t.monto) : "";
  const hora = t.hora ? String(t.hora).slice(0, 5) : "";
  const cat = t.cat && !/^otros/i.test(t.cat) ? t.cat : "";
  const linea = (...xs) => xs.filter(Boolean).join(" · ");
  const cta = (id) => n(id) + (t.ult4 ? " ···" + t.ult4 : "");
  if (t.tipo === "trf") {
    const base = t.conv ? "Era una transferencia" : trfPendT(t).replace("Transferencia entre tus cuentas", "Entre tus cuentas");
    const ico = t.clase === "retiro" ? "🏧 " : t.clase === "pagotc" ? "💳 " : "🔁 ";
    return { title: ico + ($ ? $ + " · " + base : base), body: linea(`${n(t.cuenta)} → ${t.cuenta2 ? n(t.cuenta2) : "¿otra cuenta?"}`, hora), corto: base };
  }
  if (t.tipo === "ingreso") {
    const de = t.dest || (t.comercio && !/^dep[oó]sito/i.test(t.comercio) ? t.comercio : "");
    const base = t.clase === "recibida" ? (de ? "Te transfirió " + de : "Te transfirieron") : de ? "Depósito de " + de : "Depósito en " + n(t.cuenta);
    return { title: "💰 " + ($ ? "+" + $ + " · " + (de || (t.clase === "recibida" ? "Transferencia" : "Depósito")) : base), body: linea(cta(t.cuenta), cat, hora), corto: de || (t.clase === "recibida" ? "Transferencia" : "Depósito") };
  }
  const env = t.clase === "enviada", q = (env && t.dest) || t.comercio || "";
  const base = env ? (q ? "Transferencia a " + q : "Transferencia a otra persona") : q ? "Compra en " + q : "Débito en tu cuenta";
  return { title: (env ? "📤 " : "💳 ") + ($ ? $ + " · " + (q || (env ? "Transferencia" : "Débito")) : base), body: linea(cta(t.cuenta), cat, hora), corto: q || (env ? "Transferencia" : "Débito") };
}
// el aviso de un movimiento: al tocarlo se abre listo para aceptarlo o rechazarlo
export function avisoMov(t, D, M, site) {
  const x = texto(t, D, M);
  return { title: x.title, body: (x.body ? x.body + "\n" : "") + "Toca para aceptar o rechazar.", tag: "mov-" + t.id, url: site + "?esp=&rev=" + encodeURIComponent(t.id) };
}
// muchos a la vez: un solo aviso; al tocarlo salen uno por uno
export function avisoVarios(lista, D, site) {
  const cual = lista.slice(0, 3).map((t) => texto(t, D, false).corto);
  return { title: `🔔 ${lista.length} movimientos nuevos`, body: cual.join(" · ") + (lista.length > 3 ? "…" : "") + "\nToca para revisarlos uno por uno.", tag: "mov-varios-" + Date.now(), url: site + "?esp=&rev=1" };
}

// ---------- Recordatorio: movimientos que llevan 2 horas sin aprobar
export const RECORDAR = 2 * 3600e3;
// de 10 p. m. a 7 a. m. no se manda: se juntan y salen a las 7
export const deNoche = (hora) => hora >= 22 || hora < 7;
// «Recordarme si uno lleva 2 horas sin aprobar» (encendido por defecto); no depende de «Avisarme de cada movimiento»
export const recuerda = (cfg) => ((cfg && cfg.rec) || {}).revisar !== false;
// Los que siguen por aprobar: los de «Por revisar» en la app y los de la bandeja que la app todavía no abre,
// unidos igual que en la app (una transferencia entre tus cuentas es un solo movimiento). No cambia D.
export function olvidados(rows, D, now, hoy) {
  D = { cfg: D.cfg || {}, cuentas: D.cuentas || [], items: D.items || [], reglas: D.reglas || [], pend: (D.pend || []).map((p) => ({ ...p })) };
  usar(D, hoy);
  for (const r of rows) {
    if (!util(r)) continue;
    const p = makePend(r.text, r.source, r.id), t = Date.parse(r.created_at || "");
    if (t) p.ts = t;
    pendAdd(p, D);
  }
  return { D, lista: D.pend.filter((p) => (p.ts || 0) > 0 && now - p.ts >= RECORDAR) };
}
// Un solo aviso: si es uno, abre ese movimiento listo para aprobar; si son varios, abre «Por revisar».
export function recordatorio(lista, D, M, site) {
  if (lista.length === 1) {
    const t = lista[0], x = texto(t, D, M);
    return { title: "⏰ Sin aprobar · " + x.title.replace(/^\S+ /, ""), body: (x.body ? x.body + "\n" : "") + "Toca para aceptarlo o rechazarlo.", url: site + "?esp=&rev=" + encodeURIComponent(t.id), tag: "rev-" + t.id };
  }
  const cual = lista.slice(0, 3).map((t) => texto(t, D, false).corto);
  return { title: `⏰ ${lista.length} movimientos sin aprobar`, body: cual.join(" · ") + (lista.length > 3 ? "…" : "") + "\nToca para revisarlos uno por uno.", url: site + "?esp=&rev=1", tag: "rev-" + lista.map((t) => t.id).join("-").slice(0, 60) };
}
