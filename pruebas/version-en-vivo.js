// Comprueba que la web publicada tiene la misma versión (CACHE de sw.js) que la rama principal.
// Uso (desde la raíz del proyecto, con internet):  node pruebas/version-en-vivo.js [dirección] [rama]
//   dirección: por defecto https://oidococina-xu7i.vercel.app   ·   rama: por defecto origin/main
// Sale con «TODO BIEN» si coinciden. Si no, dice cuál va por delante: lo normal es esperar unos minutos tras fusionar
// (Vercel publica solo); si pasan más de 10 minutos, lanzar la publicación a mano. No va en todas.sh: necesita red.
const {execSync} = require('child_process');
const URL_VIVO = (process.argv[2] || 'https://oidococina-xu7i.vercel.app').replace(/\/$/, '');
const RAMA = process.argv[3] || 'origin/main';
const version = txt => { const m = /const CACHE = '([^']+)'/.exec(txt || ''); return m ? m[1] : null; };
(async () => {
  let f = 0;
  const ok = (c, t) => { if (!c) f++; console.log((c ? '✔' : '✘ FALLO') + ' ' + t); };
  let rama = null;
  try { try { execSync('git fetch -q origin main', {stdio: 'ignore'}); } catch (e) {} rama = version(execSync(`git show ${RAMA}:sw.js`, {encoding: 'utf8'})); }
  catch (e) { console.log('No se pudo leer sw.js de ' + RAMA + ': ' + e.message.split('\n')[0]); }
  let vivo = null;
  try { const r = await fetch(URL_VIVO + '/sw.js', {cache: 'no-store'}); vivo = version(await r.text()); }
  catch (e) { console.log('No se pudo abrir ' + URL_VIVO + '/sw.js: ' + e.message); }
  ok(!!rama, 'versión de ' + RAMA + ': ' + rama);
  ok(!!vivo, 'versión en vivo: ' + vivo);
  if (rama && vivo) {
    const n = v => parseInt(String(v).replace(/\D/g, ''), 10);
    ok(rama === vivo, rama === vivo ? 'coinciden (' + vivo + ')' : (n(vivo) < n(rama) ? 'la web en vivo va por detrás: faltan ' + (n(rama) - n(vivo)) + ' versión(es). Esperar unos minutos y repetir; si sigue igual, lanzar la publicación a mano.'
      : 'la web en vivo va por delante de ' + RAMA + ' (¿hay cambios sin traer?)'));
  }
  console.log(f ? f + ' FALLOS' : 'TODO BIEN');
  process.exit(f ? 1 : 0);
})();
