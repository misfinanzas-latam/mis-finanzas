// Lógica pura de la conexión con Gmail (sin red ni base): firmar y leer el «state», decidir a dónde vuelve Google
// y si una sesión puede terminar la conexión. Se prueba aparte (pruebas: gmail_test.mjs).
const te = new TextEncoder();
export const b64u = (u) => btoa(String.fromCharCode(...u)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deB64u = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
export async function firma(t, clave) {
  const k = await crypto.subtle.importKey("raw", te.encode(clave), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(new Uint8Array(await crypto.subtle.sign("HMAC", k, te.encode(t))));
}
const igual = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
// El state dice qué cuenta pidió el permiso y hasta cuándo vale (15 min), firmado con la clave del servidor.
export async function nuevoState(u, clave, ahora = Date.now()) {
  const p = b64u(te.encode(JSON.stringify({ u, e: ahora + 15 * 60e3 })));
  return p + "." + (await firma(p, clave));
}
// → { u } si es válido; { error: "error" | "vencido" } si no
export async function leeState(state, clave, ahora = Date.now()) {
  const [p, s] = String(state || "").split(".");
  if (!p || !s || !igual(await firma(p, clave), s)) return { error: "error" };
  try {
    const o = JSON.parse(deB64u(p));
    if (!o || !o.u) return { error: "error" };
    if (!(o.e >= ahora)) return { error: "vencido" };
    return { u: String(o.u) };
  } catch (_e) { return { error: "error" }; }
}
// Vuelta de Google: aquí no se guarda nada. Se regresa a la app con el código en el fragmento (#), que no viaja a ningún
// servidor, y la app lo termina con su propia sesión.
export async function vuelta(q, clave, sitio, ahora = Date.now()) {
  if (q.get("error")) return sitio + "?gmail=cancelado";
  const code = q.get("code") || "", state = q.get("state") || "", r = await leeState(state, clave, ahora);
  if (r.error) return sitio + "?gmail=" + r.error;
  if (!code) return sitio + "?gmail=error";
  return sitio + "?gmail=fin#gm=" + encodeURIComponent(code) + "&st=" + encodeURIComponent(state);
}
// Terminar: el permiso se guarda solo si lo pidió la misma cuenta que tiene la sesión.
export async function puedeTerminar(state, sesionUid, clave, ahora = Date.now()) {
  const r = await leeState(state, clave, ahora);
  if (r.error) return r;
  if (r.u !== String(sesionUid || "")) return { error: "otra-cuenta" };
  return { u: r.u };
}
