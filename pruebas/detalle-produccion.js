// Detalle de producción de los cócteles: botón solo en cóctel, elaboraciones con casilla, Imprimir, Enviar archivo (PDF), WhatsApp y guardado.
const {chromium}=require('playwright');const N=require('./nube.js');const U='http://localhost:8765/index.html';
(async()=>{const b=await chromium.launch();let f=0;const ok=(c,t)=>{if(!c)f++;console.log((c?'✔':'✘ FALLO')+' '+t)};
const d=n=>{const x=new Date(Date.now()+n*864e5);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
const ID_COCTEL='1796200000002', ID_MENU='1796200000050';
N.DB.eventos.push({hotel_id:'h1',id:ID_COCTEL,nombre:'Almuerzo cóctel Navidad Bankinter',fecha:d(14),hora:'13:30',pax:28,tipo:'coctel',lugar:'Terraza',alergias_txt:'',alergenos_menu:[],
  platos:[{nombre:'Salmorejo con picada de jamón y huevo',cat:'F',alg:['huevo']},{nombre:'Mini búrguer Seda',cat:'C',alg:['gluten']},{nombre:'Pastela moruna',cat:'P',alg:[]},{nombre:'Plato sin tarea de serie',cat:'C',alg:[]}],
  infantil:null,factor_custom:1,precio_venta:0,notas:'',personal_ids:[],bebidas:{}});
N.DB.eventos.push({hotel_id:'h1',id:ID_MENU,nombre:'Boda de prueba',fecha:d(20),hora:'14:00',pax:60,tipo:'menu',lugar:'Salón',alergias_txt:'',alergenos_menu:[],
  platos:[{nombre:'Pastela moruna',cat:'P',alg:[]}],infantil:null,factor_custom:1,precio_venta:50,notas:'',personal_ids:[],bebidas:{}});
const A=await N.pagina(b,U);await A.waitForTimeout(500);
await A.evaluate(()=>{rolActual='admin';aplicarRol('admin');showTab('produccion')});await A.waitForTimeout(200);
const abrir=async id=>{await A.evaluate(id=>{ge('prod-sel').value=id;renderProd()},id);await A.waitForTimeout(150)};
const botonDet='#prod-cont button:has-text("Detalle de producción")';

// Solo en cóctel
await abrir(ID_MENU);ok(!(await A.$(botonDet)),'evento de menú: no sale el botón');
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
await A.click('#dp-cont .dp-cab + .dp-plato .dp-it:nth-of-type(2) input');await A.waitForTimeout(1500);
ok(JSON.stringify(enNube(ID_COCTEL)[0].hecho)==='["jamon"]','marcar «Jamón» hecho: se guarda en la nube');
await A.click('#dp-modal [data-dp="cerrar"]');await A.click(botonDet);await A.waitForTimeout(200);
ok(await A.$eval('#dp-cont .dp-cab + .dp-plato .dp-it:nth-of-type(2) input',x=>x.checked),'al volver a abrir sigue marcado');

// Cambiar elaboraciones (una por línea): se guarda y no pisa las demás
await A.evaluate(()=>{const t=document.querySelectorAll('#dp-cont .dp-tar')[2];t.value='Rellenar la pastela\nHornear 12 min\n';t.dispatchEvent(new Event('change',{bubbles:true}))});
await A.waitForTimeout(1500);
const pl=enNube(ID_COCTEL);
ok(pl[2].tarea==='Rellenar la pastela\nHornear 12 min'&&pl[0].tarea==='Salmorejo, jamón y huevo picado.','cambiar elaboraciones: se guarda y el resto no cambia');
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

// Cerrar
await A.click('#dp-modal [data-dp="cerrar"]');ok(!(await A.isVisible('#dp-modal')),'cerrar la hoja');

// Sin errores y ancho de móvil
const sw=await A.evaluate(()=>document.documentElement.scrollWidth);
ok(!A.errs.length&&sw<=390,`sin errores (${A.errs.join(';')}) ancho ${sw}`);
console.log(f?f+' FALLOS':'TODO BIEN');await b.close()})();
