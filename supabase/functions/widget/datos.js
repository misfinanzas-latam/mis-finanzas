// Arma la respuesta del widget de saldos a partir de la foto que guardó la app.
// Solo devuelve lo necesario y limpia tipos, largos y colores, por si la foto viniera dañada.
const limpia = (x, n) => String(x ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n);
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
// Igual que la app: los avisos sin dinero (códigos, claves) no cuentan como alertas por revisar.
const sinDinero = (t) => {
  const l = norm(t);
  return !/\d/.test(l) || !/(\$|usd|us\$|dolar|monto|compra|pago|transfer|deposit|abono|retiro|cargo|debito|credito|consumo|envio|remesa)/.test(l) ||
    (/(codigo|clave|token|contrasena|otp|verificacion|pin)\b/.test(l) && !/(\$|usd|monto)\s*\d/.test(l));
};
export const claveOk = (k) => typeof k === "string" && /^[a-f0-9]{48}$/.test(k);
const color = (x) => (typeof x === "string" && /^#[0-9a-f]{6}$/i.test(x) ? x.toLowerCase() : null);
const par = (x) => (Array.isArray(x) && x.length === 2 && color(x[0]) && color(x[1]) ? [color(x[0]), color(x[1])] : null);
// Alertas que llegaron después de la última vez que se abrió la app (Siri y las pruebas de conexión no cuentan).
export const nuevas = (filas) => (Array.isArray(filas) ? filas : []).filter((r) => r && r.source !== "siri" && r.source !== "smsh" && !/^MF-CONEXION/.test(String(r.text || "")) && !sinDinero(r.text)).length;
export function respuesta(d, act, extra) {
  d = d && typeof d === "object" ? d : {};
  const cuentas = (Array.isArray(d.cuentas) ? d.cuentas.slice(0, 30) : []).map((c) => {
    c = c && typeof c === "object" ? c : {};
    const s = Number(c.s);
    return {
      n: limpia(c.n, 40) || "Cuenta",
      d: /^\d{4}$/.test(String(c.d ?? "")) ? String(c.d) : "",
      f: limpia(c.f, 24),
      s: Number.isFinite(s) ? Math.round(s * 100) / 100 : 0,
      t: ["ban", "tc", "efe"].includes(c.t) ? c.t : "ban",
      c: par(c.c),
    };
  });
  // «Mi dinero», colores de la app (fondo y texto) y la versión más nueva del código del widget
  const tot = Number(d.tot), tm = d.tema && typeof d.tema === "object" ? d.tema : {};
  const tema = color(tm.a) && color(tm.b) && color(tm.k) ? { a: color(tm.a), b: color(tm.b), k: color(tm.k) } : null;
  const a = Number.isInteger(d.rev) && d.rev > 0 ? d.rev : 0, b = Number.isInteger(extra) && extra > 0 ? extra : 0;
  return {
    ok: true, v: 1, act: typeof act === "string" && !isNaN(Date.parse(act)) ? act : null, rev: Math.min(999, a + b), cuentas,
    tot: Number.isFinite(tot) ? Math.round(tot * 100) / 100 : null, ft: limpia(d.ft, 24) || null, tema,
    sv: Number.isInteger(d.sv) && d.sv > 0 && d.sv < 100 ? d.sv : 1,
    // ojo del widget: montos ocultos en la pantalla, salvo que lo apagues en la app
    oc: !(d.oc === 0 || d.oc === false),
  };
}
