/* Efek tambahan: kursor pemindai dan telemetri koordinat.
   Memakai variabel global dari effects.js (reduceMotion, clamp). */
(function () {
  'use strict';
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* 1. Kursor pemindai */
  if (fine && !reduceMotion) {
    const ret = document.createElement('div');
    ret.className = 'reticle';
    ret.setAttribute('aria-hidden', 'true');
    ret.innerHTML = '<i></i><i></i><i></i><i></i><b></b>';
    document.body.appendChild(ret);
    let tx = -100, ty = -100, x = tx, y = ty;
    window.addEventListener('mousemove', (e) => { tx = e.clientX; ty = e.clientY; ret.classList.add('on'); }, { passive: true });
    document.addEventListener('mouseleave', () => ret.classList.remove('on'));
    document.addEventListener('mouseover', (e) => {
      ret.classList.toggle('lock', !!e.target.closest('a, button, .card, input, select, textarea, summary'));
    });
    (function loop() {
      x += (tx - x) * 0.2; y += (ty - y) * 0.2;
      ret.style.transform = `translate(${x}px, ${y}px)`;
      requestAnimationFrame(loop);
    })();
  }

  /* 2. Telemetri: posisi "sub-satelit" mengikuti gulir halaman */
  const tel = document.createElement('div');
  tel.className = 'telemetry';
  tel.setAttribute('aria-hidden', 'true');
  tel.innerHTML = '<span class="t-h">SUB-SATELIT</span><span>LAT <b id="t-lat">0</b></span><span>LON <b id="t-lon">0</b></span><span>ALT <b>705 KM</b></span>';
  document.body.appendChild(tel);
  const latEl = tel.querySelector('#t-lat'), lonEl = tel.querySelector('#t-lon');
  function fmt(v, pos, neg) { return Math.abs(v).toFixed(3) + '° ' + (v >= 0 ? pos : neg); }
  function update() {
    const max = document.documentElement.scrollHeight - innerHeight;
    const p = max > 0 ? clamp(scrollY / max, 0, 1) : 0;
    const lon = 95 + p * 46;            // 95° BT sampai 141° BT (Sabang sampai Merauke)
    const lat = 6 - p * 17 + Math.sin(p * 9) * 1.2; // 6° LU sampai 11° LS
    latEl.textContent = fmt(lat, 'LU', 'LS');
    lonEl.textContent = fmt(lon, 'BT', 'BB');
  }
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  update();
})();
