'use strict';

/* Efek dan utilitas bersama: dipakai halaman publik dan admin. */

/* ==========================================================
   2. UTILITAS
   ========================================================== */
document.documentElement.classList.add('js');

const TAU = Math.PI * 2;
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

// Pembangkit angka acak yang hasilnya selalu sama (supaya posisi lampu kota tidak berubah tiap muat ulang).
function seededRandom(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- Animasi muncul saat di-scroll ---------- */
const revealIO = 'IntersectionObserver' in window
  ? new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          revealIO.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 })
  : null;

function observeReveal(root = document) {
  $$('.reveal:not(.in)', root).forEach((el) => {
    if (revealIO) revealIO.observe(el);
    else el.classList.add('in');
  });
}

/* ==========================================================
   3. BINTANG LATAR BELAKANG
   Tiga lapis bintang berkelip, bergeser pelan mengikuti scroll,
   ditambah bintang jatuh sesekali.
   ========================================================== */
function initStars() {
  const canvas = $('#stars');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const LAYERS = [
    { density: 0.00012, size: [0.4, 0.9], drift: 3, parallax: 0.02 },
    { density: 0.00006, size: [0.7, 1.3], drift: 6, parallax: 0.05 },
    { density: 0.00002, size: [1.1, 1.9], drift: 10, parallax: 0.1 }
  ];
  const TINTS = ['255,255,255', '255,255,255', '207,200,255', '160,240,255'];

  let w = 0, h = 0, dpr = 1;
  let stars = [];
  let shooting = null;
  let nextShot = 3;
  let time = 0;
  let last = performance.now();

  function build() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const rand = seededRandom(20261116);
    stars = [];
    LAYERS.forEach((layer, li) => {
      const count = Math.round(w * h * layer.density);
      for (let i = 0; i < count; i++) {
        stars.push({
          layer: li,
          x: rand() * w,
          y: rand() * h,
          r: layer.size[0] + rand() * (layer.size[1] - layer.size[0]),
          phase: rand() * TAU,
          twinkle: 0.6 + rand() * 1.8,
          tint: TINTS[Math.floor(rand() * TINTS.length)]
        });
      }
    });
  }

  function spawnShootingStar() {
    const fromLeft = Math.random() > 0.5;
    shooting = {
      x: fromLeft ? Math.random() * w * 0.5 : w * 0.5 + Math.random() * w * 0.5,
      y: Math.random() * h * 0.4,
      vx: (fromLeft ? 1 : -1) * (500 + Math.random() * 300),
      vy: 220 + Math.random() * 160,
      life: 0,
      max: 0.9 + Math.random() * 0.5
    };
  }

  function draw(dt) {
    ctx.clearRect(0, 0, w, h);
    const scroll = window.scrollY;

    for (const s of stars) {
      const layer = LAYERS[s.layer];
      s.x += layer.drift * dt;
      if (s.x > w + 2) s.x = -2;

      let y = (s.y - scroll * layer.parallax) % h;
      if (y < 0) y += h;

      const tw = reduceMotion ? 0.8 : 0.55 + 0.45 * Math.sin(time * s.twinkle + s.phase);
      ctx.fillStyle = `rgba(${s.tint},${(tw * (0.5 + s.layer * 0.18)).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, y, s.r, 0, TAU);
      ctx.fill();
    }

    if (shooting) {
      shooting.life += dt;
      shooting.x += shooting.vx * dt;
      shooting.y += shooting.vy * dt;
      const p = shooting.life / shooting.max;
      if (p >= 1) {
        shooting = null;
      } else {
        const len = 120;
        const mag = Math.hypot(shooting.vx, shooting.vy);
        const tx = shooting.x - (shooting.vx / mag) * len;
        const ty = shooting.y - (shooting.vy / mag) * len;
        const grad = ctx.createLinearGradient(shooting.x, shooting.y, tx, ty);
        const a = Math.sin(p * Math.PI);
        grad.addColorStop(0, `rgba(255,255,255,${(0.9 * a).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(160,240,255,0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(shooting.x, shooting.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
    }
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;

    nextShot -= dt;
    if (nextShot <= 0 && !shooting) {
      spawnShootingStar();
      nextShot = 5 + Math.random() * 7;
    }

    draw(dt);
    requestAnimationFrame(frame);
  }

  build();
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { build(); if (reduceMotion) draw(0); }, 150);
  });

  if (reduceMotion) {
    draw(0);
    window.addEventListener('scroll', () => draw(0), { passive: true });
  } else {
    requestAnimationFrame(frame);
  }
}

/* ==========================================================
   4. PLANET DAN SATELIT YANG MENGORBIT
   - Planet berputar pelan dengan garis bujur, lintang, dan lampu kota.
   - Satelit utama mengorbit; saat melewati belakang planet ia
     tertutup dan lebih kecil, saat di depan ia memindai area studi.
   - Satu benda kecil kedua mengorbit di lintasan lain.
   ========================================================== */
