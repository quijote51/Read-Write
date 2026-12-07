/* ══════════════════════════════════════
   OÍDO COCINA · Hoja de producción (todos los eventos y plantillas) · en los cócteles, «Detalle de producción»
   Cada plato sale con sus elementos uno debajo de otro, con su cantidad y una casilla para marcar lo hecho.
   - Elementos: en el plato (`prod` = [{t, q, c}]): t texto, q cantidad por persona (de la plantilla), c cantidad
     puesta a mano en el evento. Mientras no se toca, salen de `tarea` (de antes), de la plantilla con el mismo plato,
     de la tarea de serie (cócteles) o del nombre del plato partido («… con …», «… sobre …»).
   - Cantidad en el evento: la puesta a mano; si no, q × unidades del plato (udsPlato); si no, las unidades del plato.
     Así, si cambian las personas del evento, cambia sola. En los cócteles, sin cantidad salvo que se ponga.
   - Hecho: en el plato (`hecho`, por texto) si el rol puede cambiar eventos; si no, solo en el aparato (`oido_detalle_hecho`).
   Botones: «Imprimir» (A4, con la marca del hotel), «Enviar archivo» (PDF en segundo plano con cola.js y jsPDF, como
   conjunta.js) y «Enviar texto» (WhatsApp, como hojas.js).
   Se abre desde Producción (detalleBoton, en renderProd), desde cada plantilla (hojaBotonPlt, en renderPltGrid) y desde
   la Producción conjunta (hojaConjuntaBoton, en conjunta.js): ahí suma los mismos platos y elementos de los eventos
   marcados (solo lectura; lo hecho, en el aparato por grupo de eventos).
   Usa del principal: eventos, plantillas, saveEv, savePlt, udsPlato, fmtFecha, TIPO_LABEL, hotelDatos, hLogo, puedeTabla.
   ══════════════════════════════════════ */
