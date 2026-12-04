// Web Push mínimo (RFC 8291 aes128gcm + VAPID RFC 8292) con WebCrypto.
const te = new TextEncoder();
export const b64u = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const ub64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const cat = (...a: Uint8Array[]) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
async function hmac(key: Uint8Array, data: Uint8Array) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}
export async function encrypt(payload: Uint8Array, p256dh: string, auth: string) {
  const ua = ub64(p256dh), au = ub64(auth);
  const kp = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair;
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, kp.privateKey, 256));
  const prkKey = await hmac(au, shared);
  const ikm = (await hmac(prkKey, cat(te.encode("WebPush: info\0"), ua, asPub, new Uint8Array([1])))).slice(0, 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, cat(te.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, cat(te.encode("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);
  const k = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, k, cat(payload, new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]);
  return cat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}
export async function vapidAuth(endpoint: string, pub: string, priv: string, sub: string) {
  const P = ub64(pub);
  const jwk = { kty: "EC", crv: "P-256", d: priv, x: b64u(P.slice(1, 33)), y: b64u(P.slice(33, 65)), ext: true };
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const h = b64u(te.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const c = b64u(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, te.encode(h + "." + c)));
  return `vapid t=${h}.${c}.${b64u(sig)}, k=${pub}`;
}
// Manda un aviso y devuelve la respuesta del servicio (Apple, Google…): estado HTTP y, si falló, el motivo.
// Urgencia alta: Apple lo entrega al momento; con «normal» puede retrasarlo o no mostrarlo por la batería.
export async function sendPush(s: { endpoint: string; p256dh: string; auth: string }, data: unknown, pub: string, priv: string, ttl = 43200) {
  try {
    const body = await encrypt(te.encode(JSON.stringify(data)), s.p256dh, s.auth);
    const r = await fetch(s.endpoint, {
      method: "POST",
      headers: { "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: String(ttl), Urgency: "high", Authorization: await vapidAuth(s.endpoint, pub, priv, "mailto:soporte@misfinanzas.app") },
      body,
    });
    const motivo = r.status >= 300 ? (await r.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 200) : "";
    return { estado: r.status, motivo };
  } catch (e) {
    return { estado: 0, motivo: String((e as Error)?.message || e).slice(0, 200) };
  }
}
export const okPush = (n: number) => n >= 200 && n < 300;
// La llave privada debe corresponder a la pública con la que el teléfono se suscribió; si no, se rechaza todo aviso.
export async function llavesOk(pub: string, priv: string) {
  try {
    const P = ub64(pub);
    const jwk = { kty: "EC", crv: "P-256", d: priv, x: b64u(P.slice(1, 33)), y: b64u(P.slice(33, 65)), ext: true };
    const k = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
    const v = await crypto.subtle.importKey("raw", P, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    const m = te.encode("prueba"), sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k, m);
    return await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, v, sig, m);
  } catch (_e) {
    return false;
  }
}
// Tras mudar la app de dirección, el teléfono puede quedar suscrito en la dirección vieja (ya no muestra nada) y en la nueva.
// Si el usuario ya tiene suscripciones de la dirección actual, se usan solo esas; las viejas no se borran.
export const ORIGEN = "https://misfinanzas-latam.github.io";
export function vigentes<T extends { origen?: string | null }>(ss: T[]): T[] {
  const v = ss.filter((s) => s.origen === ORIGEN);
  return v.length ? v : ss;
}
