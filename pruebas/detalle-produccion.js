// Detalle de producción de los cócteles: botón solo en cóctel, hoja con las tareas, Imprimir, WhatsApp y guardado de la tarea.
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
const tar=await A.evaluate(()=>[...document.querySelectorAll('#dp-cont .dp-tar')].map(t=>t.value));
ok(tar[0]==='Salmorejo, jamón y huevo picado.','tarea de salmorejo (por nombre)');
ok(tar[1]==='Queso, búrguer, salsa Bulls, pan. Pedir pan.','tarea del mini búrguer');
ok(tar[2]==='Rellenar la pastela.','tarea de la pastela');
ok(tar[3]==='','plato sin tarea de serie: casilla vacía');
ok(await A.isVisible('#dp-modal [data-dp="imprimir"]')&&await A.isVisible('#dp-modal [data-dp="whatsapp"]'),'dos botones: Imprimir y Enviar por WhatsApp');

// Se guarda en el plato (la nube recibe el campo tarea)
await A.waitForTimeout(1200);
const enNube=(id)=>(N.DB.eventos.find(e=>String(e.id)===id)||{}).platos||[];
ok(enNube(ID_COCTEL)[0].tarea==='Salmorejo, jamón y huevo picado.','la tarea de serie se guarda en la nube al abrir');

// Editar una tarea: se guarda y no pisa las demás
await A.evaluate(()=>{const t=document.querySelectorAll('#dp-cont .dp-tar')[2];t.value='Rellenar la pastela con crema.';t.dispatchEvent(new Event('change',{bubbles:true}))});
await A.waitForTimeout(1500);
const pl=enNube(ID_COCTEL);
ok(pl[2].tarea==='Rellenar la pastela con crema.'&&pl[0].tarea==='Salmorejo, jamón y huevo picado.','editar una tarea: se guarda y el resto no cambia');

// Imprimir: A4 con marca y las tareas
await A.evaluate(()=>{window.print=()=>{}});await A.click('#dp-modal [data-dp="imprimir"]');await A.waitForTimeout(1700);
const pr=await A.evaluate(()=>document.getElementById('dp-print').innerText);
ok(/Detalle de producción/.test(pr)&&/Seda|Oído/.test(pr)&&/Rellenar la pastela con crema\./.test(pr)&&/Salmorejo, jamón y huevo picado\./.test(pr),'imprimir: cabecera, marca y tareas');

// Enviar por WhatsApp: texto compartido con las tareas
const txt=await A.evaluate(async()=>{let r='';navigator.share=async o=>{r=o.text};document.querySelector('#dp-modal [data-dp="whatsapp"]').click();await new Promise(z=>setTimeout(z,100));return r});
ok(/\*Detalle de producción · Almuerzo cóctel Navidad Bankinter\*/.test(txt)&&/— \*Pastela moruna\*: Rellenar la pastela con crema\./.test(txt),'WhatsApp: texto con las tareas');

// Cerrar
await A.click('#dp-modal [data-dp="cerrar"]');ok(!(await A.isVisible('#dp-modal')),'cerrar la hoja');

// Sin errores y ancho de móvil
const sw=await A.evaluate(()=>document.documentElement.scrollWidth);
ok(!A.errs.length&&sw<=390,`sin errores (${A.errs.join(';')}) ancho ${sw}`);
console.log(f?f+' FALLOS':'TODO BIEN');await b.close()})();