(function(){
const ge = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Nombre sin mayúsculas, tildes ni espacios sobrantes: así casan las variantes («Radiología» / «con»…)
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();

// Tarea de cada plato de cóctel (por nombre, sin importar tildes ni mayúsculas)
const TAREAS_TXT = [
  [['Tartar de salmón con mango y crema de aguacate'], 'Salmón picado, mango picado, crema de aguacate.'],
  [['Alga nori frita en panko con tartar de atún'], 'Alga nori y tartar de atún.'],
  [['Ensaladilla rusa de langostinos con huevo de codorniz'], 'Pedir huevos de codorniz.'],
  [['Canelón de wonton relleno de steak tartar y nieve de foie', 'Canelón de wonton con steak tartar y nieve de foie'], 'Canelones fritos con masa de wonton, steak tartar, nieve de foie y salsa steak.'],
  [['Mini cruasán relleno de pollo braseado y salsa César', 'Mini cruasán de pollo braseado y salsa César'], 'Cruasán, relleno de pollo, salsa César y queso rallado.'],
  [['Langostinos Robuchón'], 'Langostinos y salsa kimchi.'],
  [['Milanesa de croque monsieur con alioli de ajo asado'], 'Milanesa y alioli de ajo asado.'],
  [['Mini búrguer Seda'], 'Queso, búrguer, salsa Bulls, pan. Pedir pan.'],
  [['Mini cruasán relleno de carrillera de cerdo gratinado', 'Mini cruasán de carrillera de cerdo gratinado'], 'Cruasán, relleno de carrillera, queso rallado y salsa blanca.'],
  [['Vasito de arroz con leche y galleta Lotus'], 'Arroz con leche y galleta Lotus.'],
  [['Risotto de hongos y berberechos'], 'Arroz, fondo de risotto, queso rallado, caldo de pollo y berberechos.'],
  [['Blinis con queso de cabra y gota de pimiento rojo'], 'Blinis, queso de cabra y gota de pimiento rojo.'],
  [['Pastela moruna'], 'Rellenar la pastela.'],
  [['Croquetas de pollo y jamón ibérico'], 'Croquetas.'],
  [['Salmorejo con picada de jamón y huevo'], 'Salmorejo, jamón y huevo picado.'],
  [['Coleslaw con láminas de pulpo y pimentón de la Vera'], 'Coleslaw y pulpo.'],
  [['Bocaditos de lemon pie y merengue'], 'Crema de limón y merengue.'],
];
const TAREAS = {};
TAREAS_TXT.forEach(([nombres, txt]) => nombres.forEach(n => { TAREAS[norm(n)] = txt; }));
const tareaSerie = nombre => TAREAS[norm(nombre)] || '';
const mayus = t => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;

const evs = () => (typeof eventos !== 'undefined' && Array.isArray(eventos) ? eventos : []);
const plts = () => (typeof plantillas !== 'undefined' && Array.isArray(plantillas) ? plantillas : []);
const buscaEv = id => evs().find(e => String(e.id) === String(id));
const buscaPlt = id => plts().find(p => String(p.id) === String(id));
const puede = tabla => typeof puedeTabla !== 'function' || puedeTabla(tabla);
const esCoctel = ev => !!ev && ev.tipo === 'coctel';
const ff = f => typeof fmtFecha === 'function' ? fmtFecha(f) : f;
const tipoTxt = t => ({coctel: 'Cóctel', menu: 'Menú', desayuno: 'Desayuno'})[t] || String(t || '');

// ── Elementos de cada plato ──
// Un elemento es {t: texto, q: cantidad por persona (opcional), c: cantidad puesta a mano en el evento (opcional)}.
// Se guardan en el plato como `prod` en cuanto se cambia algo. Mientras no, salen de (por orden): la tarea escrita
// (`tarea`, de antes: una por línea o separadas por comas), la misma receta en una plantilla, la tarea de serie de los
// cócteles o, en los demás menús, el nombre del plato partido («Royal de foie con tostada…» → Royal de foie / Tostada…).
function partirTexto(t){
  const partes = String(t || '').includes('\n') ? String(t).split('\n') : String(t || '').split(/\.\s+|\.$|,\s*|\s+y\s+/);
  return partes.map(x => mayus(x.trim().replace(/\.$/, '').trim())).filter(Boolean);
}
function partirNombre(n){
  // «… con …», «… sobre …» y las comas separan; «y» solo si detrás va más de una palabra («azafrán y naranja» no se parte)
  const porY = t => t.split(/\s+y\s+/).reduce((acc, x, i) => { if(i && x.trim().split(/\s+/).length < 2) acc[acc.length - 1] += ' y ' + x; else acc.push(x); return acc; }, []);
  const out = [];
  String(n || '').split(/\s+(?:con|sobre|acompañad[oa]s? de)\s+/i).forEach(trozo => {
    trozo.split(/,\s*/).forEach(c => porY(c).forEach(x => { x = x.trim(); if(x) out.push(mayus(x)); }));
  });
  return out;
}
const limpiaItems = arr => (Array.isArray(arr) ? arr : []).filter(x => x && String(x.t || '').trim()).map(x => {
  const o = {t: String(x.t).trim()}; if(x.q) o.q = String(x.q).trim(); if(x.c !== undefined && x.c !== null && String(x.c).trim() !== '') o.c = String(x.c).trim(); return o;
});
function deplantilla(nombre){
  const k = norm(nombre);
  for(const pl of plts()) for(const p of (pl.platos || [])) if(norm(p.nombre) === k && Array.isArray(p.prod) && p.prod.length) return limpiaItems(p.prod).map(x => { delete x.c; return x; });
  return null;
}
// ev = evento (o null si es una plantilla)
function itemsBase(p, ev){
  if(!p) return [];
  if(Array.isArray(p.prod)) return limpiaItems(p.prod);
  if(typeof p.tarea === 'string') return partirTexto(p.tarea).map(t => ({t}));
  if(ev){ const d = deplantilla(p.nombre); if(d) return d; }
  if(tareaSerie(p.nombre)) return partirTexto(tareaSerie(p.nombre)).map(t => ({t}));
  if(ev && esCoctel(ev)) return [];
  return partirNombre(p.nombre).map(t => ({t}));
}
const unidades = (ev, p) => typeof udsPlato === 'function' ? udsPlato(ev, p) : (ev.pax || 0);
// Cantidad que sale en el evento: la puesta a mano; si no, la de la plantilla por persona × unidades del plato;
// si no hay, las unidades del plato (en los cócteles, sin cantidad).
function cantAuto(ev, p, it){
  const u = unidades(ev, p);
  if(it.q){
    const m = String(it.q).match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/);
    if(!m) return it.q;
    const n = Math.round(parseFloat(m[1].replace(',', '.')) * u * 10) / 10;
    return (String(n).replace('.', ',') + ' ' + (m[2] || 'ud')).trim();
  }
  return esCoctel(ev) ? '' : u + ' ud';
}
const cantDe = (ev, p, it) => ev ? (it.c !== undefined ? it.c : cantAuto(ev, p, it)) : (it.q || '');

// Lo hecho: en el plato (lo ven todos) si el rol puede cambiar eventos; si no, solo en este aparato
const LS_HECHO = 'oido_detalle_hecho';
const hechoLocal = () => { try{ return JSON.parse(localStorage.getItem(LS_HECHO) || '{}') || {}; }catch(e){ return {}; } };
function estaHecho(ev, i, t){
  if(!ev) return false;
  const p = (ev.platos || [])[i] || {}, k = norm(t);
  if(Array.isArray(p.hecho) && p.hecho.includes(k)) return true;
  const l = hechoLocal()[ev.id + '_' + i]; return Array.isArray(l) && l.includes(k);
}

// ── Lo abierto: un evento o una plantilla ──
let abierto = null;   // {tipo:'ev'|'plt'|'conj', id | ids}
const obj = () => !abierto ? null : abierto.tipo === 'ev' ? buscaEv(abierto.id) : abierto.tipo === 'conj' ? {conj: true, evs: abierto.ids.map(buscaEv).filter(Boolean)} : buscaPlt(abierto.id);
const evAbierto = () => abierto && abierto.tipo === 'ev' ? buscaEv(abierto.id) : null;
const puedeCambiar = () => puede(abierto && abierto.tipo === 'plt' ? 'plantillas' : 'eventos');
function guardar(){
  if(abierto.tipo === 'ev'){ if(typeof saveEv === 'function') saveEv(evs()); }
  else if(typeof savePlt === 'function') savePlt(plts());
}
function marcar(i, t, si){
  const ev = evAbierto(); const p = ev && (ev.platos || [])[i]; if(!p) return;
  const k = norm(t), pon = arr => { const s = new Set(Array.isArray(arr) ? arr : []); si ? s.add(k) : s.delete(k); return [...s]; };
  if(puede('eventos')){ p.hecho = pon(p.hecho); guardar(); }
  const l = hechoLocal(), c = ev.id + '_' + i; l[c] = pon(l[c]); if(!l[c].length) delete l[c];
  try{ localStorage.setItem(LS_HECHO, JSON.stringify(l)); }catch(e){}
}
// Pone en cada plato de cóctel su tarea de serie si aún no tiene nada (así queda guardada en la nube)
function completar(ev){
  let cambio = false;
  (ev.platos || []).forEach(p => {
    if(typeof p.tarea !== 'string' && !Array.isArray(p.prod) && tareaSerie(p.nombre)){ p.tarea = tareaSerie(p.nombre); cambio = true; }
  });
  if(cambio && typeof saveEv === 'function') saveEv(evs());
}

// Botón en Producción (cada evento) y en cada plantilla
window.detalleBoton = function(ev){
  if(!ev) return '';
  return `<div class="no-print" style="margin-bottom:10px"><button type="button" class="btn-print" onclick="detalleAbrir(${Number(ev.id)})"><i class="ti ti-list-check"></i> ${esCoctel(ev) ? 'Detalle de producción' : 'Hoja de producción'}</button></div>`;
};
window.hojaBotonPlt = p => `<button onclick="hojaPlantilla('${esc(p.id)}')" class="btn-sec" style="font-size:12px" aria-label="Hoja de producción" title="Hoja de producción"><i class="ti ti-list-check" aria-hidden="true"></i></button>`;

// ── Producción conjunta: varios eventos juntos; los mismos platos y elementos se suman ──
// Solo se lee (las cantidades se cambian en la hoja de cada evento). Lo hecho se guarda en el aparato, por grupo de eventos.
function sumaCant(lista){
  const v = lista.filter(x => x !== '' && x !== undefined && x !== null); if(!v.length) return '';
  const por = {}, raros = [];
  v.forEach(x => { const m = String(x).match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/); if(m){ const u = m[2].trim() || 'ud'; por[u] = (por[u] || 0) + parseFloat(m[1].replace(',', '.')); } else if(!raros.includes(x)) raros.push(x); });
  return Object.entries(por).map(([u, n]) => String(Math.round(n * 10) / 10).replace('.', ',') + ' ' + u).concat(raros).join(' + ');
}
const claveConj = () => 'conj:' + abierto.ids.map(String).sort().join(',');
function hechoConj(kp, t){ const l = hechoLocal()[claveConj() + '|' + kp]; return Array.isArray(l) && l.includes(norm(t)); }
function marcarConj(kp, t, si){
  const l = hechoLocal(), c = claveConj() + '|' + kp, s2 = new Set(Array.isArray(l[c]) ? l[c] : []);
  si ? s2.add(norm(t)) : s2.delete(norm(t)); l[c] = [...s2]; if(!l[c].length) delete l[c];
  try{ localStorage.setItem(LS_HECHO, JSON.stringify(l)); }catch(e){}
}
function datosConj(lista){
  const map = {}, orden = [];
  lista.forEach(ev => (ev.platos || []).forEach(p => {
    const k = norm(p.nombre); if(!k) return;
    if(!map[k]){ map[k] = {nombre: p.nombre, uds: 0, det: [], items: {}, ordenIt: []}; orden.push(k); }
    const m = map[k], u = unidades(ev, p); m.uds += u; m.det.push(ev.nombre + ': ' + u);
    itemsBase(p, ev).forEach(x => { const kk = norm(x.t); if(!m.items[kk]){ m.items[kk] = {t: x.t, cs: []}; m.ordenIt.push(kk); } m.items[kk].cs.push(cantDe(ev, p, x)); });
  }));
  const fechas = lista.map(e => e.fecha).filter(Boolean).sort(), pax = lista.reduce((n, e) => n + (e.pax || 0), 0);
  const rango = !fechas.length ? '' : fechas[0] === fechas[fechas.length - 1] ? ff(fechas[0]) : ff(fechas[0]) + ' - ' + ff(fechas[fechas.length - 1]);
  return {nombre: 'Producción conjunta · ' + lista.length + ' evento' + (lista.length === 1 ? '' : 's'), dep: 'Hoja de producción · conjunta', datos: [rango, pax + ' personas'].filter(Boolean), fecha: fechas[0] || '',
    eventos: lista.slice().sort((a, b) => ((a.fecha || '') + (a.hora || '')).localeCompare((b.fecha || '') + (b.hora || ''))).map(e => `${ff(e.fecha)}${e.hora ? ' ' + e.hora : ''} · ${e.nombre} · ${e.pax || 0} pax`),
    platos: orden.map(k => { const m = map[k]; return {k, nombre: m.nombre, uds: m.uds + ' ud', det: m.det.length > 1 ? m.det.join(' · ') : '', items: m.ordenIt.map(kk => ({t: m.items[kk].t, c: sumaCant(m.items[kk].cs), h: hechoConj(k, m.items[kk].t)}))}; })};
}
function pantallaConj(d){
  if(!d.platos.length) return cabConj(d) + '<p class="dp-vacio">Estos eventos no tienen platos.</p>';
  return cabConj(d) + '<p class="dp-ayu" style="margin:0 0 4px">Suma de las hojas de cada evento. Las cantidades se cambian en la hoja de cada evento (Producción).</p>' + d.platos.map(p => `<div class="dp-plato"><div class="dp-pl">${esc(p.nombre)}<span class="dp-uds">${esc(p.uds)}</span></div>${p.det ? `<div class="dp-det">${esc(p.det)}</div>` : ''}${p.items.length ? p.items.map(x => `<div class="dp-it"><label class="dp-ck"><input type="checkbox" data-dp-hc="${esc(p.k)}" data-dp-item="${esc(x.t)}"${x.h ? ' checked' : ''}><span>${esc(x.t)}</span></label>${x.c ? `<b class="dp-qv">${esc(x.c)}</b>` : ''}</div>`).join('') : '<div class="dp-sin">Sin elaboraciones escritas.</div>'}</div>`).join('');
}
function cabConj(d){ return `<div class="dp-cab"><div class="dp-dep">${esc(d.dep)}</div><div class="dp-ev">${esc(d.nombre)}</div><div class="dp-datos">${d.datos.map(x => `<span>${esc(x)}</span>`).join('')}</div>${(d.eventos || []).length ? `<div class="dp-evs">${d.eventos.map(esc).join('<br>')}</div>` : ''}</div>`; }
window.hojaConjunta = function(ids){
  const l = String(ids || '').split(',').filter(Boolean); if(!l.length) return;
  abrir({tipo: 'conj', ids: l});
};
window.hojaConjuntaBoton = lista => (lista && lista.length) ? `<button type="button" class="btn-print" onclick="hojaConjunta('${esc(lista.map(e => e.id).join(','))}')"><i class="ti ti-list-check"></i> Hoja de producción</button> ` : '';

