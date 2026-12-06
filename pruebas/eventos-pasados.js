// Lista de eventos: «Desde hoy» (lo que sale al abrir) no muestra los pasados; «Pasados» sí; en la nube no se toca nada.
const {chromium}=require('playwright');const N=require('./nube.js');const U='http://localhost:8765/index.html';
(async()=>{const b=await chromium.launch();let f=0;const ok=(c,t)=>{if(!c)f++;console.log((c?'✔':'✘ FALLO')+' '+t)};
const d=n=>{const x=new Date(Date.now()+n*864e5);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
const ev=(id,nombre,fecha)=>({hotel_id:'h1',id,nombre,fecha,hora:'13:00',pax:20,tipo:'menu',lugar:'Salón',alergias_txt:'',alergenos_menu:[],platos:[{nombre:'Pastela moruna',cat:'C',alg:[]}],infantil:null,factor_custom:1,precio_venta:0,notas:'',personal_ids:[],bebidas:{}});
N.DB.eventos.push(ev('1796200000101','Evento de ayer',d(-1)),ev('1796200000102','Evento de hoy',d(0)),ev('1796200000103','Evento de mañana',d(1)),ev('1796200000104','Evento del mes pasado',d(-30)));
const huella=()=>JSON.stringify(N.DB.eventos.map(e=>Object.keys(e).sort().map(k=>[k,JSON.stringify(e[k])])).sort());
const A=await N.pagina(b,U);await A.waitForTimeout(2000);
// (al cargar, la app ya enlaza cada plato con su receta: eso no es de este cambio; se compara desde aquí)
const antes=huella(),nLog=N.log.length;
await A.evaluate(()=>{rolActual='admin';aplicarRol('admin');showTab('eventos');renderEventos()});await A.waitForTimeout(200);
const nombres=()=>A.$$eval('#lista-ev .ev-card-name',x=>x.map(n=>n.textContent));
ok(await A.$eval('#filtro-f',s=>s.value==='todos'&&s.options[s.selectedIndex].text==='Desde hoy'),'al abrir: filtro «Desde hoy»');
let n=await nombres();
ok(n.includes('Evento de hoy')&&n.includes('Evento de mañana'),'salen los de hoy y los futuros');
ok(!n.includes('Evento de ayer')&&!n.includes('Evento del mes pasado'),'no salen los pasados ('+n.join(', ')+')');
await A.selectOption('#filtro-f','pasado');await A.waitForTimeout(150);n=await nombres();
ok(n.includes('Evento de ayer')&&n.includes('Evento del mes pasado')&&!n.includes('Evento de hoy'),'con «Pasados» se ven los pasados');
await A.selectOption('#filtro-f','todos');await A.waitForTimeout(1500);
ok(huella()===antes&&N.DB.eventos.length===4&&!N.log.slice(nLog).some(l=>/eventos/.test(l)),'en la nube no se borra ni cambia ningún evento');
ok(await A.evaluate(()=>eventos.filter(e=>e.nombre.startsWith('Evento')).length)===4,'en el aparato siguen los cuatro');
const sw=await A.evaluate(()=>document.documentElement.scrollWidth);
ok(!A.errs.length&&sw<=390,`sin errores (${A.errs.join(';')}) ancho ${sw}`);
console.log(f?f+' FALLOS':'TODO BIEN');await b.close()})();
