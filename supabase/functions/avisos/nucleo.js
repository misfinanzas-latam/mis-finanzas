// GENERADO por tools/nucleo.mjs desde www/index.html — no editar a mano.
// Funciones: D, KW, anotadoAntes, aprendeTarjeta, bancoTrf, canalTrf, cashAcc, casiMonto, catFor, ctaByNum, diasEntre, dirP, esEfe, esTuyo, esperado, genL, hMin, horaCerca, horasDe, isTC, isTrf, lgKey, lgOf, llegadas, lowN, makePend, mismoLugar, mismoMov, nid, norm, nrmL, num, opMs, pad, parseAlerta, pataTrf, pendAdd, pendTrf, pendUne, rawCorto, reenvio, refDistinta, sinDinero, srcTx, tplDe, trfAnotada, trfPendT, yaAnotado, yaTiene
let R = { cuentas: [], items: [], pend: [], cfg: {}, reglas: [] }, S = R, HOY = "";
const todayStr = () => HOY, priv = false, col = null, colE = null, isDemo = () => true;
const toast = () => {}, render = () => {}, saveMeta = () => {}, writeDoc = () => {}, saveLocal = () => {};
const parseTicket = () => ({}), v = () => "", cxSave = () => {}; // tickets y formularios: solo en la app
const fmt = (n) => "$" + Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// en el servidor no se toca nada: solo se dice que la otra mitad ya estaba anotada y que es una transferencia
function trfDeItem(x, p, D) { const sal = x.tipo === "gasto", a = sal ? x.cuenta : p.cuenta, b = sal ? p.cuenta : x.cuenta; return a && b && a !== b ? { id: "c" + x.id, tipo: "trf", clase: "propia", cuenta: a, cuenta2: b, monto: x.monto, fecha: x.fecha, hora: x.hora || p.hora, conv: 1 } : null; }
const isTC=c=>!!c&&/cr[eé]dito/i.test(c.tipo||"");
const pad=n=>String(n).padStart(2,"0");
const norm=s=>(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
const nid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const num=v=>{if(typeof v==="number")return isFinite(v)?v:0;const n=parseFloat(String(v??"").replace(/[$,\s]/g,""));return isFinite(n)?n:0};
let D=null;
function rawCorto(t,n){return String(t||"").replace(/\r/g,"").replace(/[ \t\u00a0]+/g," ").replace(/ *\n\s*/g,"\n").trim().slice(0,n||1200)}
const isTrf=x=>!!x&&x.tipo==="ajuste"&&/^(Transferencia|Traslado|Retiro|Pago de tarjeta) (a|desde) /.test(x.lugar||"");
const cashAcc=()=>S.cuentas.find(c=>c.sys);
const KW=[["Supermercado",/selectos|walmart|despensa|pricesmart|price smart|la colonia|supermercado|super |minisuper|tienda/],["Combustible",/\bpuma\b|texaco|\buno\b|shell|gasolin|combustible|diesel|gasolinera/],["Restaurantes y comida",/pollo|campero|pizza|burger|mcdonald|wendy|starbucks|\bcafe\b|restaurante|pupuser|subway|kfc|papa john|jimmy john|taco|wok|comedor|panaderia|biggest|denny/],["Salud y farmacia",/farmacia|hospital|clinica|laboratorio|medic|optica|drogueria/],["Transporte",/uber|indrive|taxi|parqueo|parking|peaje|estacionamiento/],["Servicios (luz, agua, tel.)",/caess|delsur|\baes\b|\banda\b|claro|tigo|movistar|digicel|internet|energia electrica/],["Hogar",/ferreter|freund|vidri|\bepa\b|hardware|hogar/],["Ropa y cuidado personal",/siman|carrion|ropa|zapat|payless|salon|barber|cosmet/],["Entretenimiento",/cinemark|cinepolis|\bcine\b|netflix|spotify/],["Educación",/colegio|escuela|universidad|libreria|papeleria/]];
const lowN=t=>t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
function parseAlerta(raw,today){
  const t=String(raw||"").replace(/\r/g,"").replace(/[ \t]+/g," ").trim();
  const low=t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  const num=s=>{s=String(s).replace(/\s/g,"");const m=s.match(/^(\d{1,3}(?:[.,]\d{3})+|\d+)([.,]\d{1,2})?$/);if(!m)return NaN;let ent=m[1].replace(/[.,]/g,""),dec=m[2]?m[2].slice(1):"0";return +(ent+"."+dec)};
  const AMT=/(?:us\s?\$|usd|\$|dolares)\s*([\d][\d.,\s]*\d(?:[.,]\d{2})?|\d)/gi;
  const out={monto:null,saldo:null,ult4:"",tipoNum:"",comercio:"",fecha:null,tipo:"gasto",medio:""};
  // saldo
  const ms=t.match(/(?:saldo(?:\s+disponible|\s+actual)?|disponible)\s*(?:es|de|:)?\s*(?:us\s?\$|usd|\$)\s*([\d][\d.,]*)/i)||t.match(/saldo(?:\s+disponible|\s+actual)?\s*(?:es|de|:)?\s*([\d][\d.,]*)/i);if(ms){const v=num(ms[1].replace(/[.,]$/,""));if(isFinite(v))out.saldo=v}
  // monto: preferir el que sigue a palabras clave
  const kw=/(monto|compra|consumo|cargo|valor|importe|total|por un|por|abono|deposito|retiro|transferencia|pago)\s*(?:de|por|:)?\s*(?:us\s?\$|usd|\$)\s*([\d][\d.,]*)/gi;
  let m,cands=[];while(m=kw.exec(t)){const pre=low.slice(Math.max(0,m.index-12),m.index);if(/saldo/.test(pre+m[0].toLowerCase()))continue;const v=num(m[2].replace(/[.,]$/,""));if(isFinite(v)&&v>0)cands.push(v)}
  if(!cands.length){while(m=AMT.exec(t)){const pre=low.slice(Math.max(0,m.index-25),m.index);if(/saldo|limite|disponible/.test(pre))continue;const v=num(m[1].replace(/[.,]$/,""));if(isFinite(v)&&v>0)cands.push(v)}}
  if(!cands.length){const ml=t.match(/\b(?:monto|importe|valor|total)(?: (?:de la |del )?(?:transacci[oó]n|operaci[oó]n|transferencia|compra|consumo|pago|retiro|dep[oó]sito))?[ \t]*:?\s*(\d{1,3}(?:,\d{3})+(?:\.\d{2})?|\d+(?:[.,]\d{2})?)(?![\d\/:])/i);if(ml){const v=num(ml[1]);if(isFinite(v)&&v>0)cands.push(v)}}
  if(cands.length)out.monto=cands[0];
  // tarjeta / cuenta (ultimos 4)
  const card=t.match(/(?:tarjeta|tarj\.?|t\.?c\.?|t\.?d\.?|card)[^\d\n]{0,45}?(?:[*xX#•·.\-\s]{1,}\d{0,4}[*xX#•·.\-\s]*)*?(?:terminad[oa] en|finalizad[oa] en|que termina en|con terminaci[oó]n|[*xX#•·]{2,}[\-\s]?|no\.?\s*|n[uú]mero\s*)\s*(\d{4})\b/i);
  const acct=t.match(/(?:cuenta|cta\.?)[^\d\n]{0,40}?(?:terminad[oa] en|finalizad[oa] en|[*xX#•·]{2,}[\-\s]?|no\.?\s*|n[uú]mero\s*)?[ \t]*(\d(?:[\d\-]{2,}\d)?)\b(?![\/.:]\d)/i);
  const ad=acct?acct[1].replace(/\D/g,""):"";
  if(card){out.ult4=card[1];out.tipoNum="tarjeta"}else if(ad.length>=4){out.ult4=ad.slice(-4);out.tipoNum="cuenta"}
  else{const g=t.match(/[*xX•]{2,}[\-\s]?(\d{4})\b/)||t.match(/(?:tarjeta|tarj\.?)\D{0,25}?\b(\d{4})\b(?![\/.,\-:]\d)/i);if(g){out.ult4=g[1];out.tipoNum="tarjeta"}}
  if(/credito/.test(low))out.medio="Crédito";else if(/debito/.test(low))out.medio="Débito";
  // comercio
  const STOP="(?:\\s+(?:el|del|por|con|fecha|monto|usd|us\\$|\\$|a las|hora|tarjeta|aprobad|realizad|autoriz)\\b|\\s*[\\n,;]|\\.\\s|$)";
  let c=t.match(new RegExp("(?:comercio|establecimiento|lugar|merchant|negocio)\\s*[:\\-]?\\s*(.{2,45}?)"+STOP,"i"));
  if(!c)c=t.match(new RegExp("\\ben\\s+(?!su\\b|tu\\b|la\\b|el\\b|cajero\\b|l[ií]nea\\b)([A-Z0-9ÁÉÍÓÚÑ][A-Za-z0-9ÁÉÍÓÚÑáéíóúñ &.'/*\\-]{2,45}?)"+STOP));
  if(c)out.comercio=c[1].replace(/[*]+/g," ").replace(/\s{2,}/g," ").trim().replace(/[.\-:]+$/,"");
  if(/cajero|atm|retiro/.test(low)&&!out.comercio)out.comercio="Retiro en cajero";
  // fecha
  const fm=t.match(/\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/)||null;
  if(fm){let d=+fm[1],mo=+fm[2],y=+fm[3];if(y<100)y+=2000;if(mo>=1&&mo<=12&&d>=1&&d<=31){const f=y+"-"+String(mo).padStart(2,"0")+"-"+String(d).padStart(2,"0");if(f<=today)out.fecha=f}}
  else{const fi=t.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);if(fi&&fi[0]<=today)out.fecha=fi[0]}
  // tipo: depósitos, abonos, transferencias y remesas que entran a la cuenta
  const DEP=/abono|abonamos|deposit|acredit|recibiste|recibio|has recibido|ha recibido|transferencia (recibida|entrante)|te enviaron|envio recibido|remesa|pago recibido|planilla|salario|sueldo|nomina|ingreso a (su|tu) cuenta|credito a (su|tu) cuenta|reembolso|devolucion/;
  const SAL=/compra|consumo|cargo a (su|tu)|debito a (su|tu)|retiro|pagaste|enviaste|transferiste|transferencia enviada|pago de servicio|pago a (su|tu) tarjeta/;
  if(DEP.test(low)&&!SAL.test(low)){out.tipo="ingreso";
    out.catI=/remesa|western union|moneygram|\bria\b|remitly|xoom/.test(low)?"Remesa":/planilla|salario|sueldo|nomina/.test(low)?"Salario":"Otros ingresos";
    const de=t.match(/(?:de parte de|remitente|ordenante|originador|enviad[oa] por|realizad[oa] por|\bde)\s*:?\s+([A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñ.&'\- ]{2,40}?)(?=\s+(?:a (?:su|tu)|en (?:su|tu)|por|el|con|usd|us\$|cuenta|fecha|hora|ref)\b|\s*\$|\s*[\n,;]|\.\s|\.?$)/);
    if(de&&!/^(su|tu|la|el|usd|us|banco|cuenta|transfer|deposito|depósito|abono)\b/i.test(de[1].trim()))out.comercio=de[1].trim().toLowerCase().replace(/(^|\s)\S/g,x=>x.toUpperCase());
    else if(/\ben\s+(su|tu)\b|cuenta/.test(low)&&out.comercio&&/^(su|tu)\b/i.test(out.comercio))out.comercio=""}
  // fecha y hora de la operación cuando el mensaje las etiqueta («Fecha y hora», «el día», «Hora»): mandan sobre cualquier otra
  {const fISO=x=>{let m=x.match(/^(\d{4})-(\d{2})-(\d{2})$/);if(m)return x;m=x.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);if(!m)return "";let d=+m[1],mo=+m[2],y=+m[3];if(y<100)y+=2000;return mo>=1&&mo<=12&&d>=1&&d<=31?y+"-"+pad(mo)+"-"+pad(d):""};
   const L=t.match(/(?:fecha\s*y\s*hora|fecha\s*\/\s*hora|fecha de (?:la )?(?:transacci[oó ]?n|operaci[oó ]?n)|el d[ií ]?a|fecha)\s*:?\s*(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}|\d{4}-\d{2}-\d{2})(?:[\s,]*(?:a las|hora:?)?\s*([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?\s*(a\.?\s?m\.?|p\.?\s?m\.?)?(?!\d))?/i);
   if(L){const f=fISO(L[1]);if(f&&f<=today)out.fecha=f;if(L[2]){let h=+L[2];const ap=(L[4]||"").toLowerCase().replace(/[\s.]/g,"");if(ap==="pm"&&h<12)h+=12;if(ap==="am"&&h===12)h=0;out.horaOp=pad(h)+":"+L[3]}}
   if(!out.horaOp){const H=t.match(/\bhora(?: de (?:la )?(?:transacci[oó ]?n|operaci[oó ]?n))?\s*:?\s*([01]?\d|2[0-3]):([0-5]\d)/i);if(H)out.horaOp=pad(+H[1])+":"+H[2]}
   const rf=t.match(/\b(?:n[uú ]?mero de referencia|no\.? de referencia|referencia|ref\.?|n[uú ]?mero de autorizaci[oó ]?n|autorizaci[oó ]?n)\s*(?:no\.?|n[uú]m\.?|#)?\s*:?\s*([A-Z0-9][A-Z0-9\-]{4,})/i);if(rf&&/\d{4}/.test(rf[1]))out.ref=rf[1].replace(/-/g,"")}
  // hora del aviso (para no confundir dos compras iguales del mismo día)
  {const hm=t.match(/\b([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?\s*(a\.?\s?m\.?|p\.?\s?m\.?)?(?!\d)/i);if(hm){let h=+hm[1];const ap=(hm[3]||"").toLowerCase().replace(/[\s.]/g,"");if(ap==="pm"&&h<12)h+=12;if(ap==="am"&&h===12)h=0;out.hora=pad(h)+":"+hm[2]}if(out.horaOp)out.hora=out.horaOp;delete out.horaOp}
  // clase del movimiento: transferencia (propia o a terceros), retiro, pago de tarjeta, servicio, comisión, préstamo, devolución, intereses…
  const NUMS=[],NPOS=[];{const re=/(?:[*xX•#·]{2,}[\-\s]?|(?:terminad[oa]|finalizad[oa]|que termina) en\s*|(?:cuenta|cta\.?|tarjeta|tarj\.?)[ \t]*(?:no\.?|n[uú]mero|#)?[ \t]*[*xX•#·\-]*[ \t]*)(\d{4,})\b(?![\/.:]\d)/gi;let q;while(q=re.exec(t)){const d=q[1].slice(-4);if(!NUMS.includes(d)){NUMS.push(d);NPOS.push(q.index)}}}
  const TRF=/transfer|transfiri|traslad|enviaste|envio de dinero|envio a |a terceros|\bach\b/,OUT=/enviaste|transferiste|has enviado|has transferido|enviada|realizaste|debito por transferencia|envio a /,INN=/recibiste|recibida|has recibido|te (transfirio|envio|enviaron|depositaron)|abono por transferencia|credito por transferencia|transferencia entrante|a tu favor|a su favor/;
  const NM="([A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñ.&'\\- ]{2,40}?)(?=\\s+(?:por|el|la|con|usd|us\\$|cuenta|cta|fecha|hora|ref|desde|en|a las|a (?:su|tu|la|el)|para)\\b|\\s*\\$|\\s*[\\n,;]|\\.\\s|\\.?$)";
  if(/revers|reverso|devolucion|reembolso|anulacion|anulada/.test(low)){out.clase="devolucion";out.tipo="ingreso";out.catI="Otros ingresos";if(!out.comercio)out.comercio="Devolución"}
  else if(/intereses? (ganados|abonados|devengados|a tu favor|a su favor|pagados a)/.test(low)){out.clase="interes";out.tipo="ingreso";out.catI="Otros ingresos";out.comercio="Intereses"}
  else if(/comision|cargo por (manejo|servicio|membresia|administracion|mantenimiento)|membresia|cuota de manejo/.test(low)&&!TRF.test(low)){out.clase="comision";out.tipo="gasto";out.cat="Tarjetas y préstamos";out.comercio="Comisión del banco"}
  else if(/pago (a|de|en) (su |tu )?tarjeta|pago de tc\b|pago tc\b|pago a tc\b|abono a (su |tu )?tarjeta|recibimos (su |tu )?pago/.test(low)){out.clase="pagotc";out.tipo="gasto";out.comercio="Pago de tarjeta"}
  else if(/cajero|\batm\b|retiro/.test(low)&&!/deposito|abono/.test(low)){out.clase="retiro";out.tipo="gasto";out.comercio="Retiro en cajero"}
  else if(TRF.test(low)){out.clase=INN.test(low)&&!OUT.test(low)?"recibida":"trf";
    const etq=out.clase==="trf"?"beneficiari[oa]|destinatari[oa]|a favor de|a nombre de":"ordenante|remitente|originador|de parte de|enviad[oa] por";
    const be=t.match(new RegExp("\\b(?:"+etq+")[ \\t]*:?[ \\t]*\\n?[ \\t*]*([^\\n|*]{2,60})","i"));
    let dm=null;if(be){const nm=be[1].split(/\s+(?:producto|banco|cuenta|monto|fecha|concepto|referencia|no\.?\s*ref)/i)[0].replace(/[.:;,\s]+$/,"").trim();if(/^[A-ZÁÉÍÓÚÑ]/.test(nm)&&!/\d/.test(nm)&&nm.length>=3)dm=[nm,nm]}
    if(!dm)dm=t.match(new RegExp("(?:beneficiario|destinatario|a favor de|a nombre de)\\s*:?\\s+"+NM))||(out.clase==="trf"?t.match(new RegExp("(?:enviaste|transferiste|enviado|transferido|transferencia|envio)[^\\n]{0,40}?\\s+a\\s+(?!(?:su|tu|la|el|cuenta|cta|las)\\b)"+NM)):t.match(new RegExp("(?:de parte de|remitente|ordenante|enviad[oa] por|realizad[oa] por|\\bde)\\s*:?\\s+(?!(?:su|tu|la|el|cuenta|cta)\\b)"+NM)));
    if(!dm&&out.clase==="trf")dm=t.match(new RegExp("\\s(?:a|para)\\s+(?!(?:su|tu|la|el|las|los|un|una|cuenta|cta|tarjeta)\\b)"+NM));
    if(dm)out.dest=dm[1].trim().replace(/\s+/g," ").toLowerCase().replace(/(^|\s)\S/g,x=>x.toUpperCase());
    if(out.clase==="recibida"){out.tipo="ingreso";out.catI=out.catI||"Otros ingresos";out.comercio=out.dest||out.comercio||"Transferencia recibida"}else{out.tipo="gasto";out.comercio=out.dest?"Transferencia a "+out.dest:"Transferencia enviada"}}
  else if(out.tipo!=="ingreso"&&/pago de servicio|colecturia|pago (de|a) (luz|agua|energia|telefono|internet|cable|celular)|\b(caess|delsur|deusem|clesa|anda|claro|tigo|digicel|movistar)\b/.test(low)){out.clase="servicio";out.cat="Servicios (luz, agua, tel.)"}
  else if(/pago (de|a) (su |tu )?(prestamo|credito)\b|cuota (de|del) (prestamo|credito)|abono a (su |tu )?(prestamo|credito)/.test(low)){out.clase="prestamo";out.tipo="gasto";out.cat="Tarjetas y préstamos";out.comercio=out.comercio||"Pago de préstamo"}
  else out.clase=out.tipo==="ingreso"?"deposito":"compra";
  // números en orden origen → destino
  const role=i=>{const w=low.slice(Math.max(0,NPOS[i]-40),NPOS[i]);return /\b(hacia|destino|beneficiari[oa]|destinatari[oa]|a favor de|a la cuenta|a tu cuenta|a su cuenta|a cuenta|a la tarjeta|a tu tarjeta|a su tarjeta|a la tc|a tu tc)[a-z\s.:*|]*$/.test(w)?"a":/\b(desde|origen|de la cuenta|de tu cuenta|de su cuenta|de cuenta|debitad[oa] de)[a-z\s.:*|]*$/.test(w)?"de":""};
  const NR=NUMS.map((d,i)=>role(i));
  if(NUMS.length>1&&(NR[0]==="a"||NR[1]==="de")){NUMS.reverse();NR.reverse()}
  out.nums=NUMS;
  // en una transferencia, la cuenta de la otra persona (destino de lo que envías, origen de lo que recibes) no es tuya
  if((out.clase==="trf"||out.clase==="recibida")&&out.ult4){const otro=out.tipo==="ingreso"?"de":"a",k=NUMS.indexOf(out.ult4);
    if(k>=0&&NR[k]===otro){const j=NR.indexOf(otro==="a"?"de":"a");if(j>=0){out.ult4=NUMS[j];out.tipoNum="cuenta"}else{out.ult4="";out.tipoNum=""}}}
  return out;
}
const ctaByNum=d=>d?S.cuentas.find(c=>c.num===d||(c.tarjetas||[]).some(t=>t.d===d)):null;
function catFor(com){const k=norm(com);if(!k)return "";const r=(S.reglas||[]).find(x=>x.k&&(k.includes(x.k)||x.k.includes(k)));if(r)return r.cat;
  const prev=S.items.slice().reverse().find(x=>x.tipo!=="ingreso"&&norm(x.lugar)===k);if(prev)return prev.cat;const kk=KW.find(([c,re])=>re.test(" "+lowN(com)+" "));return kk?kk[0]:""}
function makePend(text,source,rowId){
  if(source==="ticket"){const t=parseTicket(String(text||"")),cc=cashAcc();return{id:rowId?"p"+rowId:nid("p"),raw:rawCorto(text),source:"ticket",monto:t.total||0,saldo:null,ult4:"",tipoNum:"",medio:"Ticket",comercio:t.lugar||"",key:t.key||"",fecha:t.fecha||todayStr(),tipo:"gasto",cuenta:cc?cc.id:"",cat:t.cat||catFor(t.lugar)||"",ts:Date.now()}}
  const p=parseAlerta(text,todayStr()),c=ctaByNum(p.ult4);
  const pd={id:rowId?"p"+rowId:nid("p"),raw:rawCorto(text),source:source||"pegada",monto:p.monto,saldo:p.saldo,ult4:p.ult4,tipoNum:p.tipoNum,medio:p.medio,comercio:p.comercio,fecha:p.fecha||todayStr(),tipo:p.tipo,cuenta:c?c.id:"",cat:p.tipo==="ingreso"?(p.catI||"Otros ingresos"):(p.cat||catFor(p.comercio)||""),ts:Date.now(),clase:p.clase||"",dest:p.dest||"",cuenta2:"",alc:c?c.id:"",hora:p.hora||"",ref:p.ref||""};
  // ¿es dinero que se mueve entre tus propias cuentas (transferencia, retiro a efectivo, pago de tu tarjeta)?
  const own=(p.nums||[]).map(ctaByNum).filter(Boolean).filter((x,i,a)=>a.findIndex(y=>y.id===x.id)===i);
  if((p.clase==="trf"||p.clase==="recibida")&&own.length>=2){Object.assign(pd,{clase:"propia",tipo:"trf",cuenta:own[0].id,cuenta2:own[1].id,comercio:"Transferencia entre tus cuentas",cat:""})}
  else if(p.clase==="trf"){pd.clase="enviada";pd.cat="Transferencias a terceros"}
  else if(p.clase==="retiro"){const cc=cashAcc();Object.assign(pd,{tipo:"trf",cuenta:c?c.id:(own[0]||{}).id||"",cuenta2:cc?cc.id:"",cat:""})}
  else if(p.clase==="pagotc"){const tc=own.find(isTC)||(c&&isTC(c)?c:null),bk=own.find(x=>!isTC(x))||(c&&!isTC(c)?c:null),tcs=S.cuentas.filter(isTC);
    pd.cuenta=bk?bk.id:"";pd.cuenta2=tc?tc.id:tcs.length===1?tcs[0].id:"";if(pd.cuenta||pd.cuenta2){pd.tipo="trf";pd.cat=""}else pd.cat="Tarjetas y préstamos"}
  pd.lg=[lgKey(pd)];
  return pd;
}
const trfPendT=p=>p.clase==="retiro"?"Retiro en cajero":p.clase==="pagotc"?"Pago de tarjeta":"Transferencia entre tus cuentas";
const sinDinero=t=>{const l=norm(t||"");return !/\d/.test(l)||(!/(\$|usd|us\$|dolar|monto|compra|pago|transfer|deposit|abono|retiro|cargo|debito|credito|consumo|envio|remesa)/.test(l))||(/(codigo|clave|token|contrasena|otp|verificacion|pin)\b/.test(l)&&!/(\$|usd|monto)\s*\d/.test(l))};
const nrmL=s=>norm(s||"").replace(/[^a-z0-9]/g,"");
const mismoLugar=(a,b)=>{const x=nrmL(a),y=nrmL(b);if(!x||!y)return false;if(x===y||(x.length>3&&y.length>3&&(x.includes(y)||y.includes(x))))return true;
  const T=v=>norm(v).split(" ").filter(w=>w.length>2),A=T(a),B=T(b);if(A.length<2||B.length<2)return false;
  const eq=(x,y)=>x===y||(Math.min(x.length,y.length)>=4&&(x.includes(y)||y.includes(x))),n=A.filter(w=>B.some(z=>eq(w,z))).length;
  return n>=2&&n>=Math.min(A.length,B.length)*.6&&(B.some(z=>eq(A[0],z))||A.some(w=>eq(w,B[0])))};
const hMin=h=>{const m=/^(\d{1,2}):(\d{2})/.exec(h||"");return m?+m[1]*60+ +m[2]:null};
const genL=s=>!s||/^(comercio sin leer|deposito|transferencia (recibida|enviada|entre)|retiro en cajero|pago de tarjeta|comision del banco)/.test(norm(s));
const dirP=p=>p.tipo==="ingreso"?"in":p.tipo==="trf"?"trf":"out";
const canalTrf=/^(banca|bel\b|app\b|transfer|traslado|ach\b|t365|internet|movil|en linea|cuenta|ahorro|corriente|debito|credito|abono|deposito|envio)/;
const esTuyo=s=>{const T=String(R.cfg.nombre||"").split(/\s+/).map(nrmL).filter(x=>x.length>2),k=norm(s||"").split(/[^a-z0-9]+/);return T.length>0&&T.some(t=>k.includes(t))};
const bancoTrf=/^(banco|bac\b|cuscatlan|agricola|davivienda|promerica|hipotecario|industrial|atlantida|azul|fedecredito|credomatic|abank|cooperativa|caja de credito)/;
const pataTrf=p=>{if(p.tipo==="trf")return true;if(!["","compra","deposito","trf","enviada","recibida"].includes(p.clase||""))return false;
  const q0=p.dest||p.comercio||"",k=norm(q0),q=genL(q0)||canalTrf.test(k)||bancoTrf.test(k)?"":q0;return !q||esTuyo(q)};
const srcTx=s=>s==="sms"?"SMS":s==="gmail"||s==="correo"?"Correo":s==="pegada"?"Pegada":"Aviso";
const tplDe=t=>norm(String(t||"").split(/\n|\. /)[0]||"").replace(/\d+/g," ").split(" ").filter(w=>w.length>1).slice(0,4).join(" ");
const lgKey=p=>dirP(p)+":"+(p.source||"")+":"+tplDe(p.raw);
const lgOf=x=>x.lg||(x.source?[lgKey(x)]:[]);
const llegadas=x=>(x.tsL||[x.ts]).filter(t=>typeof t==="number");
const reenvio=(a,p)=>String(a.raw||"").includes(rawCorto(p.raw).slice(0,200))&&(p.source==="pegada"||llegadas(a).some(t=>Math.abs(t-(p.ts||0))<=10e3));
const yaTiene=(a,p)=>lgOf(a).includes(lgKey(p))&&!reenvio(a,p);
const opMs=p=>{const h=hMin(p.hora),tz=(R.cfg||{}).tzo;if(h==null||!p.fecha||typeof tz!=="number")return null;const [y,m,d]=p.fecha.split("-").map(Number);return Date.UTC(y,m-1,d,0,h)+tz*6e4};
const anotadoAntes=(x,p)=>{const o=opMs(p);return !!o&&!x.hora&&!esperado(x)&&typeof x.ts==="number"&&x.ts>1e12&&x.ts<o-30*6e4};
const horasDe=x=>(x.hs||[x.hora]).filter(Boolean);
const horaCerca=(a,p)=>{const hp=hMin(p.hora),H=horasDe(a).map(hMin).filter(h=>h!=null);return hp==null||!H.length||H.some(h=>Math.abs(h-hp)<=2)};
const refDistinta=(a,p)=>!!a.ref&&!!p.ref&&a.ref!==p.ref&&a.ref.length===p.ref.length&&/^\d+$/.test(a.ref)===/^\d+$/.test(p.ref);
function mismoMov(a,b,w){if(a.monto==null||b.monto==null||Math.abs(num(a.monto)-num(b.monto))>.005||(a.fecha||"")!==(b.fecha||""))return false;
  const ha=hMin(a.hora),hb=hMin(b.hora);if(ha!=null&&hb!=null)return Math.abs(ha-hb)<=(w||10);return !(a.ts&&b.ts&&Math.abs(a.ts-b.ts)>6*36e5)}
function esEfe(c){return !!c&&(!!c.sys||/efectivo/i.test(c.tipo||""))}
function aprendeTarjeta(d,cid,D){const c=D.cuentas.find(x=>x.id===cid);if(!c||!d||esEfe(c)||c.num===d||(c.tarjetas||[]).some(x=>x.d===d)||D.cuentas.some(x=>x.num===d||(x.tarjetas||[]).some(y=>y.d===d)))return;
  (c.tarjetas||(c.tarjetas=[])).push({d,tipo:isTC(c)?"Crédito":"Débito"});if(D===R&&S===R&&!isDemo())saveMeta("cuentas")}
function pendUne(a,b){a.lg=[...lgOf(a),...lgOf(b)];a.hs=[...new Set([...horasDe(a),...horasDe(b)])];a.tsL=[...llegadas(a),...llegadas(b)].slice(-12);a.dup=[...new Set([...(a.dup||[a.source]),...(b.dup||[b.source])])];a.ids=[...new Set([...(a.ids||[]),b.id,...(b.ids||[])])];
  ["saldo","hora","ult4","tipoNum","medio","cuenta","alc","cuenta2","dest","ref"].forEach(k=>{if((a[k]==null||a[k]==="")&&b[k]!=null&&b[k]!=="")a[k]=b[k]});
  if(genL(a.comercio)&&!genL(b.comercio))a.comercio=b.comercio;if(!a.cat&&b.cat)a.cat=b.cat;
  if(/^(enviada|recibida)$/.test(b.clase||"")&&/^(|compra|deposito)$/.test(a.clase||"")){a.clase=b.clase;if(b.cat)a.cat=b.cat}
  a.raw=(a.raw+"\n\n— También llegó por "+srcTx(b.source)+" —\n"+b.raw).slice(0,2400)}
function pendTrf(o,i,D){const A=D.cuentas.find(c=>c.id===o.cuenta),B=D.cuentas.find(c=>c.id===i.cuenta);if(!A||!B||A.id===B.id)return false;
  pendUne(o,i);Object.assign(o,{tipo:"trf",clase:"propia",cuenta:A.id,cuenta2:B.id,comercio:"Transferencia entre tus cuentas",cat:""});return true}
const esperado=x=>!!x&&x.tipo!=="ajuste"&&!!(x.fuente||x.fijo||x.venc||x.pla);
const diasEntre=(a,b)=>Math.round(Math.abs(Date.parse(a+"T12:00:00Z")-Date.parse(b+"T12:00:00Z"))/864e5);
const casiMonto=(x,p)=>{const dm=Math.abs(num(x.monto)-num(p.monto));return dm<=.005||(esperado(x)&&dm<=Math.max(.05,num(x.monto)*.005))};
function yaAnotado(p,D){const d=dirP(p);return D.items.find(x=>{if(!casiMonto(x,p)||(x.fecha!==p.fecha&&!(esperado(x)&&x.fecha&&p.fecha&&diasEntre(x.fecha,p.fecha)<=3)))return false;
    if((x.rids||[]).includes(p.id)||x.ref&&p.ref&&x.ref===p.ref)return true;
    if(refDistinta(x,p)||p.source!=="pegada"&&(x.lg||[]).includes(lgKey(p))||anotadoAntes(x,p))return false; // esa alerta ya trajo este movimiento, o lo anotaste antes de que pasara: es otro
    if(x.tipo==="ajuste"){if(!isTrf(x)||!horaCerca(x,p))return false;return d==="trf"?(x.cuenta===p.cuenta||x.cuenta===p.cuenta2):(!!p.cuenta&&x.cuenta===p.cuenta&&(d==="out"?x.aj<0:x.aj>0))}
    if(d==="trf"||(d==="in")!==(x.tipo==="ingreso"))return false;if(p.cuenta&&x.cuenta&&p.cuenta!==x.cuenta&&!(x.origen==="siri"&&mismoLugar(x.lugar,p.comercio)))return false;
    const hx=hMin(x.hora),hp=hMin(p.hora);if(hx!=null&&hp!=null){const dm=Math.abs(hx-hp),est=x.pataTrf||genL(p.comercio)||/^(enviada|recibida|trf|propia)$/.test(p.clase||"");
      return dm<=2||!est&&dm<=10&&(mismoLugar(x.lugar,p.comercio)||mismoLugar(x.com,p.comercio))}
    // anotado a mano o desde tus pagos esperados (sin hora): la misma cuenta, el mismo día y el mismo monto ya es lo mismo, aunque la alerta llegue horas después
    if(hx==null&&x.origen!=="alerta"&&!!p.cuenta&&x.cuenta===p.cuenta)return true;
    if(x.fecha!==p.fecha||x.ts&&p.ts&&Math.abs(x.ts-p.ts)>6*36e5)return false;
    return mismoLugar(x.lugar,p.comercio)||mismoLugar(x.com,p.comercio)||(x.origen==="alerta"&&!!p.cuenta&&x.cuenta===p.cuenta)})||null}
function pendAdd(p,D){D=D||S;const L=D.pend||(D.pend=[]);{const a=L.find(a=>a.id===p.id||(a.ids||[]).includes(p.id));if(a)return {k:"dup",t:a}}
  if(p.monto==null||p.source==="ticket"){L.push(p);return {k:"new",t:p}}
  const done=yaAnotado(p,D);if(done){if(!(done.rids||[]).includes(p.id)){done.lg=[...(done.lg||[]),lgKey(p)];done.rids=[...(done.rids||[]),p.id].slice(-12);if(done.origen==="alerta"||done.tipo==="ajuste"||done.conf==="alerta")writeDoc(done.id,done,D===R?1:0)}if(done.origen==="siri"&&p.cuenta&&done.cuenta!==p.cuenta&&D.cuentas.some(c=>c.id===p.cuenta)){done.cuenta=p.cuenta;if(p.hora)done.hora=p.hora;done.conf="alerta";writeDoc(done.id,done,D===R?1:0);return {k:"done",t:done}}
    if(done.tipo!=="ajuste"&&done.origen!=="alerta"&&done.origen!=="siri"&&done.conf!=="alerta"){const old={monto:done.monto,hora:done.hora,ref:done.ref,conf:done.conf};
      if(!done.hora&&p.hora)done.hora=p.hora;if(!done.ref&&p.ref)done.ref=p.ref;done.conf="alerta";const aj=Math.abs(num(done.monto)-num(p.monto))>.005;if(aj)done.monto=Math.round(num(p.monto)*100)/100;
      writeDoc(done.id,done,D===R?1:0);return {k:"done",t:done,conf:1,old,aj}}
    return {k:"done",t:done}}
  const dh=a=>{const x=hMin(a.hora),y=hMin(p.hora);return x==null||y==null?99:Math.abs(x-y)}; // primero el de la hora más cercana
  for(const a of L.filter(a=>a.source!=="ticket"&&mismoMov(a,p,20)&&!refDistinta(a,p)).sort((a,b)=>dh(a)-dh(b))){const da=dirP(a),dp=dirP(p);
    if(da===dp){if(a.ref&&p.ref&&a.ref===p.ref){pendUne(a,p);return {k:"dup",t:a}}
      // transferencias y avisos sin comercio no se reconocen por el nombre: tienen que traer la misma hora del banco
      const est=genL(a.comercio)&&genL(p.comercio)||[a,p].some(x=>/^(enviada|recibida|trf|propia)$/.test(x.clase||""));
      if(!mismoMov(a,p)||yaTiene(a,p)||est&&!horaCerca(a,p))continue;
      const ha=hMin(a.hora),hp=hMin(p.hora),minIgual=ha!=null&&hp!=null&&Math.abs(ha-hp)<=1;
      const tj=[a,p].find(x=>x.tipoNum==="tarjeta"&&x.ult4&&!x.cuenta),co=[a,p].find(x=>x!==tj&&x.cuenta),sinReg=!!tj&&!!co&&minIgual&&(tj.clase||"compra")==="compra";
      const accOk=a.cuenta&&p.cuenta?a.cuenta===p.cuenta&&(da!=="trf"||!a.cuenta2||!p.cuenta2||a.cuenta2===p.cuenta2):sinReg||!(a.ult4&&p.ult4&&a.ult4!==p.ult4);
      if(accOk&&(genL(a.comercio)||genL(p.comercio)||mismoLugar(a.comercio,p.comercio)||minIgual)){if(sinReg)aprendeTarjeta(tj.ult4,co.cuenta,D);pendUne(a,p);return {k:"dup",t:a}}}
    else if(da!=="trf"&&dp!=="trf"){const o=da==="out"?a:p,i=da==="out"?p:a;if(pataTrf(o)&&pataTrf(i)&&o.cuenta&&i.cuenta&&o.cuenta!==i.cuenta){
      if(o===a){if(pendTrf(a,p,D))return {k:"trf",t:a}}else{const c=Object.assign({},p);if(pendTrf(c,a,D)){Object.assign(a,c,{id:a.id});return {k:"trf",t:a}}}}}
    else{const t=da==="trf"?a:p,u=da==="trf"?p:a;if(yaTiene(t,u)||!horaCerca(t,u))continue; // la transferencia ya tiene esa parte, o es de otra hora: es otra
      if(pataTrf(u)&&u.cuenta&&(u.cuenta===t.cuenta||u.cuenta===t.cuenta2)){if(t===a)pendUne(a,p);else{const c=Object.assign({},p);pendUne(c,a);Object.assign(a,c,{id:a.id})}return {k:"dup",t:a}}}}
  const x=trfAnotada(p,D);if(x){const r=trfDeItem(x,p,D);if(r)return {k:"conv",t:r}}
  L.push(p);return {k:"new",t:p}}
function trfAnotada(p,D){const d=dirP(p);if(d==="trf"||!p.cuenta||!pataTrf(p)||!D.cuentas.some(c=>c.id===p.cuenta))return null;
  return D.items.find(x=>x.origen==="alerta"&&x.fecha===p.fecha&&x.tipo===(d==="in"?"gasto":"ingreso")&&x.cuenta&&x.cuenta!==p.cuenta&&Math.abs(num(x.monto)-num(p.monto))<=.005
    &&D.cuentas.some(c=>c.id===x.cuenta)&&(x.pataTrf||genL(x.lugar)||canalTrf.test(norm(x.lugar||"")))
    &&(()=>{const hx=hMin(x.hora),hp=hMin(p.hora);if(hx!=null&&hp!=null)return Math.abs(hx-hp)<=20;return !(x.ts&&p.ts&&Math.abs(x.ts-p.ts)>6*36e5)})())||null}
export function usar(D, hoy) { R = S = D; HOY = hoy; }
export { parseAlerta, makePend, sinDinero, pendAdd, dirP, trfPendT, pataTrf, fmt };