// ── Lo que sale en la hoja (pantalla, impresión, archivo y WhatsApp salen de aquí) ──
function titulo(o){
  if(abierto.tipo === 'plt') return {dep: 'Hoja de producción · plantilla', datos: [tipoTxt(o.factor), 'Cantidades por persona']};
  return {dep: (esCoctel(o) ? 'Detalle de producción · ' : 'Hoja de producción · ') + tipoTxt(o.tipo).toLowerCase(), datos: [ff(o.fecha) + (o.hora ? ' · ' + o.hora : ''), (o.pax || 0) + ' personas', o.lugar || '']};
}
function cabecera(o){
  const tt = titulo(o);
  return `<div class="dp-cab"><div class="dp-dep">${esc(tt.dep)}</div><div class="dp-ev">${esc(o.nombre)}</div>
    <div class="dp-datos">${tt.datos.filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('')}</div></div>`;
}
function lineaEditor(it){ return it.t + (it.c !== undefined ? ' | ' + it.c : it.q ? ' | ' + it.q : ''); }
function filasPantalla(o){
  const platos = o.platos || [];
  if(!platos.length) return '<p class="dp-vacio">No tiene platos.</p>';
  const ev = abierto.tipo === 'ev' ? o : null, ed = puedeCambiar();
  return platos.map((p, i) => {
    const it = itemsBase(p, ev);
    const lista = it.length ? it.map((x, j) => {
      const cant = cantDe(ev, p, x), auto = ev ? cantAuto(ev, p, x) : '';
      const q = ed ? `<input class="dp-q" data-dp-q="${i}" data-dp-j="${j}" value="${esc(ev ? (x.c !== undefined ? x.c : '') : (x.q || ''))}" placeholder="${esc(ev ? auto : 'cant.')}" aria-label="Cantidad de ${esc(x.t)}" title="${ev ? 'Vacío = la del evento' : 'Por persona'}"${ev && x.c !== undefined ? ' data-mano="1"' : ''}>` : (cant ? `<b class="dp-qv">${esc(cant)}</b>` : '');
      const ck = ev ? `<input type="checkbox" data-dp-h="${i}" data-dp-item="${esc(x.t)}"${estaHecho(ev, i, x.t) ? ' checked' : ''}>` : '<span class="dp-cv"></span>';
      return `<div class="dp-it" data-dp-fila="${i}"><label class="dp-ck">${ck}<span>${esc(x.t)}</span></label>${q}</div>`;
    }).join('') : '<div class="dp-sin">Sin elaboraciones escritas.</div>';
    const uds = ev && !esCoctel(ev) ? `<span class="dp-uds">${unidades(ev, p)} ud</span>` : '';
    const editor = ed ? `<details class="dp-ed"><summary>Cambiar elementos</summary><textarea class="dp-tar" rows="${Math.max(3, it.length + 1)}" data-dp-i="${i}" aria-label="Elementos de ${esc(p.nombre)}" placeholder="Royal de foie | 3 ud">${esc(it.map(lineaEditor).join('\n'))}</textarea><div class="dp-ayu">Uno por línea. La cantidad detrás de «|» (${ev ? 'sin cantidad, sale la del evento' : 'por persona'}).</div></details>` : '';
    return `<div class="dp-plato"><div class="dp-pl">${esc(p.nombre)}${uds}</div>${lista}${editor}</div>`;
  }).join('');
}
function datosHoja(o){
  if(o.conj) return datosConj(o.evs);
  const ev = abierto.tipo === 'ev' ? o : null, tt = titulo(o);
  return {nombre: o.nombre, dep: tt.dep, datos: tt.datos.filter(Boolean), fecha: ev ? ev.fecha : '', conCasilla: true,
    platos: (o.platos || []).map((p, i) => ({nombre: p.nombre, uds: ev && !esCoctel(ev) ? unidades(ev, p) + ' ud' : '',
      items: itemsBase(p, ev).map(x => ({t: x.t, c: cantDe(ev, p, x), h: estaHecho(ev, i, x.t)}))}))};
}
function htmlImpresa(d){
  return cabConj(d) +
    d.platos.map(p => `<div class="dp-plato"><div class="dp-pl">${esc(p.nombre)}${p.uds ? `<span class="dp-uds">${esc(p.uds)}</span>` : ''}</div>${p.items.length ? p.items.map(x => `<div class="dp-it"><span class="dp-caja-v">${x.h ? '✓' : ''}</span><span class="dp-tx">${esc(x.t)}</span>${x.c ? `<b class="dp-qv">${esc(x.c)}</b>` : ''}</div>`).join('') : '<div class="dp-it">—</div>'}</div>`).join('');
}
function textoWhatsApp(d){
  const bloques = d.platos.map(p => `*${p.nombre}*${p.uds ? ' (' + p.uds + ')' : ''}\n` + (p.items.length ? p.items.map(x => `${x.h ? '✅' : '⬜'} ${x.t}${x.c ? ' — ' + x.c : ''}`).join('\n') : '(sin elaboraciones)'));
  return `*${d.dep.split(' · ')[0]} · ${d.nombre}*\n` + d.datos.join(' · ') + ((d.eventos || []).length ? '\n' + d.eventos.join('\n') : '') + '\n\n' + bloques.join('\n\n');
}

