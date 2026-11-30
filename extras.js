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

/* Transisi antarbagian: garis pindai menyapu, isi terungkap, judul muncul huruf demi huruf, planet bergeser pelan */
(function () {
  'use strict';
  const root = document.documentElement;

  function init() {
    const sections = Array.from(document.querySelectorAll('.section'));

    /* Planet latar bergeser lebih lambat dari halaman (efek kedalaman) */
    if (!reduceMotion) {
      let ticking = false;
      const move = () => {
        ticking = false;
        const y = Math.min(window.scrollY, window.innerHeight * 1.6);
        root.style.setProperty('--py', (y * 0.18).toFixed(1) + 'px');
      };
      addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(move); } }, { passive: true });
      move();
    }

    if (reduceMotion || !('IntersectionObserver' in window)) return;

    sections.forEach((sec) => {
      const wrap = sec.querySelector(':scope > .wrap');
      if (!wrap) return;
      const line = document.createElement('i');
      line.className = 'scanline';
      line.setAttribute('aria-hidden', 'true');
      wrap.appendChild(line);
    });
    root.classList.add('scan-ready');

    function splitTitle(sec) {
      const h = sec.querySelector('.section-title');
      if (!h || h.dataset.split) return;
      const text = h.textContent;
      h.dataset.split = '1';
      h.setAttribute('aria-label', text);
      h.textContent = '';
      let n = 0;
      text.split(' ').forEach((word, wi, arr) => {
        const w = document.createElement('span');
        w.className = 'tw';
        w.setAttribute('aria-hidden', 'true');
        Array.from(word).forEach((ch) => {
          const s = document.createElement('span');
          s.className = 'tc';
          s.style.setProperty('--i', n++);
          s.textContent = ch;
          w.appendChild(s);
        });
        h.appendChild(w);
        if (wi < arr.length - 1) h.appendChild(document.createTextNode(' '));
      });
    }

    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const sec = e.target;
        io.unobserve(sec);
        splitTitle(sec);
        const dur = Math.min(1.7, Math.max(1.0, 0.8 + sec.offsetHeight / 1800));
        sec.style.setProperty('--scan', dur.toFixed(2) + 's');
        sec.querySelectorAll('.reveal').forEach((el, i) => el.style.setProperty('--rd', Math.min(i, 14)));
        sec.classList.add('scan');
      });
    }, { rootMargin: '0px 0px -38% 0px', threshold: 0 });
    sections.forEach((s) => io.observe(s));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
