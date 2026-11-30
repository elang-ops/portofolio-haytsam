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

/* Animasi masuk, lompatan warp antarbagian, dan efek menyelam ke planet saat menggulir */
(function () {
  'use strict';
  const root = document.documentElement;
  const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

  /* Mesin bintang melesat (warp): garis memancar dari tengah layar */
  function makeWarp(canvas) {
    const ctx = canvas.getContext('2d');
    let W = 0, Hh = 0;
    const R = seededRandom(3), stars = [];
    const diag = () => Math.hypot(W, Hh) / 2;
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; Hh = window.innerHeight;
      canvas.width = W * dpr; canvas.height = Hh * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function spawn(s, init) { s.a = R() * TAU; s.z = 0.25 + R() * 0.75; s.d = init ? R() * diag() : R() * 40; }
    resize();
    for (let i = 0; i < 300; i++) { const s = {}; spawn(s, true); stars.push(s); }
    window.addEventListener('resize', resize);
    return {
      draw(v, dt) {
        ctx.clearRect(0, 0, W, Hh);
        const cx = W / 2, cy = Hh / 2, D = diag() + 60;
        ctx.lineCap = 'round';
        for (let i = 0; i < stars.length; i++) {
          const s = stars[i], sp = v * s.z;
          s.d += sp * dt;
          if (s.d > D) spawn(s, false);
          const len = Math.max(1.2, sp * 0.045), d1 = Math.max(0, s.d - len);
          const ca = Math.cos(s.a), sa = Math.sin(s.a), k = Math.min(1, s.d / (D * 0.6));
          ctx.strokeStyle = `rgba(${s.z > 0.8 ? '255,240,210' : '170,230,255'},${(0.25 + 0.75 * k).toFixed(2)})`;
          ctx.lineWidth = 0.6 + s.z * 1.4 * k;
          ctx.beginPath(); ctx.moveTo(cx + ca * d1, cy + sa * d1); ctx.lineTo(cx + ca * s.d, cy + sa * s.d); ctx.stroke();
        }
      }
    };
  }

  /* 1. Animasi masuk: bintang melesat, bilah memuat, lalu planet dan teks beranda muncul */
  function intro() {
    const el = document.getElementById('intro');
    if (!el) return;
    if (!root.classList.contains('intro-wait')) { el.remove(); return; }
    const bar = el.querySelector('.intro-bar i'), pct = el.querySelector('.intro-pct'), title = el.querySelector('.intro-title');
    const warp = makeWarp(el.querySelector('canvas'));
    let t = 0, u = 0, last = performance.now(), go = false, done = false;
    function finish() {
      if (done) return; done = true;
      root.classList.remove('intro-wait');
      try { sessionStorage.setItem('hsw-intro', '1'); } catch (e) { /* abaikan */ }
      el.remove();
    }
    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      /* jam intro berhenti di puncak kecepatan sampai planet siap (maksimal 3,4 detik) */
      if (u < 1.35 || window.hswPlanetReady || t > 3.4) u += dt;
      const v = u < 1.35 ? 160 + 2900 * ease(u / 1.35) : 3060 - 2960 * ease((u - 1.35) / 0.7);
      el.style.opacity = (u < 1.7 ? 1 : 1 - ease((u - 1.7) / 0.8)).toFixed(3);
      warp.draw(v, dt);
      const p = Math.min(1, t / 1.5);
      bar.style.transform = `scaleX(${p})`;
      pct.textContent = Math.round(p * 100) + '%';
      if (p >= 1) title.textContent = 'Orbit siap';
      if (u > 1.55 && !go) { go = true; root.classList.add('intro-go'); }
      if (u >= 2.6) { finish(); return; }
      requestAnimationFrame(frame);
    }
    const skip = () => { u = Math.max(u, 1.7); t = Math.max(t, 3.5); };
    addEventListener('pointerdown', skip, { once: true });
    addEventListener('keydown', skip, { once: true });
    requestAnimationFrame((n) => { last = n; frame(n); });
  }

  /* 2. Lompatan warp: klik tautan menu atau tombol, layar melesat lalu mendarat di bagian tujuan */
  function jumps() {
    let warp = null, ov = null, busy = false;
    function ensure() {
      if (ov) return;
      ov = document.createElement('div');
      ov.className = 'warp';
      ov.setAttribute('aria-hidden', 'true');
      const cv = document.createElement('canvas');
      ov.appendChild(cv);
      document.body.appendChild(ov);
      warp = makeWarp(cv);
    }
    function jumpTo(target, hash) {
      if (busy) return; busy = true;
      ensure();
      ov.style.display = 'block'; ov.style.opacity = '0';
      let t = 0, last = performance.now(), jumped = false;
      const T1 = 0.42, T2 = 0.98;
      (function frame(now) {
        const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
        let v, op;
        if (t < T1) { v = 200 + 2800 * ease(t / T1); op = ease(t / T1) * 0.96; }
        else { v = 3000 - 2850 * ease((t - T1) / (T2 - T1)); op = 0.96 * (1 - ease((t - T1) / (T2 - T1))); }
        if (t >= T1 && !jumped) {
          jumped = true;
          target.scrollIntoView({ block: 'start', behavior: 'instant' });
          try { history.pushState(null, '', hash); } catch (e) { /* abaikan */ }
        }
        ov.style.opacity = op.toFixed(3);
        warp.draw(v, dt);
        if (t < T2) requestAnimationFrame(frame);
        else { ov.style.display = 'none'; busy = false; }
      })(last);
    }
    document.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a || a.classList.contains('skip-link')) return;
      const id = a.getAttribute('href').slice(1);
      const target = id && document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      jumpTo(target, '#' + id);
    });
  }

  /* 3. Menyelam ke planet: makin jauh digulir, planet membesar dan memudar, teks beranda terangkat */
  function dive() {
    let ticking = false;
    const set = () => {
      ticking = false;
      const d = Math.min(1, window.scrollY / (window.innerHeight * 0.85));
      root.style.setProperty('--dive', d.toFixed(3));
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(set); } }, { passive: true });
    set();
  }

  if (reduceMotion) { const el = document.getElementById('intro'); if (el) el.remove(); return; }
  intro();
  jumps();
  dive();
})();