// ── Ventana de la hoja ──
function asegurarCss(){
  if(ge('dp-css')) return;
  const st = document.createElement('style'); st.id = 'dp-css'; st.textContent = CSS; document.head.appendChild(st);
}
// Pasa los elementos del plato a `prod` (la primera vez que se cambia algo) y los devuelve
function fijar(p, ev){ if(!Array.isArray(p.prod)) p.prod = itemsBase(p, ev); return p.prod; }
function montar(){
  if(ge('dp-modal')) return ge('dp-modal');
  const m = document.createElement('div'); m.id = 'dp-modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
  m.innerHTML = `<div class="dp-caja"><div class="dp-top"><b id="dp-tit">Hoja de producción</b><button type="button" class="dp-x" data-dp="cerrar" aria-label="Cerrar">×</button></div>
    <div class="dp-cont" id="dp-cont"></div>
    <div class="dp-acc no-print"><button type="button" class="btn-print" data-dp="imprimir"><i class="ti ti-printer"></i> Imprimir</button><button type="button" class="btn-print" data-dp="archivo" style="background:#1D9E75"><i class="ti ti-file-type-pdf"></i> Enviar archivo</button><button type="button" class="btn-print" data-dp="whatsapp" style="background:#1D9E75"><i class="ti ti-brand-whatsapp"></i> Enviar texto</button></div></div>`;
  document.body.appendChild(m);
  m.addEventListener('click', e => {
    if(e.target === m){ cerrar(); return; }
    const b = e.target.closest('[data-dp]'); if(!b) return;
    if(b.dataset.dp === 'cerrar') cerrar();
    else if(b.dataset.dp === 'imprimir') imprimir();
    else if(b.dataset.dp === 'archivo') enviarArchivo();
    else enviar();
  });
  m.addEventListener('change', e => {
    const o = obj(); if(!o) return;
    const ev = abierto.tipo === 'ev' ? o : null;
    const hc = e.target.closest('[data-dp-hc]');
    if(hc){ marcarConj(hc.dataset.dpHc, hc.dataset.dpItem, hc.checked); return; }
    if(abierto.tipo === 'conj') return;
    // Casilla de hecho / sin hacer
    const h = e.target.closest('[data-dp-h]');
    if(h){ marcar(Number(h.dataset.dpH), h.dataset.dpItem, h.checked); return; }
    if(!puedeCambiar()) return;
    // Cantidad a mano de un elemento (vacío = la del evento)
    const q = e.target.closest('[data-dp-q]');
    if(q){
      const p = (o.platos || [])[Number(q.dataset.dpQ)]; if(!p) return;
      const it = fijar(p, ev)[Number(q.dataset.dpJ)]; if(!it) return;
      const v = q.value.trim();
      if(ev){ if(v) it.c = v; else delete it.c; } else { if(v) it.q = v; else delete it.q; }
      guardar(); pintarCont(); return;
    }
    // Elementos: se guardan al salir del recuadro (así no se sube una letra cada vez)
    const t = e.target.closest('[data-dp-i]'); if(!t) return;
    const p = (o.platos || [])[Number(t.dataset.dpI)]; if(!p) return;
    const viejos = itemsBase(p, ev);
    p.prod = t.value.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
      const [tx, ...resto] = l.split('|'); const it = {t: mayus(tx.trim())}, cant = resto.join('|').trim();
      const v = viejos.find(x => norm(x.t) === norm(it.t)); if(v && v.q) it.q = v.q;
      if(cant){ if(ev) it.c = cant; else it.q = cant; }
      return it;
    }).filter(x => x.t);
    delete p.tarea;
    guardar(); pintarCont();
  });
  return m;
}
function pintarCont(){
  const o = obj(); if(!o) return;
  if(o.conj){ ge('dp-tit').textContent = 'Hoja de producción conjunta'; ge('dp-cont').innerHTML = pantallaConj(datosConj(o.evs)); return; }
  ge('dp-tit').textContent = abierto.tipo === 'ev' && esCoctel(o) ? 'Detalle de producción' : 'Hoja de producción';
  ge('dp-cont').innerHTML = cabecera(o) + filasPantalla(o);
}
function abrir(a){
  asegurarCss(); abierto = a;
  const m = montar(); pintarCont(); m.style.display = 'flex';
  const x = m.querySelector('.dp-x'); if(x) x.focus();
}
window.detalleAbrir = function(id){
  const ev = buscaEv(id); if(!ev) return;
  if(esCoctel(ev)) completar(ev);
  abrir({tipo: 'ev', id: ev.id});
};
window.hojaPlantilla = function(id){ const p = buscaPlt(id); if(p) abrir({tipo: 'plt', id: p.id}); };
function cerrar(){ const m = ge('dp-modal'); if(m) m.style.display = 'none'; abierto = null; }

