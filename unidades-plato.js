/* Unidades de cada plato, a mano.
   Por defecto cada plato sale con personas × factor del evento (igual para todos). Aquí se puede poner a mano
   las unidades de UN plato (royal 4, pastela 22…): se guarda en el plato como `uds`. Vacío = automático.
   Lo usan Producción, Pantalla de cocina, coste, pedidos, mensajes, hojas, conjunta y elaboraciones base.
   Usa del principal: eventos, getFactorEvento, saveEv, renderProd, renderPantallaCocina. */
(function(){
  'use strict';
  const auto = ev => Math.round((ev.pax || 0) * (typeof getFactorEvento === 'function' ? getFactorEvento(ev) : 1));
  const manual = p => { const v = p && p.uds; if(v === undefined || v === null || v === '') return null; const n = Math.round(Number(v)); return n >= 0 ? n : null; };
  window.udsAuto = auto;
  window.udsManual = manual;
  window.udsPlato = (ev, p) => { const m = manual(p); return m === null ? auto(ev) : m; };

  // Al editar un evento o una plantilla los platos se reconstruyen desde el texto: se conservan las unidades a mano,
  // los alérgenos ya puestos y la hoja de producción.
  window.platosConservar = (viejos, nuevos) => {
    (nuevos || []).forEach(n => {
      const o = (viejos || []).find(x => x && x.nombre === n.nombre && x.cat === n.cat); if(!o) return;
      if(manual(o) !== null) n.uds = o.uds;
      if((!n.alg || !n.alg.length) && o.alg && o.alg.length) n.alg = o.alg.slice();
      // Hoja de producción (detalle-produccion.js): elementos, cantidades y lo hecho
      ['prod', 'tarea', 'hecho'].forEach(k => { if(o[k] !== undefined && n[k] === undefined) n[k] = JSON.parse(JSON.stringify(o[k])); });
    });
    return nuevos;
  };

  window.udsEditar = (evId, i) => {
    const ev = (typeof eventos !== 'undefined' ? eventos : []).find(e => String(e.id) === String(evId)); const p = ev && ev.platos && ev.platos[i]; if(!p) return;
    const m = manual(p);
    const r = prompt(`${p.nombre}\nUnidades para ${ev.pax || 0} personas (automático: ${auto(ev)}).\nDéjalo vacío para volver al automático.`, m === null ? '' : String(m));
    if(r === null) return;
    const t = r.trim().replace(',', '.');
    if(t === '') delete p.uds;
    else { const n = Math.round(parseFloat(t)); if(!(n >= 0)){ alert('Pon un número (0 o más).'); return; } p.uds = n; }
    try{ saveEv(eventos); }catch(e){ console.warn('uds', e); }
    try{ renderProd(); }catch(e){}
    try{ if(document.getElementById('cocina-cont')) renderPantallaCocina(); }catch(e){}
  };
})();
