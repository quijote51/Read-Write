/* ══════════════════════════════════════
   OÍDO COCINA · Detalle de producción de los cócteles
   Hoja de tareas por cóctel: cabecera (nombre, fecha, hora, pax, lugar) y una línea por plato con lo que hay que
   hacer (sin cantidades). La tarea de cada plato va en el propio plato (eventos.platos[i].tarea) y se guarda con
   la sincronización de eventos (tablas-nube.js): solo sube el plato que cambia.
   Dos botones: «Imprimir» (A4, con la marca del hotel) y «Enviar por WhatsApp» (texto compartido, como hojas.js).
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

// ── Lo que sale en la hoja (pantalla, impresión y WhatsApp salen de aquí) ──
function cabecera(ev){
  const pax = ev.pax || 0;
  return `<div class="dp-cab"><div class="dp-dep">Detalle de producción · cóctel</div><div class="dp-ev">${esc(ev.nombre)}</div>
    <div class="dp-datos"><span>${esc(ff(ev.fecha))}${ev.hora ? ' · ' + esc(ev.hora) : ''}</span><span>${pax} personas</span><span>${esc(ev.lugar || '')}</span></div></div>`;
}
function filasPantalla(ev){
  const platos = ev.platos || [];
  if(!platos.length) return '<p class="dp-vacio">Este cóctel no tiene platos.</p>';
  const ro = puedeEditar() ? '' : ' readonly';
  return `<table class="dp-tabla"><tbody>${platos.map((p, i) => `<tr><td class="dp-pl"><b>${esc(p.nombre)}</b></td><td><textarea class="dp-tar" rows="2" data-dp-i="${i}" aria-label="Tarea de ${esc(p.nombre)}"${ro}>${esc(tareaDe(p))}</textarea></td></tr>`).join('')}</tbody></table>`;
}
function htmlImpresa(ev){
  const platos = ev.platos || [];
  const filas = platos.map(p => `<tr><td class="dp-pl"><b>${esc(p.nombre)}</b></td><td>${esc(tareaDe(p)) || '—'}</td></tr>`).join('');
  return cabecera(ev) + `<table class="dp-tabla"><tbody>${filas}</tbody></table>`;
}
function textoWhatsApp(ev){
  const lineas = (ev.platos || []).map(p => `— *${p.nombre}*: ${tareaDe(p) || '(sin tarea)'}`);
  return `*Detalle de producción · ${ev.nombre}*\n*Fecha:* ${ff(ev.fecha)}${ev.hora ? ' · ' + ev.hora : ''}\n*Personas:* ${ev.pax || 0}${ev.lugar ? '\n*Lugar:* ' + ev.lugar : ''}\n\n` + lineas.join('\n');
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
    <div class="dp-acc no-print"><button type="button" class="btn-print" data-dp="imprimir"><i class="ti ti-printer"></i> Imprimir</button><button type="button" class="btn-print" data-dp="whatsapp" style="background:#1D9E75"><i class="ti ti-brand-whatsapp"></i> Enviar por WhatsApp</button></div></div>`;
  document.body.appendChild(m);
  m.addEventListener('click', e => {
    if(e.target === m){ cerrar(); return; }
    const b = e.target.closest('[data-dp]'); if(!b) return;
    if(b.dataset.dp === 'cerrar') cerrar();
    else if(b.dataset.dp === 'imprimir') imprimir();
    else enviar();
  });
  // Cada tarea se guarda al salir de la casilla (así no se sube una letra cada vez)
  m.addEventListener('change', e => {
    const t = e.target.closest('[data-dp-i]'); if(!t || !puedeEditar()) return;
    const ev = buscaEv(abierto); if(!ev) return;
    const p = (ev.platos || [])[Number(t.dataset.dpI)];
    if(!p) return;
    p.tarea = t.value;
    if(typeof saveEv === 'function') saveEv(evs());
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

const CSS = `#dp-modal{display:none;position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:1002;align-items:flex-start;justify-content:center;padding:12px;overflow:auto}
#dp-modal .dp-caja{background:var(--bg-primary);color:var(--text-primary);border-radius:var(--radius);width:100%;max-width:640px;margin:auto;padding:12px 14px;box-sizing:border-box}
.dp-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;font-size:14px}
.dp-x{background:none;border:none;cursor:pointer;font-size:22px;color:var(--text-secondary);padding:0 6px}
.dp-cab{border-bottom:2px solid var(--text-primary);padding-bottom:8px;margin-bottom:8px}.dp-dep{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--text-secondary)}
.dp-ev{font-size:18px;font-weight:700}.dp-datos{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:13px;color:var(--text-secondary);margin-top:2px}
.dp-tabla{width:100%;border-collapse:collapse;font-size:13px}.dp-tabla td{padding:6px 4px;border-bottom:.5px solid var(--border);vertical-align:top}
.dp-pl{width:38%}.dp-tar{width:100%;box-sizing:border-box;font:inherit;font-size:13px;padding:6px 8px;border:.5px solid var(--border);border-radius:var(--radius);background:var(--bg-secondary);color:var(--text-primary);resize:vertical}
.dp-vacio{color:var(--text-secondary);text-align:center;font-size:13px}
.dp-acc{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
#dp-print{display:none}
@media print{
  body.dp-imprimiendo>*:not(#dp-print){display:none!important}
  body.dp-imprimiendo #dp-print{display:block;color:#000;font:11pt/1.4 Arial,sans-serif}
  #dp-print .dp-ph{font-size:9pt;color:#555;margin-bottom:6px}#dp-print .dp-ev{font-size:18pt}
  #dp-print .dp-tabla td{border-bottom:1px solid #999;padding:5px 4px}#dp-print .dp-pl{width:34%}
}`;
})();
