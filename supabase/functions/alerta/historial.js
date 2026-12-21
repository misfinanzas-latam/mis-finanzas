// SMS del historial: los manda el atajo «Mis Finanzas Revisar SMS», que los busca en la app Mensajes (iOS 26.4 o posterior)
// y corre solo todas las noches. Solo van a la auditoría de la app: no crean alertas por revisar ni avisos.
// Acepta: un mensaje ({text, fecha}); una lista ({mensajes: [{text, fecha} | "texto"]}); o varios unidos en un solo texto,
// separados por una línea «---» y cada uno con su fecha en la primera línea.
// La fecha que da Mensajes va en la primera línea de la fila («MF-FECHA …»): la app la usa si el SMS no la trae escrita.
const CAMPOS = ["text", "texto", "mensaje", "message", "contenido", "content", "body", "cuerpo", "sms"];
const FECHAS = ["fecha", "date", "fecha_hora", "fechahora", "datetime", "enviado", "sent", "recibido", "hora"];
const LISTAS = ["mensajes", "messages", "lista", "items"];
export const HIST_MAX = 1500;
const limpia = (s, n) => String(s ?? "").replace(/\r/g, "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ").trim().slice(0, n);
const unaLinea = (s) => limpia(s, 60).replace(/\s+/g, " ");
// una línea que solo es una fecha: «2026-12-20T15:43:00-06:00», «20/12/2026 15:43», «20 dic 2026, 3:43 p. m.», «Dec 20, 2026 at 3:43 PM»
const FECHA_INI = /^(\d{4}-\d{2}-\d{2}|\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{1,2}\s+(de\s+)?[a-záéíóú]{3,10}\.?,?\s+(de\s+)?\d{4}|[a-z]{3,9}\.?\s+\d{1,2},?\s+\d{4})/i;
const esFecha = (l) => l.length <= 60 && FECHA_INI.test(l) && !/(\$|usd)/i.test(l);
function uno(x) {
  if (x == null) return null;
  if (typeof x === "string" || typeof x === "number") return { text: limpia(x, 4500), fecha: "" };
  if (typeof x !== "object" || Array.isArray(x)) return null;
  const o = {};
  for (const [k, v] of Object.entries(x)) o[k.trim().toLowerCase()] = v;
  const t = CAMPOS.map((k) => o[k]).find((v) => typeof v === "string" && v.trim());
  const f = FECHAS.map((k) => o[k]).find((v) => v != null && typeof v !== "object" && String(v).trim());
  return t ? { text: limpia(t, 4500), fecha: unaLinea(f) } : null;
}
// un texto con uno o varios SMS → [{text, fecha}]
function trozos(T, fecha) {
  T = String(T ?? "").replace(/\r/g, "");
  let B = T.split(/\n[ \t]*-{3,}[ \t]*(?=\n|$)/);
  if (B.length === 1) { // sin «---»: se corta donde empieza cada fecha (si hay más de una)
    const L = T.split("\n"), ini = L.map((l, i) => (esFecha(l.trim()) && i < L.length - 1 ? i : -1)).filter((i) => i >= 0);
    if (ini.length > 1) B = ini.map((i, k) => L.slice(i, k + 1 < ini.length ? ini[k + 1] : L.length).join("\n"));
  }
  const out = [];
  for (const b of B) {
    const L = b.replace(/^\s*\n/, "").split("\n");
    const f0 = (L[0] || "").trim();
    if (L.length > 1 && esFecha(f0)) out.push({ text: limpia(L.slice(1).join("\n"), 4500), fecha: unaLinea(f0) });
    else out.push({ text: limpia(b, 4500), fecha: B.length === 1 ? unaLinea(fecha) : "" });
  }
  return out;
}
// o: el cuerpo (claves en minúsculas) · text: el texto completo del cuerpo · fecha: el campo fecha
export function histFilas(o, text, fecha) {
  const L = LISTAS.map((k) => o && o[k]).find(Array.isArray);
  const xs = (L ? L.map(uno) : trozos(text, fecha)).filter((x) => x && x.text);
  return xs.slice(0, HIST_MAX).map((x) => (x.fecha ? "MF-FECHA " + x.fecha + "\n" : "") + x.text);
}
// Desde qué día buscar en Mensajes (lo pide el atajo con GET): el día antes del último SMS que ya llegó del historial;
// la primera vez, desde la fecha del saldo de tus cuentas del banco. Máximo 120 días atrás; sin cuentas, 60 días.
export function histDesde(docs, now = new Date()) {
  const by = {};
  for (const d of docs || []) if (d && d.id) by[d.id] = d.body || {};
  const dia = (ms) => new Date(ms).toISOString().slice(0, 10);
  const hoy = dia(now.getTime() - 6 * 3600e3); // hora de Centroamérica
  const resta = (f, n) => dia(Date.parse(f + "T12:00:00Z") - n * 864e5);
  const ok = (f) => typeof f === "string" && /^\d{4}-\d{2}-\d{2}$/.test(f) && !isNaN(Date.parse(f + "T12:00:00Z"));
  const bita = by.bita && Array.isArray(by.bita.list) ? by.bita.list : [];
  const ult = bita.filter((b) => b && b.hist && ok(b.f)).map((b) => b.f).sort().pop();
  let d = ult ? resta(ult, 1) : "";
  if (!d) {
    const C = by.cuentas && Array.isArray(by.cuentas.list) ? by.cuentas.list : [];
    const efe = (c) => !!c.sys || /efectivo/i.test(String(c.tipo || ""));
    d = C.filter((c) => c && !efe(c) && ok(c.fecha)).map((c) => c.fecha).sort()[0] || resta(hoy, 60);
  }
  const lim = resta(hoy, 120);
  return d < lim ? lim : d > hoy ? hoy : d;
}
// Límites: hasta HIST_MAX mensajes por llamada y 4500 caracteres por mensaje; la función «alerta» además pone un tope de 3000 por hora,
// aparte del de las alertas de siempre (120 por hora), para que traer el historial nunca frene a las alertas nuevas.
