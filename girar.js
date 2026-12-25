// El juego siempre va en horizontal. Si el teléfono sigue en vertical (por ejemplo, con la rotación
// bloqueada), se dibuja tumbado y se traducen los toques: basta con sujetarlo de lado.
(() => {
  const lienzo = document.getElementById('canvas');
  const real = (lado) => Object.getOwnPropertyDescriptor(window, lado).get.bind(window);
  const ancho = real('innerWidth'), alto = real('innerHeight');
  const tumbado = () => document.body.classList.contains('jugando') && navigator.maxTouchPoints > 0 && ancho() < alto();
  // El motor mide la ventana con esto en cada fotograma.
  Object.defineProperty(window, 'innerWidth', { configurable: true, get: () => (tumbado() ? alto() : ancho()) });
  Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => (tumbado() ? ancho() : alto()) });
  const caja = lienzo.getBoundingClientRect.bind(lienzo);
  lienzo.getBoundingClientRect = () => (tumbado() ? new DOMRect(0, 0, alto(), ancho()) : caja());

  const colocar = () => { lienzo.style.transform = tumbado() ? `translateX(${ancho()}px) rotate(90deg)` : ''; };
  addEventListener('resize', colocar);
  addEventListener('orientationchange', () => setTimeout(colocar, 300));
  new MutationObserver(colocar).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  for (const tipo of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) {
    addEventListener(tipo, (e) => {
      if (e.target !== lienzo || !tumbado()) return;
      const dedos = [...e.changedTouches].map((d) => ({ identifier: d.identifier, clientX: d.clientY, clientY: ancho() - d.clientX }));
      Object.defineProperty(e, 'changedTouches', { value: dedos });
    }, { capture: true, passive: false });
  }
})();
