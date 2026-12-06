/* ══════════════════════════════════════
   OÍDO COCINA · Detalle de producción de los cócteles
   Hoja de tareas por cóctel: cabecera (nombre, fecha, hora, pax, lugar) y una línea por plato con lo que hay que
   hacer (sin cantidades). La tarea de cada plato va en el propio plato (eventos.platos[i].tarea) y se guarda con
   la sincronización de eventos (tablas-nube.js): solo sube el plato que cambia.
   Cada plato lleva sus elaboraciones una debajo de otra con una casilla para marcar lo hecho (en el plato, `hecho`, si el
   rol puede cambiar eventos; si no, solo en el aparato, `oido_detalle_hecho`).
   Botones: «Imprimir» (A4, con la marca del hotel), «Enviar archivo» (PDF en segundo plano con cola.js y jsPDF, como
   conjunta.js) y «Enviar texto» (WhatsApp, como hojas.js).
   Se abre desde Producción, en cada evento de tipo cóctel (detalleBoton, en renderProd de index.html).
   Usa del principal: eventos, saveEv, fmtFecha, hotelDatos, hLogo, puedeTabla.
   ══════════════════════════════════════ */
(function(){
const ge = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Nombre sin mayúsculas, tildes ni espacios sobrantes: así casan las variantes («Radiología» / «con»…)
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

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
// Lo guardado en el plato manda; si nunca se ha guardado, la tarea de serie
const tareaDe = p => (p && typeof p.tarea === 'string') ? p.tarea : tareaSerie(p && p.nombre);

const evs = () => (typeof eventos !== 'undefined' && Array.isArray(eventos) ? eventos : []);
const buscaEv = id => evs().find(e => String(e.id) === String(id));
const puedeEditar = () => typeof puedeTabla !== 'function' || puedeTabla('eventos');
const esCoctel = ev => !!ev && ev.tipo === 'coctel';
const ff = f => typeof fmtFecha === 'function' ? fmtFecha(f) : f;

// Botón que se pone en Producción, debajo de la cabecera de cada cóctel
window.detalleBoton = function(ev){
  if(!esCoctel(ev)) return '';
  return `<div class="no-print" style="margin-bottom:10px"><button type="button" class="btn-print" onclick="detalleAbrir(${Number(ev.id)})"><i class="ti ti-list-check"></i> Detalle de producción</button></div>`;
};

// Pone en cada plato su tarea de serie si aún no tiene campo «tarea» (así queda guardada en la nube)
function completar(ev){
  let cambio = false;
  (ev.platos || []).forEach(p => {
    if(typeof p.tarea !== 'string' && tareaSerie(p.nombre)){ p.tarea = tareaSerie(p.nombre); cambio = true; }
  });
  if(cambio && typeof saveEv === 'function') saveEv(evs());
}

// ── Elaboraciones de cada plato: una por línea, cada una con su casilla ──
// La tarea se guarda como texto: si tiene saltos de línea, una elaboración por línea; si no (las de serie y las
// escritas antes), se parte por puntos, comas e « y »: «Salmorejo, jamón y huevo picado.» → Salmorejo / Jamón / Huevo picado.
const mayus = t => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
function itemsDe(p){
  const t = tareaDe(p) || '';
  const partes = t.includes('\n') ? t.split('\n') : t.split(/\.\s+|\.$|,\s*|\s+y\s+/);
  return partes.map(x => mayus(x.trim().replace(/\.$/, '').trim())).filter(Boolean);
}
// Lo hecho: en el plato (lo ven todos) si el rol puede cambiar eventos; si no, solo en este aparato
const LS_HECHO = 'oido_detalle_hecho';
const hechoLocal = () => { try{ return JSON.parse(localStorage.getItem(LS_HECHO) || '{}') || {}; }catch(e){ return {}; } };
function estaHecho(ev, i, item){
  const p = (ev.platos || [])[i] || {}, k = norm(item);
  if(Array.isArray(p.hecho) && p.hecho.includes(k)) return true;
  const l = hechoLocal()[ev.id + '_' + i]; return Array.isArray(l) && l.includes(k);
}
function marcar(ev, i, item, si){
  const p = (ev.platos || [])[i]; if(!p) return;
  const k = norm(item), pon = arr => { const s = new Set(Array.isArray(arr) ? arr : []); si ? s.add(k) : s.delete(k); return [...s]; };
  if(puedeEditar()){ p.hecho = pon(p.hecho); if(typeof saveEv === 'function') saveEv(evs()); }
  const l = hechoLocal(), c = ev.id + '_' + i; l[c] = pon(l[c]); if(!l[c].length) delete l[c];
  try{ localStorage.setItem(LS_HECHO, JSON.stringify(l)); }catch(e){}
}

// ── Lo que sale en la hoja (pantalla, impresión, archivo y WhatsApp salen de aquí) ──
function cabecera(ev){
  const pax = ev.pax || 0;
  return `<div class="dp-cab"><div class="dp-dep">Detalle de producción · cóctel</div><div class="dp-ev">${esc(ev.nombre)}</div>
    <div class="dp-datos"><span>${esc(ff(ev.fecha))}${ev.hora ? ' · ' + esc(ev.hora) : ''}</span><span>${pax} personas</span><span>${esc(ev.lugar || '')}</span></div></div>`;
}
function filasPantalla(ev){
  const platos = ev.platos || [];
  if(!platos.length) return '<p class="dp-vacio">Este cóctel no tiene platos.</p>';
  const ed = puedeEditar();
  return platos.map((p, i) => {
    const it = itemsDe(p);
    const lista = it.length ? it.map(x => `<label class="dp-it"><input type="checkbox" data-dp-h="${i}" data-dp-item="${esc(x)}"${estaHecho(ev, i, x) ? ' checked' : ''}><span>${esc(x)}</span></label>`).join('')
      : '<div class="dp-sin">Sin elaboraciones escritas.</div>';
    const editor = ed ? `<details class="dp-ed"><summary>Cambiar elaboraciones</summary><textarea class="dp-tar" rows="${Math.max(3, it.length + 1)}" data-dp-i="${i}" aria-label="Elaboraciones de ${esc(p.nombre)}" placeholder="Una por línea">${esc(it.join('\n'))}</textarea><div class="dp-ayu">Una elaboración por línea.</div></details>` : '';
    return `<div class="dp-plato"><div class="dp-pl">${esc(p.nombre)}</div>${lista}${editor}</div>`;
  }).join('');
}
function htmlImpresa(ev){
  const platos = ev.platos || [];
  return cabecera(ev) + platos.map((p, i) => {
    const it = itemsDe(p);
    return `<div class="dp-plato"><div class="dp-pl">${esc(p.nombre)}</div>${it.length ? it.map(x => `<div class="dp-it"><span class="dp-caja-v">${estaHecho(ev, i, x) ? '✓' : ''}</span>${esc(x)}</div>`).join('') : '<div class="dp-it">—</div>'}</div>`;
  }).join('');
}
function textoWhatsApp(ev){
  const bloques = (ev.platos || []).map((p, i) => {
    const it = itemsDe(p);
    return `*${p.nombre}*\n` + (it.length ? it.map(x => `${estaHecho(ev, i, x) ? '✅' : '⬜'} ${x}`).join('\n') : '(sin elaboraciones)');
  });
  return `*Detalle de producción · ${ev.nombre}*\n*Fecha:* ${ff(ev.fecha)}${ev.hora ? ' · ' + ev.hora : ''}\n*Personas:* ${ev.pax || 0}${ev.lugar ? '\n*Lugar:* ' + ev.lugar : ''}\n\n` + bloques.join('\n\n');
}

// ── Ventana de la hoja ──
let abierto = null;   // id del cóctel abierto
function asegurarCss(){
  if(ge('dp-css')) return;
  const st = document.createElement('style'); st.id = 'dp-css'; st.textContent = CSS; document.head.appendChild(st);
}
function montar(){
  if(ge('dp-modal')) return ge('dp-modal');
  const m = document.createElement('div'); m.id = 'dp-modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
  m.innerHTML = `<div class="dp-caja"><div class="dp-top"><b>Detalle de producción</b><button type="button" class="dp-x" data-dp="cerrar" aria-label="Cerrar">×</button></div>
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
    const ev = buscaEv(abierto); if(!ev) return;
    // Casilla de hecho / sin hacer
    const h = e.target.closest('[data-dp-h]');
    if(h){ marcar(ev, Number(h.dataset.dpH), h.dataset.dpItem, h.checked); return; }
    // Elaboraciones: se guardan al salir del recuadro (así no se sube una letra cada vez)
    const t = e.target.closest('[data-dp-i]'); if(!t || !puedeEditar()) return;
    const p = (ev.platos || [])[Number(t.dataset.dpI)];
    if(!p) return;
    p.tarea = t.value.split('\n').map(x => x.trim()).filter(Boolean).join('\n');
    if(typeof saveEv === 'function') saveEv(evs());
    pintarCont(ev);
  });
  return m;
}
function pintarCont(ev){
  ge('dp-cont').innerHTML = cabecera(ev) + filasPantalla(ev);
}
window.detalleAbrir = function(id){
  const ev = buscaEv(id); if(!esCoctel(ev)) return;
  asegurarCss();
  abierto = ev.id;
  completar(ev);
  const m = montar(); pintarCont(ev); m.style.display = 'flex';
  const x = m.querySelector('.dp-x'); if(x) x.focus();
};
function cerrar(){ const m = ge('dp-modal'); if(m) m.style.display = 'none'; abierto = null; }

function imprimir(){
  const ev = buscaEv(abierto); if(!ev) return;
  const d = typeof hotelDatos === 'function' ? hotelDatos() : {};
  let z = ge('dp-print'); if(!z){ z = document.createElement('div'); z.id = 'dp-print'; document.body.appendChild(z); }
  z.innerHTML = `<div class="dp-ph">${typeof hLogo === 'function' ? hLogo(32) + ' ' : ''}${esc(d.nombre || 'Oído Cocina')}${d.ciudad ? ' · ' + esc(d.ciudad) : ''} · impreso el ${new Date().toLocaleString('es-ES')}</div>` + htmlImpresa(ev);
  const st = document.createElement('style'); st.id = 'dp-page'; st.textContent = '@page{size:A4;margin:14mm}'; document.head.appendChild(st);
  document.body.classList.add('dp-imprimiendo');
  const fin = () => { document.body.classList.remove('dp-imprimiendo'); const s = ge('dp-page'); if(s) s.remove(); window.removeEventListener('afterprint', fin); };
  window.addEventListener('afterprint', fin); window.print(); setTimeout(fin, 1500);
}

async function enviar(){
  const ev = buscaEv(abierto); if(!ev) return;
  const txt = textoWhatsApp(ev);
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
// Copia de lo que va en el archivo (por si el evento cambia mientras se crea)
function datosPdf(ev){
  return {nombre: ev.nombre, fecha: ev.fecha, hora: ev.hora, pax: ev.pax || 0, lugar: ev.lugar || '',
    platos: (ev.platos || []).map((p, i) => ({nombre: p.nombre, items: itemsDe(p).map(x => ({t: x, h: estaHecho(ev, i, x)}))}))};
}
async function crearPdf(u, progreso, ceder){
  progreso(10, 'Preparando el creador de PDF…'); await libPdf(); progreso(50, 'Armando la hoja…'); await ceder();
  const doc = new window.jspdf.jsPDF({orientation: 'portrait', unit: 'mm', format: 'a4'});
  const h = typeof hotelDatos === 'function' ? hotelDatos() : {};
  const X = 14, ANCHO = 182, ALTO = 283;
  doc.setFontSize(8); doc.setTextColor(110); doc.text([h.nombre, h.ciudad].filter(Boolean).join(' · ') || 'Oído Cocina', X, 12); doc.setTextColor(0);
  doc.setFontSize(9); doc.text('DETALLE DE PRODUCCIÓN · CÓCTEL', X, 19);
  doc.setFontSize(16); doc.setFont(undefined, 'bold'); const tit = doc.splitTextToSize(u.nombre, ANCHO); doc.text(tit, X, 26); doc.setFont(undefined, 'normal');
  let y = 26 + tit.length * 6.5;
  doc.setFontSize(10); doc.text([ff(u.fecha) + (u.hora ? ' · ' + u.hora : ''), u.pax + ' personas', u.lugar].filter(Boolean).join('   ·   '), X, y);
  y += 3; doc.setLineWidth(0.6); doc.line(X, y, X + ANCHO, y); y += 8;
  const salto = n => { if(y + n > ALTO){ doc.addPage(); y = 18; } };
  u.platos.forEach(p => {
    doc.setFontSize(11.5); doc.setFont(undefined, 'bold');
    const nom = doc.splitTextToSize(p.nombre, ANCHO); salto(nom.length * 5 + 7); doc.text(nom, X, y); y += nom.length * 5 + 1.5;
    doc.setFont(undefined, 'normal'); doc.setFontSize(11);
    if(!p.items.length){ doc.setTextColor(120); doc.text('—', X + 2, y + 3); doc.setTextColor(0); y += 7; }
    p.items.forEach(it => {
      const lin = doc.splitTextToSize(it.t, ANCHO - 10); salto(lin.length * 5 + 2);
      doc.setLineWidth(0.35); doc.rect(X + 1, y, 4.5, 4.5);
      if(it.h){ doc.setLineWidth(0.6); doc.line(X + 1.8, y + 2.4, X + 3, y + 3.7); doc.line(X + 3, y + 3.7, X + 5, y + 0.9); }
      doc.text(lin, X + 9, y + 3.6); y += lin.length * 5 + 2;
    });
    y += 3; doc.setDrawColor(190); doc.setLineWidth(0.2); doc.line(X, y - 2, X + ANCHO, y - 2); doc.setDrawColor(0); y += 3;
  });
  progreso(95, 'Guardando el archivo…');
  const limpio = String(u.nombre || 'coctel').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  return {blob: doc.output('blob'), nom: 'detalle-produccion-' + limpio + '-' + u.fecha + '.pdf', titulo: 'Detalle de producción · ' + u.nombre};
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
  const ev = buscaEv(abierto); if(!ev) return;
  const u = datosPdf(ev);
  const ERR = 'No se ha podido crear el archivo. Comprueba la conexión (la primera vez se descarga el creador de PDF) o usa «Imprimir» → «Guardar como PDF».';
  if(typeof window.colaTarea !== 'function'){ crearPdf(u, () => {}, () => Promise.resolve()).then(async r => alert(puedeCompartir(r) ? await compartir(r) : descargar(r))).catch(() => alert(ERR)); return; }
  cerrar();
  window.colaTarea({titulo: 'Detalle de producción · ' + u.nombre,
    ejecutar: (progreso, ceder) => crearPdf(u, progreso, ceder),
    listo: r => ({texto: 'PDF listo · ' + Math.max(1, Math.round(r.blob.size / 1024)) + ' KB', acciones: [...(puedeCompartir(r) ? [{t: 'Enviar por WhatsApp…', primaria: true, fn: compartir}] : []), {t: 'Descargar', primaria: !puedeCompartir(r), fn: descargar}]}),
    alFallar: () => ERR});
}
// Para las pruebas
window._detalleItems = itemsDe;

const CSS = `#dp-modal{display:none;position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:1002;align-items:flex-start;justify-content:center;padding:12px;overflow:auto}
#dp-modal .dp-caja{background:var(--bg-primary);color:var(--text-primary);border-radius:var(--radius);width:100%;max-width:640px;margin:auto;padding:12px 14px;box-sizing:border-box}
.dp-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;font-size:14px}
.dp-x{background:none;border:none;cursor:pointer;font-size:22px;color:var(--text-secondary);padding:0 6px}
.dp-cab{border-bottom:2px solid var(--text-primary);padding-bottom:8px;margin-bottom:8px}.dp-dep{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--text-secondary)}
.dp-ev{font-size:18px;font-weight:700}.dp-datos{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:13px;color:var(--text-secondary);margin-top:2px}
.dp-plato{padding:8px 0 10px;border-bottom:.5px solid var(--border)}.dp-pl{font-weight:700;font-size:14px;margin-bottom:4px}
.dp-it{display:flex;align-items:flex-start;gap:10px;padding:6px 2px;font-size:14px;cursor:pointer}.dp-it input{width:22px;height:22px;flex:0 0 22px;margin:0;accent-color:#1D9E75}
.dp-it input:checked+span{text-decoration:line-through;color:var(--text-secondary)}.dp-sin{font-size:13px;color:var(--text-secondary);padding:4px 2px}
.dp-ed{margin-top:4px;font-size:12px}.dp-ed summary{cursor:pointer;color:var(--text-secondary)}.dp-ayu{font-size:11px;color:var(--text-secondary);margin-top:2px}
.dp-tar{width:100%;box-sizing:border-box;font:inherit;font-size:13px;padding:6px 8px;border:.5px solid var(--border);border-radius:var(--radius);background:var(--bg-secondary);color:var(--text-primary);resize:vertical;margin-top:4px}
.dp-vacio{color:var(--text-secondary);text-align:center;font-size:13px}
.dp-acc{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
#dp-print{display:none}
@media print{
  body.dp-imprimiendo>*:not(#dp-print){display:none!important}
  body.dp-imprimiendo #dp-print{display:block;color:#000;font:11pt/1.4 Arial,sans-serif}
  #dp-print .dp-ph{font-size:9pt;color:#555;margin-bottom:6px}#dp-print .dp-ev{font-size:18pt}
  #dp-print .dp-plato{border-bottom:1px solid #bbb;padding:6px 0 8px;break-inside:avoid}#dp-print .dp-pl{font-size:12pt}
  #dp-print .dp-it{display:flex;gap:8px;align-items:center;padding:3px 0;font-size:11pt}
  #dp-print .dp-caja-v{display:inline-block;width:12pt;height:12pt;border:1.2px solid #000;text-align:center;line-height:12pt;font-size:10pt;flex:0 0 12pt}
}`;
})();
