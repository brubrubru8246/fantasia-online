// Salas en línea. PeerJS (peerjs.com) pone en contacto a los jugadores con un código;
// por esa conexión el juego negocia la suya y habla directamente, sin pasar por ningún servidor.
const PEERJS = ['https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js', 'sha384-nlUQ8ZqCbvStErob+biJNzSgltf6urV3VGqhfIfzhmg9RXmpeRm76ELw0pYnKlTR'];
// Solo para que cada uno sepa su dirección en internet.
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
const PREFIJO = 'fantasia-valdoria-';
window.sala = {
  yo: null, hilos: {}, avisar: null, turno: 0,

  // avisar(que, quien, texto) llega a scripts/room.gd
  async abrir(codigo, crear, avisar) {
    this.cerrar();
    const turno = ++this.turno;
    const di = (que, quien = '', texto = '') => { if (turno === this.turno) avisar(que, quien, texto); };
    try {
      if (!window.Peer) await cargar();
    } catch (_) { return di('fallo', '', 'No hay internet.'); }
    if (turno !== this.turno) return;
    const yo = crear ? new Peer(PREFIJO + codigo, { config: { iceServers: ICE } }) : new Peer({ config: { iceServers: ICE } });
    this.yo = yo;
    let abierta = false;
    yo.on('open', () => { // también salta al reconectar: entonces la partida ya está en marcha
      if (turno !== this.turno || abierta) return;
      abierta = true;
      if (crear) di('lista', '', JSON.stringify(ICE));
      else this.hilo(yo.connect(PREFIJO + codigo, { reliable: true, serialization: 'json' }), di);
    });
    yo.on('connection', (c) => (crear ? this.hilo(c, di) : c.close()));
    yo.on('disconnected', () => setTimeout(() => { // se perdió el servicio de encuentro; la partida sigue
      if (turno === this.turno && !yo.destroyed && yo.disconnected) yo.reconnect();
    }, 3000));
    yo.on('error', (e) => {
      if (e.type === 'unavailable-id') di('ocupada');
      else if (e.type === 'peer-unavailable') di('fallo', '', 'No existe esa partida.');
      else if (!Object.keys(this.hilos).length) di('fallo', '', 'No se pudo conectar.');
    });
  },

  hilo(c, di) {
    c.on('open', () => { this.hilos[c.peer] = c; di('hilo', c.peer, JSON.stringify(ICE)); });
    c.on('data', (d) => di('dato', c.peer, String(d)));
    c.on('close', () => { if (this.hilos[c.peer] === c) { delete this.hilos[c.peer]; di('adios', c.peer); } });
  },

  enviar(quien, texto) { this.hilos[quien]?.send(texto); },
  soltar(quien) { this.hilos[quien]?.close(); },
  cerrar() { this.turno++; this.hilos = {}; this.yo?.destroy(); this.yo = null; },
};
addEventListener('pagehide', () => window.sala.cerrar()); // despedirse al cerrar la app

function cargar() {
  return new Promise((bien, mal) => {
    const s = document.createElement('script');
    [s.src, s.integrity] = PEERJS;
    s.crossOrigin = 'anonymous';
    s.onload = bien;
    s.onerror = () => { s.remove(); mal(new Error('peerjs')); };
    document.head.append(s);
  });
}

// Escribir en el chat con el teclado del teléfono.
window.escribir = (largo, listo) => {
  const caja = document.getElementById('charla');
  const campo = caja.querySelector('input');
  const fin = (texto) => { campo.blur(); caja.hidden = true; caja.onsubmit = null; window.scrollTo(0, 0); listo(texto); };
  campo.maxLength = largo;
  campo.value = '';
  caja.hidden = false;
  caja.onsubmit = (e) => { e.preventDefault(); fin(campo.value); };
  caja.querySelector('[type=button]').onclick = () => fin('');
  campo.focus();
};
