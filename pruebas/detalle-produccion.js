// Detalle de producción de los cócteles: botón solo en cóctel, elaboraciones con casilla, Imprimir, Enviar archivo (PDF), WhatsApp y guardado.
const {chromium}=require('playwright');const N=require('./nube.js');const U='http://localhost:8765/index.html';
(async()=>{const b=await chromium.launch();let f=0;const ok=(c,t)=>{if(!c)f++;console.log((c?'✔':'✘ FALLO')+' '+t)};
const d=n=>{const x=new Date(Date.now()+n*864e5);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
const ID_COCTEL='1796200000002', ID_MENU='1796200000050';
N.DB.eventos.push({hotel_id:'h1',id:ID_COCTEL,nombre:'Almuerzo cóctel Navidad Bankinter',fecha:d(14),hora:'13:30',pax:28,tipo:'coctel',lugar:'Terraza',alergias_txt:'',alergenos_menu:[],
  platos:[{nombre:'Salmorejo con picada de jamón y huevo',cat:'F',alg:['huevo']},{nombre:'Mini búrguer Seda',cat:'C',alg:['gluten']},{nombre:'Pastela moruna',cat:'P',alg:[]},{nombre:'Plato sin tarea de serie',cat:'C',alg:[]}],
  infantil:null,factor_custom:1,precio_venta:0,notas:'',personal_ids:[],bebidas:{}});
N.DB.eventos.push({hotel_id:'h1',id:ID_MENU,nombre:'Boda de prueba',fecha:d(20),hora:'14:00',pax:60,tipo:'menu',lugar:'Salón',alergias_txt:'',alergenos_menu:[],
  platos:[{nombre:'Royal de foie con tostada de pan de cristal',cat:'F',alg:[]},{nombre:'Lubina a la plancha sobre guiso de sepia',cat:'P',alg:[]}],infantil:null,factor_custom:1,precio_venta:50,notas:'',personal_ids:[],bebidas:{}});
const A=await N.pagina(b,U);await A.waitForTimeout(500);
await A.evaluate(()=>{rolActual='admin';aplicarRol('admin');showTab('produccion')});await A.waitForTimeout(200);
const abrir=async id=>{await A.evaluate(id=>{ge('prod-sel').value=id;renderProd()},id);await A.waitForTimeout(150)};
const botonDet='#prod-cont button:has-text("Detalle de producción")';

// Solo en cóctel
await abrir(ID_MENU);ok(!(await A.$(botonDet)),'evento de menú: no sale «Detalle de producción» (sale la hoja)');
await abrir(ID_COCTEL);ok(await A.isVisible(botonDet),'cóctel: sale el botón «Detalle de producción»');

// Hoja: cabecera y una línea por plato con su tarea
await A.click(botonDet);await A.waitForTimeout(200);
ok(await A.isVisible('#dp-modal'),'al pulsar se abre la hoja');
let cab=await A.textContent('#dp-cont');
ok(/Almuerzo cóctel Navidad Bankinter/.test(cab)&&/13:30/.test(cab)&&/28 personas/.test(cab)&&/Terraza/.test(cab),'cabecera: nombre, fecha, hora, pax y lugar');
const items=()=>A.evaluate(()=>[...document.querySelectorAll('#dp-cont .dp-plato')].map(d=>[...d.querySelectorAll('.dp-it span')].map(x=>x.textContent)));
let it=await items();
ok(JSON.stringify(it[0])==='["Salmorejo","Jamón","Huevo picado"]','salmorejo: una elaboración debajo de otra ('+it[0].join(' / ')+')');
ok(JSON.stringify(it[1])==='["Queso","Búrguer","Salsa Bulls","Pan","Pedir pan"]','mini búrguer partido en elaboraciones');
ok(JSON.stringify(it[2])==='["Rellenar la pastela"]','pastela: una elaboración');
ok(it[3].length===0&&/Sin elaboraciones/.test(cab),'plato sin tarea de serie: sin elaboraciones');
ok(await A.$$eval('#dp-cont .dp-cab + .dp-plato input[type=checkbox]',x=>x.length)===3,'cada elaboración con su casilla');
ok(await A.isVisible('#dp-modal [data-dp="imprimir"]')&&await A.isVisible('#dp-modal [data-dp="archivo"]')&&await A.isVisible('#dp-modal [data-dp="whatsapp"]'),'botones: Imprimir, Enviar archivo y Enviar texto');

// Se guarda en el plato (la nube recibe el campo tarea)
await A.waitForTimeout(1200);
const enNube=(id)=>(N.DB.eventos.find(e=>String(e.id)===id)||{}).platos||[];
ok(enNube(ID_COCTEL)[0].tarea==='Salmorejo, jamón y huevo picado.','la tarea de serie se guarda en la nube al abrir');

// Marcar hecho: se tacha, se guarda en el plato y sigue marcado al reabrir
await A.click('#dp-cont .dp-cab + .dp-plato .dp-it:nth-of-type(3) input[type=checkbox]');await A.waitForTimeout(1500);
ok(JSON.stringify(enNube(ID_COCTEL)[0].hecho)==='["jamon"]','marcar «Jamón» hecho: se guarda en la nube');
await A.click('#dp-modal [data-dp="cerrar"]');await A.click(botonDet);await A.waitForTimeout(200);
ok(await A.$eval('#dp-cont .dp-cab + .dp-plato .dp-it:nth-of-type(3) input[type=checkbox]',x=>x.checked),'al volver a abrir sigue marcado');

// Cambiar elaboraciones (una por línea): se guarda y no pisa las demás
await A.evaluate(()=>{const t=document.querySelectorAll('#dp-cont .dp-tar')[2];t.value='Rellenar la pastela\nHornear 12 min\n';t.dispatchEvent(new Event('change',{bubbles:true}))});
await A.waitForTimeout(1500);
const pl=enNube(ID_COCTEL);
ok(JSON.stringify((pl[2].prod||[]).map(x=>x.t))==='["Rellenar la pastela","Hornear 12 min"]'&&pl[0].tarea==='Salmorejo, jamón y huevo picado.','cambiar elaboraciones: se guarda y el resto no cambia');
it=await items();ok(JSON.stringify(it[2])==='["Rellenar la pastela","Hornear 12 min"]','la pastela sale con sus dos elaboraciones');
ok(JSON.stringify(await A.evaluate(()=>_detalleItems({tarea:'Canelones fritos con masa de wonton, steak tartar, nieve de foie y salsa steak.'})))==='["Canelones fritos con masa de wonton","Steak tartar","Nieve de foie","Salsa steak"]','partir una tarea larga');

// Imprimir: A4 con marca, casillas y la marcada con ✓
await A.evaluate(()=>{window.print=()=>{}});await A.click('#dp-modal [data-dp="imprimir"]');await A.waitForTimeout(1700);
const pr=await A.evaluate(()=>document.getElementById('dp-print').innerText);
const cajas=await A.$$eval('#dp-print .dp-caja-v',x=>x.map(c=>c.textContent));
ok(/Detalle de producción/.test(pr)&&/Seda|Oído/.test(pr)&&/Hornear 12 min/.test(pr)&&/Huevo picado/.test(pr),'imprimir: cabecera, marca y elaboraciones');
ok(cajas.length===10&&cajas.filter(c=>c==='✓').length===1,'imprimir: una casilla por elaboración y la hecha con ✓');

// Enviar texto por WhatsApp
const txt=await A.evaluate(async()=>{let r='';navigator.share=async o=>{r=o.text};document.querySelector('#dp-modal [data-dp="whatsapp"]').click();await new Promise(z=>setTimeout(z,100));return r});
ok(/\*Detalle de producción · Almuerzo cóctel Navidad Bankinter\*/.test(txt)&&/\*Salmorejo con picada de jamón y huevo\*\n⬜ Salmorejo\n✅ Jamón\n⬜ Huevo picado/.test(txt),'WhatsApp: elaboraciones con casillas');

// Enviar archivo: PDF en segundo plano (jsPDF simulado: la CDN no se alcanza en las pruebas)
const pdf=await A.evaluate(async()=>{const textos=[];let rects=0;
  window.jspdf={jsPDF:function(){return{setFontSize(){},setTextColor(){},setFont(){},setLineWidth(){},setDrawColor(){},line(){},addPage(){},rect(){rects++},
    splitTextToSize:t=>[t],text:t=>{textos.push([].concat(t).join(' '))},output:()=>new Blob(['%PDF'],{type:'application/pdf'})}}};
  window.jspdf.jsPDF.API={};document.querySelector('#dp-modal [data-dp="archivo"]').click();await new Promise(z=>setTimeout(z,1500));
  return {textos,rects,cola:(document.body.innerText.match(/PDF listo[^\n]*/)||[''])[0]}});
ok(pdf.rects===10&&pdf.textos.includes('Huevo picado')&&pdf.textos.includes('Salmorejo con picada de jamón y huevo'),'archivo: PDF con casillas ('+pdf.rects+') y elaboraciones');
ok(/PDF listo/.test(pdf.cola),'archivo: sale «PDF listo» en segundo plano');
await A.evaluate(()=>detalleAbrir(1796200000002));await A.waitForTimeout(200);

// ══ Hoja de producción de un menú (las cantidades del evento) ══
const clic=sel=>A.evaluate(s=>document.querySelector(s).click(),sel);
const lim=a=>JSON.stringify((a||[]).map(x=>[x.t,x.q||'',x.c||'']));
await clic('#dp-modal [data-dp="cerrar"]');
await abrir(ID_MENU);
ok(await A.isVisible('#prod-cont button:has-text("Hoja de producción")'),'menú: sale el botón «Hoja de producción»');
await A.click('#prod-cont button:has-text("Hoja de producción")');await A.waitForTimeout(200);
const filas=()=>A.evaluate(()=>[...document.querySelectorAll('#dp-cont .dp-plato')].map(d=>({pl:d.querySelector('.dp-pl').textContent,it:[...d.querySelectorAll('.dp-it')].map(r=>r.querySelector('.dp-ck span').textContent+'='+(r.querySelector('.dp-q').value||r.querySelector('.dp-q').placeholder))})));
let fm=await filas();
ok(/Hoja de producción · menú/i.test(await A.textContent('#dp-cont'))&&/60 personas/.test(await A.textContent('#dp-cont')),'cabecera del menú');
ok(JSON.stringify(fm[0].it)==='["Royal de foie=60 ud","Tostada de pan de cristal=60 ud"]','royal: elementos con las unidades del evento ('+fm[0].it.join(' / ')+')');
ok(JSON.stringify(fm[1].it)==='["Lubina a la plancha=60 ud","Guiso de sepia=60 ud"]','lubina: elementos con las unidades del evento');
// Cantidad a mano: se guarda, se marca y sigue al volver a abrir
await A.evaluate(()=>{const q=document.querySelector('#dp-cont .dp-plato .dp-q');q.value='180 ud';q.dispatchEvent(new Event('change',{bubbles:true}))});await A.waitForTimeout(1500);
let pm=enNube(ID_MENU);
ok(lim(pm[0].prod)==='[["Royal de foie","","180 ud"],["Tostada de pan de cristal","",""]]','cantidad a mano: se guarda en el plato del evento');
await clic('#dp-modal [data-dp="cerrar"]');await A.click('#prod-cont button:has-text("Hoja de producción")');await A.waitForTimeout(200);
fm=await filas();ok(fm[0].it[0]==='Royal de foie=180 ud'&&fm[0].it[1]==='Tostada de pan de cristal=60 ud','al volver a abrir sigue la cantidad a mano');
// Si cambian las personas, lo automático cambia solo y lo puesto a mano se queda
await A.evaluate(id=>{const e=eventos.find(x=>String(x.id)===id);e.pax=57;saveEv(eventos)},ID_MENU);
await clic('#dp-modal [data-dp="cerrar"]');await A.click('#prod-cont button:has-text("Hoja de producción")');await A.waitForTimeout(200);
fm=await filas();ok(fm[0].it[0]==='Royal de foie=180 ud'&&fm[1].it[0]==='Lubina a la plancha=57 ud','pasa a 57 personas: lo automático sale 57');
// Imprimir el menú con las cantidades
await clic('#dp-modal [data-dp="imprimir"]');await A.waitForTimeout(1700);
const prm=await A.evaluate(()=>document.getElementById('dp-print').innerText);
ok(/Royal de foie\s*180 ud/.test(prm)&&/Guiso de sepia\s*57 ud/.test(prm)&&!/Cambiar elementos|Enviar/.test(prm),'imprimir el menú: cantidades y sin botones');
const txm=await A.evaluate(async()=>{let r='';navigator.share=async o=>{r=o.text};document.querySelector('#dp-modal [data-dp="whatsapp"]').click();await new Promise(z=>setTimeout(z,100));return r});
ok(/⬜ Royal de foie — 180 ud/.test(txm)&&/⬜ Guiso de sepia — 57 ud/.test(txm),'texto del menú con cantidades');
// Editar el evento (cambiar la hora) no borra la hoja
await clic('#dp-modal [data-dp="cerrar"]');
const tras=await A.evaluate(()=>{const v=[{nombre:'Royal de foie con tostada de pan de cristal',cat:'F',alg:[]}];platosConservar(eventos.find(e=>e.id===1796200000050).platos,v);return v[0].prod});
ok(tras&&tras[0].c==='180 ud','al editar el evento se conserva la hoja');

// ══ Hoja de producción de una plantilla (cantidad por persona) ══
await A.evaluate(()=>{plantillas.push({id:'plt-plata',nombre:'Menú Plata',color:'#999',factor:'menu',precio:70,desc:'',bodega:'',platos:[{cat:'F',nombre:'Royal de foie con tostada de pan de cristal',alg:[]},{cat:'P',nombre:'Lubina a la plancha sobre guiso de sepia',alg:[]}]});savePlt(plantillas);showTab('plantillas');renderPltGrid()});
await A.waitForTimeout(200);
ok(await A.isVisible('#plt-grid button[onclick*=plt-plata]'),'plantilla: sale el botón de la hoja');
await A.click('#plt-grid button[onclick*=plt-plata]');await A.waitForTimeout(200);
ok(/Menú Plata/.test(await A.textContent('#dp-cont'))&&/por persona/.test(await A.textContent('#dp-cont')),'hoja de la plantilla abierta');
await A.evaluate(()=>{const q=document.querySelector('#dp-cont .dp-plato .dp-q');q.value='3 ud';q.dispatchEvent(new Event('change',{bubbles:true}))});await A.waitForTimeout(1500);
const np=(N.DB.plantillas.find(p=>p.id==='plt-plata')||{}).platos||[];
ok(np[0]&&lim(np[0].prod)==='[["Royal de foie","3 ud",""],["Tostada de pan de cristal","",""]]','plantilla: «3 ud por persona» se guarda en la nube');
await clic('#dp-modal [data-dp="cerrar"]');
// Un evento nuevo con ese plato y sin hoja propia toma la de la plantilla: 3 × personas
await A.evaluate(()=>{eventos.push({id:1796200000060,nombre:'Cena Plata',fecha:'2026-12-25',hora:'21:00',pax:20,tipo:'menu',lugar:'Salón',alergias_txt:'',alergenos_menu:[],platos:[{nombre:'Royal de foie con tostada de pan de cristal',cat:'F',alg:[]}],infantil:null,factor_custom:1,precio_venta:0,notas:'',personal_ids:[],bebidas:{}});detalleAbrir(1796200000060)});
await A.waitForTimeout(200);fm=await filas();
ok(JSON.stringify(fm[0].it)==='["Royal de foie=60 ud","Tostada de pan de cristal=20 ud"]','evento con plato de la plantilla: 3 ud × 20 personas = 60 ('+fm[0].it.join(' / ')+')');
// Guardar la plantilla desde su formulario no borra la hoja
await clic('#dp-modal [data-dp="cerrar"]');
await A.evaluate(()=>{editarPlt('plt-plata');ge('plt-precio').value='72';guardarPlt()});await A.waitForTimeout(300);
ok(await A.evaluate(()=>{const p=plantillas.find(x=>x.id==='plt-plata');return p.precio===72&&p.platos[0].prod&&p.platos[0].prod[0].q==='3 ud'}),'editar la plantilla conserva su hoja');
// Rol sin permiso de plantillas (chef): ve la hoja pero no la cambia
await A.evaluate(()=>{_perfil={rol:'chef'};rolActual='chef';aplicarRol('chef');hojaPlantilla('plt-plata')});await A.waitForTimeout(200);
ok(!(await A.$('#dp-cont .dp-q'))&&/3 ud/.test(await A.textContent('#dp-cont')),'chef: ve la hoja de la plantilla sin poder cambiarla');
await A.evaluate(()=>{_perfil=null;rolActual='admin';aplicarRol('admin')});
// ══ Producción conjunta: suma las hojas de los eventos marcados ══
await clic('#dp-modal [data-dp="cerrar"]');
await A.evaluate(()=>{showTab('conjunta');buildConjunta(eventos.filter(e=>e.id===1796200000050||e.id===1796200000060))});await A.waitForTimeout(200);
ok(await A.isVisible('#conj-cont button:has-text("Hoja de producción")'),'conjunta: sale el botón «Hoja de producción»');
await A.click('#conj-cont button:has-text("Hoja de producción")');await A.waitForTimeout(200);
const cj=await A.evaluate(()=>[...document.querySelectorAll('#dp-cont .dp-plato')].map(d=>({pl:d.querySelector('.dp-pl').textContent,it:[...d.querySelectorAll('.dp-it')].map(r=>r.querySelector('.dp-ck span').textContent+'='+((r.querySelector('.dp-qv')||{}).textContent||''))})));
const cjt=await A.textContent('#dp-cont');
ok(/Producción conjunta · 2 eventos/.test(cjt)&&/77 personas/.test(cjt)&&/Cena Plata/.test(cjt),'conjunta: cabecera con los dos eventos y 77 personas');
ok(cj[0].pl==='Royal de foie con tostada de pan de cristal77 ud','conjunta: el plato repetido se suma (57 + 20 = 77 ud)');
ok(JSON.stringify(cj[0].it)==='["Royal de foie=240 ud","Tostada de pan de cristal=77 ud"]','conjunta: elementos sumados ('+cj[0].it.join(' / ')+')');
ok(JSON.stringify(cj[1].it)==='["Lubina a la plancha=57 ud","Guiso de sepia=57 ud"]','conjunta: el plato de un solo evento sale igual');
ok(!(await A.$('#dp-cont .dp-q'))&&!(await A.$('#dp-cont .dp-tar')),'conjunta: solo lectura (se cambia en cada evento)');
await A.click('#dp-cont .dp-plato input[type=checkbox]');await A.waitForTimeout(100);
await clic('#dp-modal [data-dp="cerrar"]');await A.click('#conj-cont button:has-text("Hoja de producción")');await A.waitForTimeout(200);
ok(await A.$eval('#dp-cont .dp-plato input[type=checkbox]',x=>x.checked),'conjunta: lo marcado sigue al volver a abrir');
await clic('#dp-modal [data-dp="imprimir"]');await A.waitForTimeout(1700);
const pcj=await A.evaluate(()=>document.getElementById('dp-print').innerText);
ok(/Royal de foie\s*240 ud/.test(pcj)&&/Cena Plata/.test(pcj),'conjunta: imprimir con las cantidades sumadas');
const tcj=await A.evaluate(async()=>{let r='';navigator.share=async o=>{r=o.text};document.querySelector('#dp-modal [data-dp="whatsapp"]').click();await new Promise(z=>setTimeout(z,100));return r});
ok(/✅ Royal de foie — 240 ud/.test(tcj),'conjunta: texto con lo marcado y las cantidades');
await clic('#dp-modal [data-dp="cerrar"]');await A.evaluate(()=>showTab('produccion'));

await A.evaluate(()=>detalleAbrir(1796200000002));await A.waitForTimeout(200);

// Cerrar
await clic('#dp-modal [data-dp="cerrar"]');ok(!(await A.isVisible('#dp-modal')),'cerrar la hoja');

// Sin errores y ancho de móvil
const sw=await A.evaluate(()=>document.documentElement.scrollWidth);
ok(!A.errs.length&&sw<=390,`sin errores (${A.errs.join(';')}) ancho ${sw}`);
console.log(f?f+' FALLOS':'TODO BIEN');await b.close()})();
