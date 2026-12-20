// SMS del historial: los manda el atajo «Mis Finanzas Revisar SMS», que los busca en la app Mensajes (iOS 26.4 o posterior).
// Solo van a la auditoría de la app: no crean alertas por revisar ni avisos.
// Acepta un mensaje por llamada ({text, fecha}) o una lista ({mensajes: [{text, fecha} | "texto"]}).
// La fecha que da Mensajes va en la primera línea («MF-FECHA …»): la app la usa si el SMS no la trae escrita.
const CAMPOS = ["text", "texto", "mensaje", "message", "contenido", "content", "body", "cuerpo", "sms"];
const FECHAS = ["fecha", "date", "fecha_hora", "fechahora", "datetime", "enviado", "sent", "recibido", "hora"];
const LISTAS = ["mensajes", "messages", "lista", "items"];
export const HIST_MAX = 500;
const limpia = (s, n) => String(s ?? "").replace(/\r/g, "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ").trim().slice(0, n);
function uno(x) {
  if (x == null) return null;
  if (typeof x === "string" || typeof x === "number") return { text: limpia(x, 4500), fecha: "" };
  if (typeof x !== "object" || Array.isArray(x)) return null;
  const o = {};
  for (const [k, v] of Object.entries(x)) o[k.trim().toLowerCase()] = v;
  const t = CAMPOS.map((k) => o[k]).find((v) => typeof v === "string" && v.trim());
  const f = FECHAS.map((k) => o[k]).find((v) => v != null && typeof v !== "object" && String(v).trim());
  return t ? { text: limpia(t, 4500), fecha: limpia(f, 60).replace(/\s+/g, " ") } : null;
}
// o: el cuerpo (claves en minúsculas) · text: el texto ya leído del cuerpo · fecha: el campo fecha ya leído
export function histFilas(o, text, fecha) {
  const L = LISTAS.map((k) => o && o[k]).find(Array.isArray);
  const xs = (L ? L.map(uno) : [{ text: limpia(text, 4500), fecha: limpia(fecha, 60).replace(/\s+/g, " ") }]).filter((x) => x && x.text);
  return xs.slice(0, HIST_MAX).map((x) => (x.fecha ? "MF-FECHA " + x.fecha + "\n" : "") + x.text);
}
// Límites: hasta HIST_MAX mensajes por llamada y 4500 caracteres por mensaje; la función «alerta» además pone un tope de 3000 por hora,
// aparte del de las alertas de siempre (120 por hora), para que traer el historial nunca frene a las alertas nuevas.