/* ---------- Derau fraktal (dipakai planet utama dan planet raksasa) ---------- */
const nzWrap = (u) => u - Math.floor(u);
const nzSmooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function nzLayers(rnd, bx, by, n) {
  const out = [];
  for (let o = 0; o < n; o++) {
    const cx = bx * (1 << o), cy = by * (1 << o), a = new Float32Array(cx * (cy + 1));
    for (let i = 0; i < a.length; i++) a[i] = rnd();
    out.push({ cx, cy, a });
  }
  return out;
}
function nzSample(L, u, v) {
  const x = u * L.cx, y = v * L.cy, x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const xa = x0 % L.cx, xb = (x0 + 1) % L.cx, ya = Math.min(y0, L.cy), yb = Math.min(y0 + 1, L.cy), a = L.a, w = L.cx;
  const t = a[ya * w + xa] + (a[ya * w + xb] - a[ya * w + xa]) * sx;
  const b = a[yb * w + xa] + (a[yb * w + xb] - a[yb * w + xa]) * sx;
  return t + (b - t) * sy;
}
function nzFbm(layers, u, v) {
  let s = 0, amp = 0.5, tot = 0;
  for (let i = 0; i < layers.length; i++) { s += amp * nzSample(layers[i], u, v); tot += amp; amp *= 0.5; }
  return s / tot;
}
function nzLut(stops) {
  const t = new Float32Array(256 * 3);
  for (let i = 0; i < 256; i++) {
    const x = i / 255;
    let j = 0; while (j < stops.length - 2 && x > stops[j + 1][0]) j++;
    const a = stops[j], b = stops[j + 1], f = clamp((x - a[0]) / (b[0] - a[0]), 0, 1);
    for (let c = 0; c < 3; c++) t[i * 3 + c] = a[c + 1] + (b[c + 1] - a[c + 1]) * f;
  }
  return t;
}

/* Jenis planet bawaan: 'bumi', 'mars' atau 'jupiter'.
   Untuk mencoba tanpa mengedit: tambahkan ?planet=mars di ujung alamat situs. */
const PLANET_TYPE = 'bumi';

