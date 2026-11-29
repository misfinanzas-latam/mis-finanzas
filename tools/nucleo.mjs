// Genera supabase/functions/avisos/nucleo.js a partir de www/index.html: la MISMA lectura y unión de
// alertas del banco que usa la app (parseAlerta, makePend, pendAdd…), para que el aviso del servidor
// diga exactamente lo que después verá la app. Uso: node tools/nucleo.mjs  (necesita: npm i acorn acorn-walk)
import fs from "node:fs";
import path from "node:path";
import * as acorn from "acorn";
import * as walk from "acorn-walk";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const html = fs.readFileSync(path.join(ROOT, "www/index.html"), "utf8");
const src = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).reduce((a, b) => (b.length > a.length ? b : a), "");
const ast = acorn.parse(src, { ecmaVersion: "latest", sourceType: "script" });

const RAICES = ["parseAlerta", "makePend", "sinDinero", "pendAdd", "dirP", "trfPendT", "pataTrf"];
// lo que en el servidor no existe o no debe hacer nada (pantalla, guardado, avisos en la app)
const CUÑAS = new Set(["R", "S", "todayStr", "toast", "render", "saveMeta", "writeDoc", "isDemo", "saveLocal", "col", "colE", "fmt", "priv", "trfDeItem", "$", "document", "window", "navigator", "localStorage", "location", "parseTicket", "v", "cxSave"]);

// la app va dentro de un bloque { … } para no ensuciar el ámbito global
const cuerpoApp = ast.body.length === 1 && ast.body[0].type === "BlockStatement" ? ast.body[0].body : ast.body;
const top = new Map();
for (const n of cuerpoApp) {
  if (n.type === "FunctionDeclaration" && n.id) top.set(n.id.name, { start: n.start, code: src.slice(n.start, n.end), node: n });
  else if (n.type === "VariableDeclaration")
    for (const d of n.declarations) if (d.id.type === "Identifier") top.set(d.id.name, { start: d.start, code: `${n.kind} ${src.slice(d.start, d.end)};`, node: d });
}
const usados = (node) => { const s = new Set(); walk.full(node, (x) => { if (x.type === "Identifier") s.add(x.name); }); return s; };
const incl = new Map(), cola = [...RAICES];
while (cola.length) {
  const k = cola.shift();
  if (incl.has(k) || CUÑAS.has(k)) continue;
  const t = top.get(k);
  if (!t) throw new Error("No encontré " + k + " en index.html");
  incl.set(k, t);
  for (const u of usados(t.node)) if (top.has(u) && !incl.has(u) && !CUÑAS.has(u)) cola.push(u);
}
const cuerpo = [...incl.values()].sort((a, b) => a.start - b.start).map((t) => t.code).join("\n");
const out = `// GENERADO por tools/nucleo.mjs desde www/index.html — no editar a mano.
// Funciones: ${[...incl.keys()].sort().join(", ")}
let R = { cuentas: [], items: [], pend: [], cfg: {}, reglas: [] }, S = R, HOY = "";
const todayStr = () => HOY, priv = false, col = null, colE = null, isDemo = () => true;
const toast = () => {}, render = () => {}, saveMeta = () => {}, writeDoc = () => {}, saveLocal = () => {};
const parseTicket = () => ({}), v = () => "", cxSave = () => {}; // tickets y formularios: solo en la app
const fmt = (n) => "$" + Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// en el servidor no se toca nada: solo se dice que la otra mitad ya estaba anotada y que es una transferencia
function trfDeItem(x, p, D) { const sal = x.tipo === "gasto", a = sal ? x.cuenta : p.cuenta, b = sal ? p.cuenta : x.cuenta; return a && b && a !== b ? { id: "c" + x.id, tipo: "trf", clase: "propia", cuenta: a, cuenta2: b, monto: x.monto, fecha: x.fecha, hora: x.hora || p.hora, conv: 1 } : null; }
${cuerpo}
export function usar(D, hoy) { R = S = D; HOY = hoy; }
export { ${RAICES.join(", ")}, fmt };
`;
const dest = path.join(ROOT, "supabase/functions/avisos/nucleo.js");
fs.mkdirSync(path.dirname(dest), { recursive: true });
// las marcas combinantes (á → a + ´) se escriben como \uXXXX para que el archivo sea fácil de copiar y desplegar
fs.writeFileSync(dest, out.replace(/[\u0300-\u036f]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0")));
console.log("nucleo.js:", incl.size, "funciones →", [...incl.keys()].join(", "));