function imprimir(){
  const o = obj(); if(!o) return;
  const d = typeof hotelDatos === 'function' ? hotelDatos() : {};
  let z = ge('dp-print'); if(!z){ z = document.createElement('div'); z.id = 'dp-print'; document.body.appendChild(z); }
  z.innerHTML = `<div class="dp-ph">${typeof hLogo === 'function' ? hLogo(32) + ' ' : ''}${esc(d.nombre || 'Oído Cocina')}${d.ciudad ? ' · ' + esc(d.ciudad) : ''} · impreso el ${new Date().toLocaleString('es-ES')}</div>` + htmlImpresa(datosHoja(o));
  const st = document.createElement('style'); st.id = 'dp-page'; st.textContent = '@page{size:A4;margin:14mm}'; document.head.appendChild(st);
  document.body.classList.add('dp-imprimiendo');
  const fin = () => { document.body.classList.remove('dp-imprimiendo'); const s = ge('dp-page'); if(s) s.remove(); window.removeEventListener('afterprint', fin); };
  window.addEventListener('afterprint', fin); window.print(); setTimeout(fin, 1500);
}

async function enviar(){
  const o = obj(); if(!o) return;
  const txt = textoWhatsApp(datosHoja(o));
  try{ if(navigator.share){ await navigator.share({text: txt}); return; } }catch(e){ if(e && e.name === 'AbortError') return; }
  window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank', 'noopener');
}