function initOrbit() {
  const canvas = $('#orbit');
  if (!canvas) return;
  const wrap = canvas.parentElement;
  const ctx = canvas.getContext('2d');

  const TILT = -32 * Math.PI / 180, Q = 0.42;
  const COS = Math.cos(TILT), SIN = Math.sin(TILT);
  const rings = [
    { k: 1.36, w: 3.0, a: 0.95, ph: 0 },
    { k: 1.62, w: 2.0, a: 0.7, ph: 1.7 },
    { k: 1.9, w: 3.4, a: 0.95, ph: 3.1 },
    { k: 2.2, w: 2.2, a: 0.7, ph: 4.4 }
  ];
  const orbits = [{ rx: 1.62, ry: 1.62 * Q, tilt: TILT, speed: 0.3, t: -1.0 }];
  const moons = [
    { rx: 2.12, ry: 1.05, tilt: -12 * Math.PI / 180, speed: 0.032, t: -2.2, r: 0.15, c: ['#BFE3FF', '#2478E8', '#06143A'], gloss: true },
    { rx: 1.78, ry: 0.62, tilt: TILT, speed: -0.045, t: 1.25, r: 0.095, c: ['#EBD9B5', '#A8825A', '#17110E'], crat: true }
  ];
  const orbs = [
    { ring: 0, t: 2.6, speed: 0.11, col: '255,214,140' },
    { ring: 2, t: 4.9, speed: -0.07, col: '210,240,255' },
    { ring: 3, t: 0.8, speed: 0.05, col: '255,230,170' }
  ];
  const parts = (function () {
    const r = seededRandom(5), out = [];
    for (let i = 0; i < 560; i++) {
      const rg = rings[(r() * rings.length) | 0];
      const k = r() < 0.7 ? rg.k + (r() - 0.5) * 0.12 : 1.28 + r() * 1.05;
      out.push({ k, th: r() * TAU, sp: (0.045 + r() * 0.05) / k, s: 0.5 + r() * 1.2, a: 0.3 + r() * 0.7, c: r() < 0.25 ? '255,225,170' : '190,230,255' });
    }
    return out;
  })();

  /* ---------- Jenis planet: 'bumi', 'mars' atau 'jupiter' (ganti PLANET_TYPE di atas, atau coba lewat ?planet=mars) ---------- */
  const TYPE = (() => {
    const q = new URLSearchParams(location.search).get('planet');
    return ['bumi', 'mars', 'jupiter'].indexOf(q) >= 0 ? q : PLANET_TYPE;
  })();
  const IS_BUMI = TYPE === 'bumi', IS_MARS = TYPE === 'mars', IS_JUP = TYPE === 'jupiter';

  const TW = 1536, TH = 768;
  const H = new Uint8Array(TW * TH), CL = new Uint8Array(TW * TH), NL = new Uint8Array(TW * TH), raw = new Float32Array(TW * TH);
  let SEA = 0, texReady = false, texAlpha = 0, row1 = 0, row2 = 0, rawMin = 9, rawMax = -9, stage = 1;
  const rnd = seededRandom(IS_MARS ? 61 : IS_JUP ? 83 : 23);
  const Lh = IS_JUP ? nzLayers(rnd, 5, 6, 5) : nzLayers(rnd, 4, 2, 8);
  const Lw = nzLayers(rnd, 3, 2, 2);
  const Lc = IS_BUMI ? nzLayers(rnd, 6, 3, 5) : null, Lcw = IS_BUMI ? nzLayers(rnd, 3, 2, 2) : null, Ll = IS_BUMI ? nzLayers(rnd, 14, 7, 3) : null;
  const GU = 0.72, GV = 0.62;

  function addCraters() {
    const r = seededRandom(9);
    for (let n = 0; n < 190; n++) {
      const cu = r() * TW, cv = TH * (0.1 + 0.8 * r()), rad = 4 + r() * r() * 40;
      const sc = 1 / Math.max(0.35, Math.cos((cv / TH - 0.5) * Math.PI)), rx = Math.ceil(rad * 1.25 * sc), ry = Math.ceil(rad * 1.25);
      for (let dy = -ry; dy <= ry; dy++) {
        const y = Math.round(cv + dy); if (y < 0 || y >= TH) continue;
        for (let dx = -rx; dx <= rx; dx++) {
          const d = Math.hypot(dx / sc, dy) / rad;
          let delta = 0;
          if (d < 1) delta = -30 * (1 - d * d); else if (d < 1.25) delta = 24 * (1 - (d - 1) / 0.25);
          if (!delta) continue;
          const x = (((Math.round(cu + dx)) % TW) + TW) % TW, i = y * TW + x;
          H[i] = clamp(H[i] + delta, 0, 255);
        }
      }
    }
  }

  function generate() {
    const t0 = performance.now();
    if (stage === 1) {
      while (row1 < TH && performance.now() - t0 < 9) {
        const v = (row1 + 0.5) / TH;
        for (let x = 0; x < TW; x++) {
          const u = (x + 0.5) / TW;
          let h;
          if (IS_JUP) {
            const tw = nzFbm(Lh, nzWrap(u + 0.04 * (nzSample(Lw[0], u, v) - 0.5)), v), lat = (v - 0.5) * Math.PI;
            const bnd = 0.5 + 0.5 * Math.sin(lat * 10.5 + 2.4 * (tw - 0.5) + 0.6 * Math.sin(lat * 3.3));
            h = bnd * 0.7 + tw * 0.3;
            let du = u - GU; du -= Math.round(du);
            const dx = du * TAU / 0.62, dy = (v - GV) * Math.PI / 0.3, r2 = dx * dx + dy * dy;
            if (r2 < 9) {
              const sp = Math.exp(-r2 * 1.5);
              h = h * (1 - sp) + 0.08 * sp + Math.sin(Math.atan2(dy, dx) + Math.sqrt(r2) * 7) * 0.07 * Math.exp(-r2 / 3);
            }
          } else {
            const uw = nzWrap(u + 0.1 * (nzSample(Lw[0], u, v) - 0.5)), vw = clamp(v + 0.08 * (nzSample(Lw[1], u, v) - 0.5), 0, 1);
            h = nzFbm(Lh, uw, vw);
          }
          raw[row1 * TW + x] = h;
          if (h < rawMin) rawMin = h; if (h > rawMax) rawMax = h;
        }
        row1++;
      }
      if (row1 < TH) { setTimeout(generate, 0); return; }
      const hist = new Uint32Array(256);
      for (let i = 0; i < raw.length; i++) { const q = Math.round((raw[i] - rawMin) / (rawMax - rawMin) * 255); H[i] = q; hist[q]++; }
      if (IS_BUMI) {
        let acc = 0; SEA = 150;
        for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= raw.length * 0.7) { SEA = i; break; } }
      }
      if (IS_MARS) addCraters();
      stage = IS_JUP ? 3 : 2;
      setTimeout(generate, 0); return;
    }
    if (stage === 2) {
      while (row2 < TH && performance.now() - t0 < 9) {
        const v = (row2 + 0.5) / TH, lat = Math.abs(v - 0.5) * Math.PI;
        const ice = IS_BUMI ? nzSmooth(1.14, 1.34, lat) : nzSmooth(1.22, 1.4, lat);
        for (let x = 0; x < TW; x++) {
          const u = (x + 0.5) / TW, i = row2 * TW + x;
          if (IS_BUMI) {
            const uw = nzWrap(u + 0.09 * (nzSample(Lcw[0], u, v) - 0.5)), vw = clamp(v + 0.05 * (nzSample(Lcw[1], u, v) - 0.5), 0, 1);
            const c = nzSmooth(0.6, 0.84, nzFbm(Lc, uw, vw));
            CL[i] = Math.max(c * 0.95, ice * 0.96) * 255;
            const land = nzSmooth(SEA + 4, SEA + 30, H[i]) * (1 - ice);
            NL[i] = land ? nzSmooth(0.56, 0.74, nzFbm(Ll, u, v)) * land * 255 : 0;
          } else CL[i] = ice * 235;
        }
        row2++;
      }
      if (row2 < TH) { setTimeout(generate, 0); return; }
    }
    buildColors(); texReady = true; window.hswPlanetReady = true;
    if (reduceMotion || !rafId) draw();
  }

  const COL = new Float32Array(256 * 3);
  function buildColors() {
    let t;
    if (IS_BUMI) {
      const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
      t = new Float32Array(256 * 3);
      for (let i = 0; i < 256; i++) {
        let c;
        if (i < SEA) c = mix([4, 20, 64], [22, 96, 156], Math.pow(i / SEA, 3));
        else {
          const f = (i - SEA) / (255 - SEA);
          if (f < 0.3) c = mix([30, 74, 70], [58, 96, 78], f / 0.3);
          else if (f < 0.7) c = mix([58, 96, 78], [104, 108, 88], (f - 0.3) / 0.4);
          else c = mix([104, 108, 88], [232, 238, 244], (f - 0.7) / 0.3);
        }
        t[i * 3] = c[0]; t[i * 3 + 1] = c[1]; t[i * 3 + 2] = c[2];
      }
    } else if (IS_MARS) t = nzLut([[0, 40, 20, 16], [0.3, 116, 54, 32], [0.55, 172, 90, 52], [0.8, 208, 138, 88], [1, 236, 190, 140]]);
    else t = nzLut([[0, 96, 54, 38], [0.25, 150, 98, 66], [0.5, 214, 178, 140], [0.75, 240, 224, 196], [1, 252, 246, 232]]);
    COL.set(t);
  }
  const RIMC = IS_BUMI ? [55, 150, 255] : IS_MARS ? [255, 140, 90] : [255, 210, 150];
  const RIMK = IS_BUMI ? 1 : 0.55;
  const ATM = IS_BUMI ? 'rgba(110,190,255,0.4)' : IS_MARS ? 'rgba(255,150,100,0.22)' : 'rgba(255,215,160,0.2)';

  /* ---------- Bola planet: dirender di kanvas kecil, lalu diperbesar ---------- */
  const sphere = document.createElement('canvas');
  const sctx = sphere.getContext('2d');
  let SP = 0, simg = null, pLon, pRow, pD, pS, pRim, pA;
  const LV = (() => { const l = [-0.6, -0.35, 0.72], n = Math.hypot(l[0], l[1], l[2]); return l.map((x) => x / n); })();

  function prepSphere(n) {
    SP = n; sphere.width = sphere.height = n;
    simg = sctx.createImageData(n, n);
    pLon = new Float32Array(n * n); pRow = new Uint16Array(n * n); pD = new Float32Array(n * n);
    pS = new Float32Array(n * n); pRim = new Float32Array(n * n); pA = new Uint8Array(n * n);
    const hv = [LV[0], LV[1], LV[2] + 1], hn = Math.hypot(hv[0], hv[1], hv[2]);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const nx = (i + 0.5) / n * 2 - 1, ny = (j + 0.5) / n * 2 - 1, r2 = nx * nx + ny * ny, p = j * n + i;
      if (r2 >= 1) continue;
      const z = Math.sqrt(1 - r2), nl = nx * LV[0] + ny * LV[1] + z * LV[2];
      pLon[p] = Math.atan2(nx, z);
      pRow[p] = Math.floor((Math.asin(ny) / Math.PI + 0.5) * (TH - 1));
      pD[p] = clamp((nl + 0.08) / 1.08, 0, 1);
      pS[p] = Math.pow(Math.max(0, (nx * hv[0] + ny * hv[1] + z * hv[2]) / hn), 70);
      pRim[p] = Math.pow(1 - z, 3.2) * 1.1;
      pA[p] = clamp((1 - Math.sqrt(r2)) * n * 0.5, 0, 1) * 255;
    }
  }

  let lastRot = -9;
  function renderSphere(rotation) {
    const d = simg.data, off = nzWrap(-rotation / TAU), offC = nzWrap(-rotation * 1.14 / TAU);
    for (let p = 0, n = SP * SP; p < n; p++) {
      const a = pA[p];
      if (!a) { d[p * 4 + 3] = 0; continue; }
      const row = pRow[p] * TW, lon = pLon[p] / TAU;
      const ti = row + ((nzWrap(lon + off) * TW) | 0), h = H[ti], dif = pD[p];
      let lit = 0.05 + 1.02 * dif;
      if (!IS_JUP && (!IS_BUMI || h >= SEA)) { const sl = 1 + 0.035 * (H[ti - 1] - H[ti + 1]); lit *= sl < 0.65 ? 0.65 : sl > 1.35 ? 1.35 : sl; }
      let r = COL[h * 3] * lit, g = COL[h * 3 + 1] * lit, b = COL[h * 3 + 2] * lit;
      if (IS_BUMI && h < SEA) { const s = pS[p] * 0.75; r += 175 * s; g += 215 * s; b += 255 * s; }
      let c = 0;
      if (!IS_JUP) {
        c = CL[row + ((nzWrap(lon + (IS_BUMI ? offC : off)) * TW) | 0)] / 255;
        if (c > 0.02) {
          const cl = (0.06 + 1.0 * dif) * 255, k = c * (IS_BUMI ? 0.78 : 0.9);
          r += (cl * 0.95 - r) * k; g += (cl * 0.98 - g) * k; b += (cl - b) * k;
        }
      }
      if (IS_BUMI && dif < 0.24) {
        const nl = NL[ti];
        if (nl) { const k = nl / 255 * (1 - dif / 0.24) * (1 - c); r += 255 * k; g += 188 * k; b += 105 * k; }
      }
      const rim = pRim[p] * (0.16 + 0.84 * clamp(dif + 0.12, 0, 1)) * RIMK;
      r += RIMC[0] * rim * 0.9; g += RIMC[1] * rim * 0.9; b += RIMC[2] * rim * 0.9;
      if (IS_JUP) { const limb = 0.6 + 0.4 * (1 - pRim[p] * 0.7); r *= limb; g *= limb; b *= limb; }
      d[p * 4] = r > 255 ? 255 : r; d[p * 4 + 1] = g > 255 ? 255 : g; d[p * 4 + 2] = b > 255 ? 255 : b; d[p * 4 + 3] = a;
    }
    sctx.putImageData(simg, 0, 0);
    lastRot = rotation;
  }

  let size = 0, dpr = 1;
  let time = 0, rot = IS_JUP ? 2.11 : IS_MARS ? 1.0 : 0.9;
  let mx = 0, my = 0, tx = 0, ty = 0;
  let visible = true, rafId = null, last = performance.now();

  function resize() {
    size = Math.max(240, wrap.clientWidth);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const want = clamp(Math.round(size * 0.2 * 2 * dpr * 0.9), 200, 560);
    if (want !== SP) { prepSphere(want); lastRot = -9; }
    if (reduceMotion || !rafId) draw();
  }

  function draw() {
    const k = Math.max(0.6, size / 900);
    const R = size * 0.2;
    const cx = size / 2 + mx;
    const cy = size / 2 + my;

    ctx.clearRect(0, 0, size, size);

    const orbitPoint = (o, t) => {
      const x = o.rx * R * Math.cos(t), y = o.ry * R * Math.sin(t);
      const c = Math.cos(o.tilt), s = Math.sin(o.tilt);
      return { x: cx + x * c - y * s, y: cy + x * s + y * c, depth: Math.sin(t) };
    };
    const ringPoint = (kk, th) => {
      const x = kk * R * Math.cos(th), y = kk * R * Q * Math.sin(th);
      return { x: cx + x * COS - y * SIN, y: cy + x * SIN + y * COS, depth: Math.sin(th) };
    };

    const drawSatellite = (p, o, scale, alpha) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(o.tilt);
      const s = scale * k * 1.1;
      ctx.scale(s, s);
      [-1, 1].forEach((sg) => {
        const x0 = sg < 0 ? -36 : 13;
        const pg = ctx.createLinearGradient(x0, -5, x0 + 23, 5);
        pg.addColorStop(0, '#2347A8'); pg.addColorStop(1, '#0B1B52');
        ctx.fillStyle = pg; ctx.fillRect(x0, -5.5, 23, 11);
        ctx.strokeStyle = 'rgba(150,190,255,0.55)'; ctx.lineWidth = 0.6;
        ctx.strokeRect(x0, -5.5, 23, 11);
        ctx.beginPath();
        for (let i = 1; i < 4; i++) { ctx.moveTo(x0 + i * 5.75, -5.5); ctx.lineTo(x0 + i * 5.75, 5.5); }
        ctx.moveTo(x0, 0); ctx.lineTo(x0 + 23, 0);
        ctx.stroke();
      });
      ctx.strokeStyle = '#A9B1C0'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(-8, 0); ctx.moveTo(8, 0); ctx.lineTo(13, 0); ctx.stroke();
      const bg = ctx.createLinearGradient(-8, -6, 8, 6);
      bg.addColorStop(0, '#F1D58A'); bg.addColorStop(0.5, '#C99A48'); bg.addColorStop(1, '#8D6726');
      ctx.fillStyle = bg; ctx.fillRect(-8, -6.5, 16, 13);
      ctx.strokeStyle = 'rgba(60,40,10,0.7)'; ctx.lineWidth = 0.8; ctx.strokeRect(-8, -6.5, 16, 13);
      ctx.strokeStyle = '#C9CFD9'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, 6.5); ctx.lineTo(0, 10); ctx.stroke();
      ctx.fillStyle = '#E4E8EE'; ctx.beginPath(); ctx.arc(0, 11.5, 3, 0, Math.PI); ctx.fill();
      ctx.restore();
    };

    // Cincin cahaya biru: pita tipis, garis menyala, kilau bergerak (gradien kerucut)
    const drawRings = (front) => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(cx, cy);
      ctx.rotate(TILT);
      const a0 = front ? 0 : Math.PI, a1 = front ? Math.PI : TAU;
      for (let i = 0; i < rings.length - 1; i++) {
        const km = (rings[i].k + rings[i + 1].k) / 2;
        ctx.beginPath(); ctx.ellipse(0, 0, km * R, km * R * Q, 0, a0, a1);
        ctx.lineWidth = (rings[i + 1].k - rings[i].k) * R * Q * 0.9;
        ctx.strokeStyle = 'rgba(40,120,255,0.05)'; ctx.stroke();
      }
      const sweep = time * 0.12;
      const paint = (rg, al) => {
        if (ctx.createConicGradient) {
          const g = ctx.createConicGradient(sweep + rg.ph, 0, 0);
          g.addColorStop(0, `rgba(170,240,255,${al})`);
          g.addColorStop(0.28, `rgba(40,120,255,${al * 0.35})`);
          g.addColorStop(0.55, `rgba(120,215,255,${al * 0.9})`);
          g.addColorStop(0.8, `rgba(40,120,255,${al * 0.3})`);
          g.addColorStop(1, `rgba(170,240,255,${al})`);
          return g;
        }
        return `rgba(100,200,255,${al * 0.6})`;
      };
      rings.forEach((rg) => {
        ctx.beginPath(); ctx.ellipse(0, 0, rg.k * R, rg.k * R * Q, 0, a0, a1);
        [[rg.w * 7 * k, 0.07], [rg.w * 2.6 * k, 0.2], [rg.w * 0.7 * k, 0.95]].forEach((p) => {
          ctx.lineWidth = p[0]; ctx.strokeStyle = paint(rg, p[1] * rg.a); ctx.stroke();
        });
      });
      ctx.restore();
    };

    const drawParticles = (front) => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i], s = Math.sin(p.th);
        if ((s >= 0) !== front) continue;
        const ex = p.k * R * Math.cos(p.th), ey = p.k * R * Q * s;
        ctx.fillStyle = `rgba(${p.c},${(p.a * (front ? 1 : 0.7)).toFixed(2)})`;
        const sz = p.s * k;
        ctx.fillRect(cx + ex * COS - ey * SIN - sz / 2, cy + ex * SIN + ey * COS - sz / 2, sz, sz);
      }
      ctx.restore();
    };

    const drawOrbs = (front) => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      orbs.forEach((o) => {
        const p = ringPoint(rings[o.ring].k, o.t);
        if ((p.depth >= 0) !== front) return;
        const gr = 15 * k;
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, gr);
        g.addColorStop(0, `rgba(${o.col},0.95)`); g.addColorStop(0.3, `rgba(${o.col},0.35)`); g.addColorStop(1, `rgba(${o.col},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, gr, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.arc(p.x, p.y, 2.2 * k, 0, TAU); ctx.fill();
      });
      ctx.restore();
    };

    const drawMoons = (front) => {
      moons.forEach((m, mi) => {
        const p = orbitPoint(m, m.t);
        if ((p.depth >= 0) !== front) return;
        const sc = 0.88 + 0.24 * (p.depth + 1) / 2, r = m.r * R * sc;
        ctx.save();
        if (m.gloss) {
          const hl = ctx.createRadialGradient(p.x, p.y, r, p.x, p.y, r * 2.1);
          hl.addColorStop(0, 'rgba(70,150,255,0.35)'); hl.addColorStop(1, 'rgba(70,150,255,0)');
          ctx.fillStyle = hl; ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.1, 0, TAU); ctx.fill();
        }
        const g2 = ctx.createRadialGradient(p.x - r * 0.45, p.y - r * 0.4, r * 0.08, p.x, p.y, r * 1.05);
        g2.addColorStop(0, m.c[0]); g2.addColorStop(0.55, m.c[1]); g2.addColorStop(1, m.c[2]);
        ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
        ctx.clip();
        if (m.crat) {
          const mr = seededRandom(40 + mi);
          for (let i = 0; i < 12; i++) {
            const a = mr() * TAU, d = Math.sqrt(mr()) * r * 0.85, cr = r * (0.05 + mr() * 0.12);
            ctx.fillStyle = `rgba(0,0,0,${(0.1 + mr() * 0.14).toFixed(2)})`;
            ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, cr, 0, TAU); ctx.fill();
          }
        }
        const sh = ctx.createRadialGradient(p.x - r * 0.5, p.y - r * 0.4, r * 0.3, p.x, p.y, r * 1.02);
        sh.addColorStop(0, 'rgba(2,5,14,0)'); sh.addColorStop(1, 'rgba(2,5,14,0.65)');
        ctx.fillStyle = sh; ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
        if (m.gloss) {
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.beginPath(); ctx.ellipse(p.x - r * 0.38, p.y - r * 0.42, r * 0.22, r * 0.13, -0.6, 0, TAU); ctx.fill();
        }
        ctx.restore();
      });
    };

    const main = orbits[0];
    const sat = orbitPoint(main, main.t);

    // --- Cahaya lembut di belakang semuanya
    const halo = ctx.createRadialGradient(cx, cy, R * 0.8, cx, cy, R * 2.5);
    halo.addColorStop(0, 'rgba(40,120,255,0.18)');
    halo.addColorStop(0.5, 'rgba(30,90,230,0.07)');
    halo.addColorStop(1, 'rgba(20,70,220,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, R * 2.5, 0, TAU); ctx.fill();

    // --- Belakang planet
    drawRings(false);
    drawParticles(false);
    drawOrbs(false);
    drawMoons(false);
    if (sat.depth < 0) drawSatellite(sat, main, 0.85 + 0.15 * (sat.depth + 1) / 2, 0.85);

    // --- Planet
    const atm = ctx.createRadialGradient(cx, cy, R * 0.97, cx, cy, R * 1.16);
    atm.addColorStop(0, ATM); atm.addColorStop(1, ATM.replace(/[\d.]+\)$/, '0)'));
    ctx.fillStyle = atm; ctx.beginPath(); ctx.arc(cx, cy, R * 1.16, 0, TAU); ctx.fill();
    if (texReady) {
      if (lastRot < 0 || Math.abs(rot - lastRot) > 0.0025) renderSphere(rot);
      ctx.save();
      ctx.globalAlpha = reduceMotion ? 1 : texAlpha;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(sphere, cx - R, cy - R, R * 2, R * 2);
      ctx.restore();
    }

    // --- Depan planet
    drawRings(true);
    drawParticles(true);

    if (sat.depth > 0) {
      const vis = clamp(sat.depth * 3, 0, 1);
      const dx = sat.x - cx, dy = sat.y - cy, len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      const fx = cx + ux * R * 0.5, fy = cy + uy * R * 0.5, half = R * 0.16;
      const px = -uy * half, py = ux * half;
      const beam = ctx.createLinearGradient(sat.x, sat.y, fx, fy);
      beam.addColorStop(0, `rgba(160,225,255,${(0.34 * vis).toFixed(3)})`);
      beam.addColorStop(1, `rgba(160,225,255,${(0.03 * vis).toFixed(3)})`);
      ctx.fillStyle = beam;
      ctx.beginPath(); ctx.moveTo(sat.x, sat.y); ctx.lineTo(fx + px, fy + py); ctx.lineTo(fx - px, fy - py); ctx.closePath(); ctx.fill();
      const pulse = reduceMotion ? 0 : Math.sin(time * 3);
      ctx.globalAlpha = vis * 0.7;
      ctx.strokeStyle = 'rgba(255,220,150,0.8)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(fx, fy, (8 + pulse * 2) * k * 1.3, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
      drawSatellite(sat, main, 0.95 + 0.1 * sat.depth, 1);
    }
    drawOrbs(true);
    drawMoons(true);
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    rot += dt * 0.03;
    if (texReady && texAlpha < 1) texAlpha = Math.min(1, texAlpha + dt * 1.2);
    orbits.forEach((o) => { o.t += o.speed * dt; });
    moons.forEach((m) => { m.t += m.speed * dt; });
    orbs.forEach((o) => { o.t += o.speed * dt; });
    parts.forEach((p) => { p.th += p.sp * dt; });
    mx += (tx - mx) * 0.06;
    my += (ty - my) * 0.06;
    draw();
    rafId = visible ? requestAnimationFrame(frame) : null;
  }

  function start() {
    if (rafId || reduceMotion) return;
    last = performance.now();
    rafId = requestAnimationFrame(frame);
  }

  new ResizeObserver(resize).observe(wrap);
  resize();
  setTimeout(generate, 0);

  if (reduceMotion) return;

  window.addEventListener('pointermove', (e) => {
    tx = (e.clientX / window.innerWidth - 0.5) * 14;
    ty = (e.clientY / window.innerHeight - 0.5) * 14;
  }, { passive: true });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      if (visible) start();
    }, { threshold: 0.05 }).observe(wrap);
  }
  start();
}

/* ---------- Planet raksasa bergaris di sudut kiri atas ---------- */
function initGiant() {
  const cv = document.getElementById('giant');
  if (!cv) return;
  const g = cv.getContext('2d');
  const N = 360;
  cv.width = cv.height = N;
  const img = g.createImageData(N, N);
  const TWg = 512, THg = 256, T = new Uint8Array(TWg * THg);
  const pLon = new Float32Array(N * N), pLat = new Float32Array(N * N), pRow = new Uint16Array(N * N);
  const pBase = new Float32Array(N * N), pLit = new Float32Array(N * N), pRim = new Float32Array(N * N), pA = new Uint8Array(N * N);
  const L = (() => { const l = [0.5, -0.35, 0.8], n = Math.hypot(l[0], l[1], l[2]); return l.map((x) => x / n); })();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const nx = (i + 0.5) / N * 2 - 1, ny = (j + 0.5) / N * 2 - 1, r2 = nx * nx + ny * ny, p = j * N + i;
    if (r2 >= 1) continue;
    const z = Math.sqrt(1 - r2), lat = Math.asin(ny);
    pLon[p] = Math.atan2(nx, z); pLat[p] = lat;
    pRow[p] = Math.floor((lat / Math.PI + 0.5) * (THg - 1));
    pBase[p] = 0.5 + 0.5 * Math.sin(lat * 9 + Math.sin(lat * 3) * 0.9);
    pLit[p] = 0.1 + 1.0 * clamp(nx * L[0] + ny * L[1] + z * L[2], 0, 1);
    pRim[p] = Math.pow(1 - z, 3) * 0.9;
    pA[p] = clamp((1 - Math.sqrt(r2)) * N * 0.5, 0, 1) * 255;
  }
  const LUT = nzLut([[0, 92, 70, 74], [0.35, 150, 128, 124], [0.6, 196, 206, 222], [0.85, 232, 240, 250], [1, 255, 255, 255]]);
  let ready = false, drift = 0, lastDraw = 0;

  (function gen() {
    const layers = nzLayers(seededRandom(77), 3, 2, 5);
    let y = 0;
    (function step() {
      const t0 = performance.now();
      while (y < THg && performance.now() - t0 < 8) {
        const v = (y + 0.5) / THg;
        for (let x = 0; x < TWg; x++) T[y * TWg + x] = nzFbm(layers, (x + 0.5) / TWg, v) * 255;
        y++;
      }
      if (y < THg) { setTimeout(step, 0); return; }
      ready = true; render();
    })();
  })();

  function render() {
    if (!ready) return;
    const d = img.data;
    for (let p = 0, n = N * N; p < n; p++) {
      const a = pA[p];
      if (!a) { d[p * 4 + 3] = 0; continue; }
      const u = nzWrap(pLon[p] / TAU + drift * (0.7 + 0.3 * Math.cos(pLat[p] * 2.2)));
      const nv = T[pRow[p] * TWg + ((u * TWg) | 0)] / 255;
      let t = pBase[p] * 0.7 + nv * 0.5 - 0.08; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const idx = (t * 255) | 0, lit = pLit[p], rim = pRim[p];
      const r = LUT[idx * 3] * lit + 40 * rim, gg = LUT[idx * 3 + 1] * lit + 110 * rim, b = LUT[idx * 3 + 2] * lit + 230 * rim;
      d[p * 4] = r > 255 ? 255 : r; d[p * 4 + 1] = gg > 255 ? 255 : gg; d[p * 4 + 2] = b > 255 ? 255 : b; d[p * 4 + 3] = a;
    }
    g.putImageData(img, 0, 0);
    cv.classList.add('ready');
  }

  if (reduceMotion) return;
  let visible = true, raf = null, prev = performance.now();
  function loop(now) {
    const dt = Math.min(0.1, (now - prev) / 1000); prev = now;
    drift += dt * 0.004;
    if (now - lastDraw > 66) { lastDraw = now; render(); }
    raf = visible ? requestAnimationFrame(loop) : null;
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible && !raf) { prev = performance.now(); raf = requestAnimationFrame(loop); } }).observe(cv);
  }
  raf = requestAnimationFrame(loop);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initGiant);
else initGiant();
