// Puente: esta página pesa muy poco. El juego se descarga desde aquí y queda guardado en el teléfono.
const $ = (id) => document.getElementById(id);
const CAJA = 'fantasia-juego';
const instalada = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
const iPhone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const MB = (n) => Math.round(n / 1048576);
let lista = null; // qué archivos forman la última versión

const clave = (archivo) => new URL(`guardado/${archivo.nombre}?v=${archivo.huella}`, location.href).href;

function mostrar(nota, boton, accion) {
  $('nota').textContent = nota;
  $('boton').hidden = !boton;
  $('boton').textContent = boton || '';
  $('boton').onclick = accion || null;
}

async function pedirLista() {
  try {
    const r = await fetch('version.json', { cache: 'no-store', signal: AbortSignal.timeout(6000) });
    if (r.ok) {
      const nueva = await r.json();
      localStorage.ultima = JSON.stringify(nueva);
      return nueva;
    }
  } catch (_) { /* sin internet: vale la que ya está */ }
  return null;
}

async function completa(version) {
  if (!version) return false;
  const caja = await caches.open(CAJA);
  for (const a of version.archivos) if (!await caja.match(clave(a))) return false;
  return true;
}

async function descargar() {
  $('barra').hidden = false;
  $('aqui').hidden = true;
  mostrar('Descargando…');
  const total = lista.archivos.reduce((n, a) => n + a.descarga, 0);
  const caja = await caches.open(CAJA);
  let bajado = 0;
  try {
    if (navigator.storage && navigator.storage.persist) await navigator.storage.persist();
    for (const a of lista.archivos) {
      if (await caja.match(clave(a))) { bajado += a.descarga; continue; } // se reanuda por archivo
      const r = await fetch(`${a.ruta}?v=${a.huella}`);
      if (!r.ok) throw new Error(`${a.ruta}: ${r.status}`);
      const contar = new TransformStream({
        transform(trozo, salida) {
          bajado += trozo.byteLength;
          $('barra').firstElementChild.style.width = `${Math.min(100, bajado / total * 100)}%`;
          $('nota').textContent = `Descargando… ${MB(bajado)} de ${MB(total)} MB`;
          salida.enqueue(trozo);
        },
      });
      const datos = await new Response(r.body.pipeThrough(contar).pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      if (datos.byteLength !== a.peso) throw new Error(`${a.nombre} llegó incompleto`);
      await caja.put(clave(a), new Response(datos, { headers: { 'Content-Type': a.tipo, 'Content-Length': String(a.peso) } }));
    }
    const sirven = new Set(lista.archivos.map(clave));
    for (const vieja of await caja.keys()) if (!sirven.has(vieja.url)) await caja.delete(vieja);
    localStorage.jugable = JSON.stringify(lista);
    listo(lista);
  } catch (error) {
    console.error(error);
    $('barra').hidden = true;
    mostrar(navigator.onLine === false ? 'No hay internet.' : error.name === 'QuotaExceededError' ? 'No hay espacio en el teléfono.' : 'Se cortó la descarga.', 'Reintentar', descargar);
  }
}

function listo(version) {
  $('barra').hidden = true;
  $('aqui').hidden = true;
  $('nombre').hidden = false;
  $('nombre').value = localStorage.nombre || '';
  mostrar('', 'Jugar', () => jugar(version));
}

async function jugar(version) {
  localStorage.nombre = $('nombre').value.trim();
  $('nombre').blur();
  $('nombre').hidden = true;
  mostrar('Abriendo…');
  const caja = await caches.open(CAJA);
  const normal = window.fetch.bind(window);
  // El motor pide sus archivos y se los damos de lo guardado, sin tocar la red.
  window.fetch = async (que, ...resto) => {
    const url = new URL(typeof que === 'string' ? que : que.url, location.href);
    const archivo = version.archivos.find((a) => url.pathname.endsWith(`/${a.nombre}`));
    return archivo ? await caja.match(clave(archivo)) : normal(que, ...resto);
  };
  try {
    if (Engine.getMissingFeatures({ threads: false }).length) return mostrar('Este teléfono necesita una versión más nueva de iOS.');
    $('canvas').style.display = 'block';
    document.body.classList.add('jugando');
    const motor = new Engine({
      canvas: $('canvas'),
      canvasResizePolicy: 2,
      executable: 'motor',
      mainPack: 'juego.pck',
      fileSizes: Object.fromEntries(version.archivos.map((a) => [a.nombre, a.peso])),
      focusCanvas: true,
      args: ['--', `--nombre=${localStorage.nombre}`],
    });
    await motor.startGame();
    $('inicio').hidden = true;
    despierto();
    document.addEventListener('visibilitychange', despierto);
  } catch (error) {
    console.error(error);
    document.body.classList.remove('jugando');
    $('canvas').style.display = 'none';
    mostrar('No se pudo abrir el juego.', 'Reintentar', () => location.reload());
  }
}

// Que la pantalla no se apague jugando: cortaría la partida en línea.
async function despierto() {
  try { if (document.visibilityState === 'visible') await navigator.wakeLock?.request('screen'); } catch (_) { /* batería baja */ }
}

async function empezar() {
  mostrar('Preparando…');
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
  if (!window.caches || !window.DecompressionStream) return mostrar(window.isSecureContext ? 'Hace falta iOS 16.4 o posterior.' : 'Abre esta página con https.');
  const guardada = JSON.parse(localStorage.jugable || 'null');
  const tengo = await completa(guardada);
  lista = await pedirLista();
  const preparar = async () => {
    $('pasos').hidden = true;
    $('aqui').hidden = true;
    if (tengo && (!lista || lista.version === guardada.version)) return listo(guardada);
    if (!lista) return mostrar('Necesitas internet la primera vez.', 'Reintentar', () => location.reload());
    const peso = MB(lista.archivos.reduce((n, a) => n + a.descarga, 0));
    if (tengo) { // hay una versión nueva, pero se puede seguir con la que hay
      mostrar('Hay una versión nueva.', `Actualizar (${peso} MB)`, descargar);
      $('aqui').textContent = 'Jugar con la que tengo';
      $('aqui').onclick = () => listo(guardada);
      $('aqui').hidden = false;
      return;
    }
    mostrar('Se guarda en tu teléfono y luego funciona sin internet.', `Descargar el juego (${peso} MB)`, descargar);
  };
  if (iPhone && !instalada) { // lo que se guarda en Safari no pasa a la app instalada
    $('pasos').hidden = false;
    $('aqui').hidden = false;
    $('aqui').onclick = preparar;
    return mostrar('');
  }
  preparar();
}

document.addEventListener('gesturestart', (e) => e.preventDefault());
empezar();