// ── Enviar como archivo (PDF en segundo plano con cola.js, como la Producción conjunta) ──
let cargando = null;
const cargar = src => new Promise((ok, mal) => { const e = document.createElement('script'); e.src = src; e.onload = ok; e.onerror = () => mal(new Error('sin conexión')); document.head.appendChild(e); });
function libPdf(){
  if(window.jspdf && window.jspdf.jsPDF) return Promise.resolve();
  return cargando = cargando || cargar('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js').catch(e => { cargando = null; throw e; });
}
async function crearPdf(u, progreso, ceder){
  progreso(10, 'Preparando el creador de PDF…'); await libPdf(); progreso(50, 'Armando la hoja…'); await ceder();
  const doc = new window.jspdf.jsPDF({orientation: 'portrait', unit: 'mm', format: 'a4'});
  const h = typeof hotelDatos === 'function' ? hotelDatos() : {};
  const X = 14, ANCHO = 182, ALTO = 283, DER = X + ANCHO;
  doc.setFontSize(8); doc.setTextColor(110); doc.text([h.nombre, h.ciudad].filter(Boolean).join(' · ') || 'Oído Cocina', X, 12); doc.setTextColor(0);
  doc.setFontSize(9); doc.text(u.dep.toUpperCase(), X, 19);
  doc.setFontSize(16); doc.setFont(undefined, 'bold'); const tit = doc.splitTextToSize(u.nombre, ANCHO); doc.text(tit, X, 26); doc.setFont(undefined, 'normal');
  let y = 26 + tit.length * 6.5;
  doc.setFontSize(10); doc.text(u.datos.join('   ·   '), X, y);
  if((u.eventos || []).length){ doc.setFontSize(9); u.eventos.forEach(l => { const t = doc.splitTextToSize(l, ANCHO); y += 4.6; doc.text(t, X, y); y += (t.length - 1) * 4.2; }); }
  y += 3; doc.setLineWidth(0.6); doc.line(X, y, DER, y); y += 8;
  const salto = n => { if(y + n > ALTO){ doc.addPage(); y = 18; } };
  u.platos.forEach(p => {
    doc.setFontSize(11.5); doc.setFont(undefined, 'bold');
    const nom = doc.splitTextToSize(p.nombre, ANCHO - 30); salto(nom.length * 5 + 7); doc.text(nom, X, y);
    if(p.uds) doc.text(p.uds, DER, y, {align: 'right'});
    y += nom.length * 5 + 1.5;
    doc.setFont(undefined, 'normal'); doc.setFontSize(11);
    if(!p.items.length){ doc.setTextColor(120); doc.text('—', X + 2, y + 3); doc.setTextColor(0); y += 7; }
    p.items.forEach(it => {
      const lin = doc.splitTextToSize(it.t, ANCHO - 45); salto(lin.length * 5 + 2);
      doc.setLineWidth(0.35); doc.rect(X + 1, y, 4.5, 4.5);
      if(it.h){ doc.setLineWidth(0.6); doc.line(X + 1.8, y + 2.4, X + 3, y + 3.7); doc.line(X + 3, y + 3.7, X + 5, y + 0.9); }
      doc.text(lin, X + 9, y + 3.6);
      if(it.c){ doc.setFont(undefined, 'bold'); doc.text(it.c, DER, y + 3.6, {align: 'right'}); doc.setFont(undefined, 'normal'); }
      y += lin.length * 5 + 2;
    });
    y += 3; doc.setDrawColor(190); doc.setLineWidth(0.2); doc.line(X, y - 2, DER, y - 2); doc.setDrawColor(0); y += 3;
  });
  progreso(95, 'Guardando el archivo…');
  const limpio = String(u.nombre || 'hoja').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  return {blob: doc.output('blob'), nom: 'produccion-' + limpio + (u.fecha ? '-' + u.fecha : '') + '.pdf', titulo: u.dep.split(' · ')[0] + ' · ' + u.nombre};
}
const puedeCompartir = r => { try{ return !!(navigator.canShare && navigator.canShare({files: [new File([r.blob], r.nom, {type: 'application/pdf'})]})); }catch(e){ return false; } };
async function compartir(r){
  try{ await navigator.share({files: [new File([r.blob], r.nom, {type: 'application/pdf'})], title: r.titulo}); return 'Enviado desde el menú del móvil.'; }
  catch(e){ if(e && e.name === 'AbortError') return 'Envío cancelado. Puedes volver a pulsar «Enviar».'; return descargar(r); }
}
function descargar(r){
  const a = document.createElement('a'); a.href = URL.createObjectURL(r.blob); a.download = r.nom; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  return 'PDF descargado: ' + r.nom + '. Ya puedes enviarlo por WhatsApp.';
}
function enviarArchivo(){
  const o = obj(); if(!o) return;
  const u = datosHoja(o);
  const ERR = 'No se ha podido crear el archivo. Comprueba la conexión (la primera vez se descarga el creador de PDF) o usa «Imprimir» → «Guardar como PDF».';
  if(typeof window.colaTarea !== 'function'){ crearPdf(u, () => {}, () => Promise.resolve()).then(async r => alert(puedeCompartir(r) ? await compartir(r) : descargar(r))).catch(() => alert(ERR)); return; }
  cerrar();
  window.colaTarea({titulo: u.dep.split(' · ')[0] + ' · ' + u.nombre,
    ejecutar: (progreso, ceder) => crearPdf(u, progreso, ceder),
    listo: r => ({texto: 'PDF listo · ' + Math.max(1, Math.round(r.blob.size / 1024)) + ' KB', acciones: [...(puedeCompartir(r) ? [{t: 'Enviar por WhatsApp…', primaria: true, fn: compartir}] : []), {t: 'Descargar', primaria: !puedeCompartir(r), fn: descargar}]}),
    alFallar: () => ERR});
}
// Para las pruebas
window._detalleItems = p => itemsBase(p, null).map(x => x.t);
window._detalleNombre = partirNombre;

const CSS = `#dp-modal{display:none;position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:1002;align-items:flex-start;justify-content:center;padding:12px;overflow:auto}
#dp-modal .dp-caja{background:var(--bg-primary);color:var(--text-primary);border-radius:var(--radius);width:100%;max-width:640px;margin:auto;padding:12px 14px;box-sizing:border-box}
.dp-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;font-size:14px}
.dp-x{background:none;border:none;cursor:pointer;font-size:22px;color:var(--text-secondary);padding:0 6px}
.dp-cab{border-bottom:2px solid var(--text-primary);padding-bottom:8px;margin-bottom:8px}.dp-dep{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--text-secondary)}
.dp-ev{font-size:18px;font-weight:700}.dp-datos{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:13px;color:var(--text-secondary);margin-top:2px}
.dp-plato{padding:8px 0 10px;border-bottom:.5px solid var(--border)}.dp-pl{font-weight:700;font-size:14px;margin-bottom:4px;display:flex;justify-content:space-between;gap:8px}
.dp-uds{flex:0 0 auto;font-size:13px;color:var(--text-secondary);font-weight:600}
.dp-it{display:flex;align-items:center;gap:8px;padding:3px 2px;font-size:14px}
.dp-ck{display:flex;align-items:flex-start;gap:10px;flex:1;min-width:0;padding:3px 0;cursor:pointer}.dp-ck input{width:22px;height:22px;flex:0 0 22px;margin:0;accent-color:#1D9E75}
.dp-ck input:checked+span{text-decoration:line-through;color:var(--text-secondary)}.dp-cv{width:18px;height:18px;flex:0 0 18px;border:1.5px solid var(--border-md);border-radius:3px}
.dp-q{width:92px!important;flex:0 0 92px;text-align:right;padding:5px 7px!important;font-size:13px!important}.dp-q[data-mano]{border-color:var(--gold)!important;font-weight:600}.dp-q::placeholder{color:var(--text-primary);opacity:.8}
.dp-qv{flex:0 0 auto;font-size:13px}.dp-evs{font-size:12px;color:var(--text-secondary);margin-top:4px;line-height:1.5}.dp-det{font-size:11px;color:var(--text-secondary);margin:-2px 0 2px}
.dp-sin{font-size:13px;color:var(--text-secondary);padding:4px 2px}
.dp-ed{margin-top:4px;font-size:12px}.dp-ed summary{cursor:pointer;color:var(--text-secondary)}.dp-ayu{font-size:11px;color:var(--text-secondary);margin-top:2px}
.dp-tar{width:100%;box-sizing:border-box;font:inherit;font-size:13px;padding:6px 8px;border:.5px solid var(--border);border-radius:var(--radius);background:var(--bg-secondary);color:var(--text-primary);resize:vertical;margin-top:4px}
.dp-vacio{color:var(--text-secondary);text-align:center;font-size:13px}
.dp-acc{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
#dp-print{display:none}
@media print{
  body.dp-imprimiendo>*:not(#dp-print){display:none!important}
  body.dp-imprimiendo #dp-print{display:block;color:#000;font:11pt/1.4 Arial,sans-serif}
  #dp-print .dp-ph{font-size:9pt;color:#555;margin-bottom:6px}#dp-print .dp-ev{font-size:18pt}#dp-print .dp-dep,#dp-print .dp-datos,#dp-print .dp-uds{color:#333}
  #dp-print .dp-cab{border-bottom:2px solid #000}
  #dp-print .dp-plato{border-bottom:1px solid #bbb;padding:6px 0 8px;break-inside:avoid}#dp-print .dp-pl{font-size:12pt}
  #dp-print .dp-it{display:flex;gap:8px;align-items:center;padding:3px 0;font-size:11pt}#dp-print .dp-tx{flex:1}#dp-print .dp-qv{font-size:11pt}
  #dp-print .dp-caja-v{display:inline-block;width:12pt;height:12pt;border:1.2px solid #000;text-align:center;line-height:12pt;font-size:10pt;flex:0 0 12pt}
}`;
})();
