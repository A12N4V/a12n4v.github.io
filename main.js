// a12n4v.github.io
// The opening, then a run of posters. Each poster is one machine:
// 1. map      the network in loose squares; pick a line or a station
// 2. deha     marble statue; a lens (or the idle scan) shows the body inside
// 3. sema     3D bust in riso halftone; EEG lines that can be plucked
// 4. kula     two-colour woodcut; a graph whose nodes can be dragged
// 5. lineage  Wiener, Uexkull, Turing and Cajal, paired with the stations; the
//             line of squares along the bottom; the post-AI dream; the touch
// 6. hermes   the Semaphora mark, engraved and lit by the pointer
// 7. seams    dithered fades, and the retro wipes driven by the scroll
// Everything draws only while near the viewport, and holds still for
// prefers-reduced-motion (the pointer still works).
(() => {
  'use strict';

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const hash = (i, j) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const BAYER = [0, 48, 12, 60, 3, 51, 15, 63, 32, 16, 44, 28, 35, 19, 47, 31, 8, 56, 4, 52, 11, 59, 7, 55, 40, 24, 36, 20, 43, 27, 39, 23, 2, 50, 14, 62, 1, 49, 13, 61, 34, 18, 46, 30, 33, 17, 45, 29, 10, 58, 6, 54, 9, 57, 5, 53, 42, 26, 38, 22, 41, 25, 37, 21].map((b) => (b + 0.5) / 64);
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const TAU = Math.PI * 2;
  const images = new Map();
  const load = (src) => {
    if (!images.has(src)) images.set(src, new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }));
    return images.get(src);
  };
  const near = (el, cb, margin = '300px 0px') => { const io = new IntersectionObserver((es) => es.forEach((e) => cb(e.isIntersecting, e.target)), { rootMargin: margin }); io.observe(el); return io; };

  // shared GLSL: value noise, fbm and an 8x8 Bayer threshold
  const GLSL_LIB = `
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * n(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return v; }
float b2(vec2 a) { a = floor(a); return fract(a.x * 0.5 + a.y * a.y * 0.75); }
float b8(vec2 a) { return b2(a * 0.25) * 0.0625 + b2(a * 0.5) * 0.25 + b2(a); }`;
  function program(gl, frag) {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = {};
    for (let i = 0, k = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i < k; i++) { const name = gl.getActiveUniform(pr, i).name; u[name] = gl.getUniformLocation(pr, name); }
    return u;
  }
  function texture(gl, img) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((p) => gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    return t;
  }

  // ---- 0. the bar: index menu on small screens, out of the way while reading
  (() => {
    const bar = document.querySelector('.bar'), btn = bar && bar.querySelector('.bar__menu'), idx = document.getElementById('index');
    if (!bar) return;
    if (btn && idx) {
      const setOpen = (open) => {
        idx.hidden = !open; btn.setAttribute('aria-expanded', String(open)); btn.textContent = open ? 'Close' : 'Index';
        root.classList.toggle('index-open', open);
        if (open) idx.querySelector('a').focus(); else if (idx.contains(document.activeElement)) btn.focus();
      };
      btn.addEventListener('click', () => setOpen(idx.hidden));
      idx.addEventListener('click', (e) => { if (e.target.closest('a, button')) setOpen(false); }, true);
      addEventListener('keydown', (e) => { if (e.key === 'Escape' && !idx.hidden) setOpen(false); });
    }
    let lastY = scrollY; const begun = () => root.classList.toggle('is-scrolled', scrollY > 24); begun();
    addEventListener('scroll', () => {
      const y = scrollY, d = y - lastY; begun();
      if (Math.abs(d) > 8) { bar.classList.toggle('bar--away', d > 0 && y > 160 && (!idx || idx.hidden)); lastY = y; }
    }, { passive: true });
    bar.addEventListener('focusin', () => bar.classList.remove('bar--away'));
    const links = [...bar.querySelectorAll('.bar__nav a')];
    const spy = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) links.forEach((a) => { if (a.getAttribute('href') === '#' + e.target.id) a.removeAttribute('aria-current'); });
      else links.forEach((a) => (a.getAttribute('href') === '#' + e.target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    }), { rootMargin: '-45% 0px -50% 0px' });
    links.forEach((a) => { const sec = document.querySelector(a.getAttribute('href')); if (sec) spy.observe(sec); });
  })();

  // ---- shared: a drawing loop that runs only near the viewport --------------
  root.classList.add('js');
  // draw(t, dt) is called every frame, or only on demand when motion is reduced
  function runner(el, draw, margin = '60px 0px') {
    let on = false, raf = 0, last = 0, t = reduced ? 6 : 0; const host = el.closest('.stn'), live = () => on && !(host && host.classList.contains('is-off'));
    const frame = (now) => {
      raf = 0; const dt = reduced ? 0 : Math.min(0.05, (now - (last || now)) / 1000); last = now; t += dt;
      draw(t, dt);
      if (live() && !reduced && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (live() && !raf) { last = 0; raf = requestAnimationFrame(frame); } };
    near(el, (v) => { on = v; kick(); }, margin); if (host) host.addEventListener('stage', kick);
    addEventListener('resize', kick); document.addEventListener('visibilitychange', kick);
    return kick;
  }
  // pointer position inside an element, in CSS px
  function pointer(el, kick) {
    const p = { x: 0, y: 0, on: false };
    const set = (e) => { const r = el.getBoundingClientRect(); p.x = e.clientX - r.left; p.y = e.clientY - r.top; p.on = true; if (reduced) kick(); };
    el.addEventListener('pointermove', set); el.addEventListener('pointerdown', set);
    ['pointerleave', 'pointercancel'].forEach((n) => el.addEventListener(n, () => { p.on = false; if (reduced) kick(); }));
    return p;
  }
  const fitCanvas = (cv, max = 1.5) => {
    const s = Math.min(devicePixelRatio || 1, max), w = Math.max(1, Math.round(cv.clientWidth * s)), h = Math.max(1, Math.round(cv.clientHeight * s));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    return s;
  };
  // a full-poster shader over a set of images, loaded when the poster gets near
  function shaderPoster(sec, cv, frag, srcs, update) {
    let go = null; const api = { kick: () => go && go() };
    const io = near(sec, async (on) => {
      if (!on || go) return; go = () => {}; io.disconnect();
      const gl = cv.getContext('webgl', { antialias: false, alpha: true });
      if (!gl) return;
      try {
        const u = program(gl, frag), ims = await Promise.all(srcs.map(load));
        ims.forEach((im, i) => { gl.activeTexture(gl.TEXTURE0 + i); texture(gl, im); if (u['u_' + i]) gl.uniform1i(u['u_' + i], i); });
        sec.classList.add('gl');
        go = runner(sec, (t, dt) => {
          const s = fitCanvas(cv); gl.viewport(0, 0, cv.width, cv.height);
          gl.uniform2f(u.u_res, cv.width, cv.height); if (u.u_t) gl.uniform1f(u.u_t, t); if (u.u_s) gl.uniform1f(u.u_s, s);
          update(gl, u, s, t, dt); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        });
      } catch (e) { console.warn(sec.className, e.message); }
    }, '900px 0px');
    return api;
  }
  // where an image of a given aspect sits when contained in a slot, in canvas px
  function contain(slot, cv, aspect, s) {
    const a = slot.getBoundingClientRect(), b = cv.getBoundingClientRect(), w = Math.min(a.width, a.height * aspect), h = w / aspect;
    s /= b.width / cv.clientWidth || 1; // the ride scales whole stations as they come and go
    return [(a.left - b.left + (a.width - w) / 2) * s, (a.top - b.top + (a.height - h) / 2) * s, w * s, h * s];
  }
  const ease = (a, b, dt, k) => a + (b - a) * (reduced ? 1 : 1 - Math.exp(-dt * k));

  // ---- 1. map -----------------------------------------------------------------
  // The network as loose squares on black: every line is a run of cells on a ten
  // unit grid, every station an 11 x 11 sigil in a warm frame, and in the middle a
  // window that prints the picture of whichever station is picked, in five flat inks.
  (() => {
    const dlg = document.querySelector('dialog.map'); if (!dlg) return;
    const box = dlg.querySelector('.map__box'), sts = [...dlg.querySelectorAll('.st')], btns = [...dlg.querySelectorAll('[data-line]')];
    const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.className = 'map__net'; cv.setAttribute('aria-hidden', 'true'); box.prepend(cv);
    const INK = { M: '#f0391c', C: '#5b83ff', L: '#46b065' }, CREAM = '#f6efe0', HOT = '#f97f3a', WARM = '#4a4038';
    const SIGIL = {
      biology: '..#ooooo#../...#...#.../.....#...../...#...#.../..#ooooo#../..#.....#../..#ooooo#../...#...#.../.....#...../...#...#.../..#ooooo#..',
      maths: '##########./##......##./.##......o./..##......./...##....../....##...../...##....../..##......./.##......o./##......##./##########.',
      code: '.........../##........./.##......../..##......./...##....../....##...../...##....../..##......./.##..ooooo./##...ooooo./...........',
      irvine: '.....#...../...##o##.../.##ooooo##./###########/.#..#.#..#./.#..#.#..#./.#..#.#..#./.#..#.#..#./.#..#.#..#./###########/ooooooooooo',
      feedback: '...#####.../..#.....#../.#.......#./#.........#/#....o....#/#...ooo...#/#....o..#.#/#.......###/.#.......#./..#......../...#####...',
      sema: '.........../....#....../....#....../...#.#...../...#.#...o./###..#..#.#/.....#.#.../......##.../......#..../.........../ooooooooooo',
      kula: 'ooo.....ooo/o#o.....o#o/ooo.....ooo/...#...#.../....ooo..../....o#o..../....ooo..../...#...#.../ooo.....ooo/o#o.....o#o/ooo.....ooo',
      signs: '.........../...#####.../.##.....##./#...ooo...#/#..oo#oo..#/#..o###o..#/#..oo#oo..#/#...ooo...#/.##.....##./...#####.../...........',
      homonin: '....ooo..../....ooo..../.....o...../..#######../.#.#####.#./#..##o##..#/...#####.../...##.##.../...#...#.../...#...#.../..##...##..',
      twins: '.ooo...###./.ooo...###./..o.....#../ooooo.#####/o.o.o.#.#.#/..o.....#../..o.....#../.o.o...#.#./.o.o...#.#./.o.o...#.#./...........',
      ai: '..#..#..#../.#########./.#.......#./##...o...##/.#...o...#./.#.ooooo.#./.#...o...#./##...o...##/.#.......#./.#########./..#..#..#..',
    };
    Object.keys(SIGIL).forEach((k) => { SIGIL[k] = SIGIL[k].split('/'); });
    const PIC = { homonin: 'posters/deha.webp', twins: 'posters/deha-x.webp', sema: 'posters/bust.webp', kula: 'posters/kula.webp', signs: 'posters/hermes.webp' }, REST = 'persona-frons.webp';
    const RISO = [[8, 9, 20], [24, 44, 150], [56, 128, 70], [214, 196, 150], [240, 234, 222]];
    let line = '', over = null, cells = null, key = '', beat = 0, timer = 0, pic = null, asked = '';

    // print a picture small, in five inks, with grain in place of tone
    function print(name) {
      const src = 'assets/img/' + (PIC[name] || REST); if (src === asked) return; asked = src;
      load(src).then((im) => {
        if (asked !== src) return; const w = 125, h = 78, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true });
        const s = Math.max(w / im.naturalWidth, h / im.naturalHeight), dw = im.naturalWidth * s, dh = im.naturalHeight * s, tall = im.naturalHeight > im.naturalWidth;
        x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.drawImage(im, (w - dw) / 2, tall ? -dh * 0.04 : (h - dh) / 2, dw, dh);
        const px = x.getImageData(0, 0, w, h), d = px.data, L = []; for (let i = 0; i < d.length; i += 4) L.push(d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11);
        const so = [...L].sort((a, b) => a - b), lo = so[Math.floor(L.length * 0.03)], hi = so[Math.floor(L.length * 0.97)];
        L.forEach((v, i) => { const q = RISO[Math.round(clamp((v - lo) / Math.max(20, hi - lo) + (hash(i, 3) - 0.5) * 0.24) * 4)]; d[i * 4] = q[0]; d[i * 4 + 1] = q[1]; d[i * 4 + 2] = q[2]; d[i * 4 + 3] = 255; });
        x.putImageData(px, 0, 0); pic = c; if (reduced) draw();
      }).catch(() => {});
    }
    // walk each drawn path and keep the grid cells it crosses
    function walk(tall) {
      const u = tall ? 6 : 10;
      return [...dlg.querySelectorAll(`.map__svg--${tall ? 'tall' : 'wide'} .track`)].map((p) => {
        const out = [], len = p.getTotalLength(); let was = '';
        for (let s = 0; s <= len; s += 1) { const q = p.getPointAtLength(s), x = Math.round(q.x / u) * u, y = Math.round(q.y / u) * u, k = x + ',' + y; if (k !== was) { out.push(x, y); was = k; } }
        return { id: p.parentNode.dataset.ln, next: p.classList.contains('track--next'), u, pts: out };
      });
    }
    function draw() {
      const W = box.clientWidth, H = box.clientHeight, tall = innerWidth < 1280, s = Math.min(2, devicePixelRatio || 1); if (!W) return;
      const k = `${W}x${H}${tall}`; if (k !== key) { key = k; cells = walk(tall); cv.width = Math.round(W * s); cv.height = Math.round(H * s); }
      const f = tall ? 1 : W / 1200, lit = (id) => (over ? over.lines.includes(id) : !line || line === id), amp = reduced ? 0 : tall ? 0.45 : 0.8;
      g.setTransform(s, 0, 0, s, 0, 0); g.clearRect(0, 0, W, H); beat++;
      cells.forEach((c, n) => {
        const a = c.u * f * 0.78, m = c.pts.length / 2, reach = reduced ? m : beat * 5; g.fillStyle = INK[c.id];
        for (let i = 0; i < m && i < reach; i++) {
          const run = !reduced && ((i - beat + 9999) % 26) < 3, j = (q) => (hash(i * 7 + q + n * 991, beat) - 0.5) * 2 * amp;
          if (c.next && (i % 2 || (!reduced && hash(i + n * 77, beat >> 2) < 0.25))) continue;
          g.globalAlpha = lit(c.id) ? 1 : 0.18; g.fillStyle = run && lit(c.id) && !c.next ? CREAM : INK[c.id];
          g.fillRect(c.pts[i * 2] * f - a / 2 + j(1), c.pts[i * 2 + 1] * f - a / 2 + j(2), a, a);
        }
      });
      const b0 = tall && box.getBoundingClientRect();
      sts.forEach((el) => {
        const t = el.tile, hub = t.lines.length > 1, on = over ? over === t : !line || t.lines.includes(line), hot = over === t || (!over && !line && t.name === 'irvine');
        let x = t.x * f, y = t.y * f; const u = tall ? 2 : Math.max(3, Math.round((hub ? 5 : 4) * f)), n = 15 * u;
        if (tall) { const r = el.getBoundingClientRect(); x = t.c; y = r.top - b0.top + 22; if (hub) { x = 50; g.globalAlpha = on ? 1 : 0.25; g.fillStyle = CREAM; for (let i = 14; i <= 98; i += 6) g.fillRect(i, y - 2, 4.6, 4.6); } }
        x = Math.round(x - n / 2); y = Math.round(y - n / 2); g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(x - u, y - u, n + 2 * u, n + 2 * u);
        g.globalAlpha = on ? 1 : 0.25; g.fillStyle = hot ? HOT : WARM; g.fillRect(x, y, n, u); g.fillRect(x, y + n - u, n, u); g.fillRect(x, y, u, n); g.fillRect(x + n - u, y, u, n);
        if (hot) { g.fillRect(x - u, y - u, 2 * u, 2 * u); g.fillRect(x + n - u, y + n - u, 2 * u, 2 * u); }
        const G = SIGIL[t.name], buzz = !reduced && over === t;
        for (let j = 0; j < 11; j++) for (let i = 0; i < 11; i++) { const v = G[j][i]; if (v === '.') continue; g.fillStyle = v === 'o' ? CREAM : hub ? INK[t.lines[i % 3]] : INK[t.lines[0]]; const q = buzz ? (hash(i * 13 + j, beat) - 0.5) * u * 0.6 : 0; g.fillRect(x + (i + 2) * u + q, y + (j + 2) * u - q, u, u); }
      });
      if (!tall && pic) {
        const w = 250 * f, h = 156 * f, x = Math.round(640 * f - w / 2), y = Math.round(300 * f - h / 2), T = 9;
        g.globalAlpha = 1; g.imageSmoothingEnabled = false; g.drawImage(pic, x, y, w, h); g.fillStyle = WARM;
        for (const [a, b] of [[x - T, y - T], [x + w + T, y - T], [x - T, y + h + T], [x + w + T, y + h + T]]) { g.fillRect(a - 5, b, 11, 1); g.fillRect(a, b - 5, 1, 11); }
      }
      g.globalAlpha = 1;
    }
    const pick = (t) => { over = t; dlg.classList.toggle('is-over', !!t); sts.forEach((e) => e.classList.toggle('is-hot', e.tile === t)); print(t ? t.name : ''); if (reduced) draw(); };
    sts.forEach((el) => {
      const v = (n) => parseFloat(el.style.getPropertyValue(n)), a = el.querySelector('a');
      el.tile = { name: el.dataset.st, lines: el.dataset.on.split(' '), x: v('--x'), y: v('--y'), c: v('--c') };
      el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') pick(el.tile); }); el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') pick(null); });
      el.addEventListener('focusin', () => pick(el.tile)); el.addEventListener('focusout', () => pick(null));
      if (a) { el.classList.add('st--go'); el.addEventListener('click', (e) => { if (!e.target.closest('a')) a.click(); }); }
      else el.addEventListener('click', (e) => { if (e.pointerType !== 'mouse') pick(over === el.tile ? null : el.tile); });
    });
    btns.forEach((b) => b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') !== 'true'; line = on ? b.dataset.line : '';
      btns.forEach((o) => o.setAttribute('aria-pressed', String(on && o === b)));
      if (on) dlg.dataset.line = line; else delete dlg.dataset.line; if (reduced) draw();
    }));
    const open = () => { dlg.showModal(); dlg.scrollTop = 0; beat = 0; pick(null); draw(); clearInterval(timer); if (!reduced) timer = setInterval(() => { if (!document.hidden) draw(); }, 80); };
    document.querySelectorAll('.map__open').forEach((b) => b.addEventListener('click', open));
    dlg.addEventListener('close', () => clearInterval(timer)); addEventListener('resize', () => { if (dlg.open) draw(); });
    dlg.addEventListener('click', (ev) => { if (ev.target.closest('.map__x, a[href^="#"]')) dlg.close(); });
  })();

  // ---- 2. deha ----------------------------------------------------------------
  (() => {
    const sec = document.querySelector('.deha'); if (!sec) return;
    const cv = sec.querySelector('.layer'), slot = sec.querySelector('.slot'), btn = sec.querySelector('.deha__all'), D = 'assets/img/posters/';
    let k = 0, all = 0, open = false, x = 0, y = 0;
    const api = shaderPoster(sec, cv, `precision highp float;
uniform vec2 u_res, u_p, u_tilt; uniform vec4 u_r; uniform float u_t, u_s, u_k, u_all; uniform sampler2D u_0, u_1, u_2;
${GLSL_LIB}
float dep(vec2 q) { return texture2D(u_2, vec2(clamp(q.x, 0.002, 0.998) * 0.5, q.y)).r; }
float mat(vec2 q) { if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return 0.0; return texture2D(u_2, vec2(0.5 + clamp(q.x, 0.002, 0.998) * 0.5, q.y)).r; }
void main() {
  vec2 px = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y);
  vec2 q = (px - u_r.xy) / u_r.zw;
  q -= u_tilt * (dep(clamp(q, 0.0, 1.0)) - 0.55) * 0.055;
  float m = smoothstep(0.35, 0.65, mat(q));
  vec2 c = clamp(q, 0.0, 1.0);
  // marble, lit from wherever the pointer is
  vec3 a = texture2D(u_0, c).rgb;
  vec2 e = vec2(0.006, 0.0035);
  vec2 g = vec2(dep(c + vec2(e.x, 0.0)) - dep(c - vec2(e.x, 0.0)), dep(c + vec2(0.0, e.y)) - dep(c - vec2(0.0, e.y)));
  vec3 nrm = normalize(vec3(-g * 9.0, 1.0));
  vec2 to = (u_p - px) / u_r.w;
  float lit = pow(max(0.0, dot(nrm, normalize(vec3(to, 0.22)))), 2.0) * exp(-dot(to, to) * 7.0) * u_k;
  float edge = m * (1.0 - smoothstep(0.35, 0.95, mat(q + vec2(-0.012, 0.0)) * mat(q + vec2(0.012, 0.0))));
  vec3 marble = pow(a, vec3(1.08)) * vec3(0.98, 1.0, 1.06) + a * vec3(1.0, 0.32, 0.16) * lit * 1.5 + vec3(0.95, 0.16, 0.07) * edge * 0.5;
  // inside: vessels pulse outward from the heart
  vec3 b = texture2D(u_1, c).rgb;
  float d = length((c - vec2(0.46, 0.30)) * vec2(0.57, 1.0));
  float beat = exp(-pow(fract(d * 1.3 - u_t * 0.42) * 5.0, 2.0));
  float red = clamp(b.r - b.b, 0.0, 1.0);
  vec3 inside = b * 1.35 + vec3(1.0, 0.28, 0.12) * red * beat * 1.6;
  // what is open: a lens under the pointer, or a slice that scans while idle
  float wob = (n(px / u_s * 0.02 + u_t * 0.6) - 0.5) * 0.05;
  float lens = 1.0 - length(px - u_p) / (u_r.w * 0.19) + wob * 2.0;
  float sy = 0.5 - 0.5 * cos(u_t * 0.42), slice = 1.0 - abs(q.y - mix(0.08, 0.88, sy)) / 0.115;
  float f = max(mix(slice, lens, smoothstep(0.0, 1.0, u_k)), u_all * 3.0 - 1.0 - 2.0 * (1.0 - u_all) * fbm(c * vec2(5.0, 9.0)));
  float o = step(b8(px / (2.0 * u_s)) + 0.008, clamp(f * 5.0, 0.0, 1.0));
  float rim = exp(-pow(f * 70.0, 2.0)) * (1.0 - u_all);
  vec3 col = mix(marble, inside, o);
  float al = m;
  al = max(al, o * clamp(max(b.r, max(b.g, b.b)) * 1.6 - 0.12, 0.0, 1.0) * step(0.0, q.x) * step(q.x, 1.0) * step(0.0, q.y) * step(q.y, 1.0));
  float ring = rim * (u_k > 0.5 ? 1.0 : smoothstep(0.62, 0.3, abs(q.x - 0.5)));
  col = mix(col, vec3(0.25, 0.95, 1.0), ring * 0.85); al = max(al, ring * 0.85);
  gl_FragColor = vec4(min(col, 1.0) * al, al);
}`, [D + 'deha.webp', D + 'deha-x.webp', D + 'deha-m.webp'], (gl, u, s, t, dt) => {
      const r = contain(slot, cv, 0.57, s), over = p.on && p.x * s > r[0] - r[2] * 0.35;
      k = ease(k, over ? 1 : 0, dt, 5); all = ease(all, open ? 1 : 0, dt, 2.2);
      if (p.on) { x = ease(x, p.x, dt, 12); y = ease(y, p.y, dt, 12); }
      const w = cv.clientWidth, h = cv.clientHeight, idle = reduced ? 0 : Math.sin(t * 0.5) * 0.5;
      gl.uniform4f(u.u_r, ...r); gl.uniform2f(u.u_p, x * s, y * s); gl.uniform1f(u.u_k, k); gl.uniform1f(u.u_all, all);
      gl.uniform2f(u.u_tilt, (x / w * 2 - 1) * k + idle * (1 - k), (y / h * 2 - 1) * 0.4 * k);
    });
    const p = pointer(sec, api.kick);
    btn.addEventListener('click', () => { open = !open; btn.setAttribute('aria-pressed', String(open)); btn.textContent = open ? 'Back to marble' : 'See inside'; api.kick(); });
  })();

  // ---- 3. sema ----------------------------------------------------------------
  (() => {
    const sec = document.querySelector('.sema'); if (!sec) return;
    const cv = sec.querySelector('.sema__head'), lines = sec.querySelector('.sema__lines'), txt = sec.querySelector('.stn__txt'), g = lines.getContext('2d');
    // electrodes on the head surface, 10-20 positions (approximate)
    const EL = [['Fp1', -0.12, 0.756, 0.389], ['Fp2', 0.118, 0.755, 0.384], ['F7', -0.29, 0.729, 0.223], ['F3', -0.178, 0.921, 0.248], ['Fz', 0, 0.97, 0.251], ['F4', 0.172, 0.911, 0.241], ['F8', 0.28, 0.724, 0.216], ['T3', -0.365, 0.719, 0.02], ['C3', -0.252, 0.96, 0.02], ['Cz', 0, 1.015, 0.028], ['C4', 0.243, 0.947, 0.02], ['T4', 0.353, 0.715, 0.02], ['P3', -0.188, 0.939, -0.221], ['Pz', 0, 0.966, -0.208], ['P4', 0.187, 0.936, -0.218], ['O1', -0.133, 0.757, -0.389], ['O2', 0.132, 0.756, -0.387]];
    const CH = ['Fp1', 'F3', 'C3', 'P3', 'O1', 'Fz', 'Cz', 'Pz'].map((n) => EL.findIndex((e) => e[0] === n)), N = 180;
    const str = CH.map((e, i) => ({ e, i, u: new Float32Array(N), v: new Float32Array(N) }));
    // synthetic EEG: a few drifting rhythms, with alpha strongest at the back
    const eeg = (c, t) => { const al = [0.3, 0.4, 0.6, 1, 1.3, 0.35, 0.6, 1][c]; return al * Math.sin(t * 62 + c) * (0.55 + 0.45 * Math.sin(t * 1.7 + c * 2)) + 0.55 * Math.sin(t * 23 + c * 1.9) + 0.4 * Math.sin(t * 9.1 + c * 4.2) + 0.25 * Math.sin(t * 131 + c * 7); };
    let gl = null, U = null, count = 0, ry = -0.55, rx = 0.06, vy = 0, drag = null, started = false, M = null;
    const VERT = `attribute vec3 a; attribute vec3 nr; uniform mat3 u_m; uniform vec2 u_asp, u_off; uniform float u_ps; varying vec3 vn; varying vec3 vp;
void main() { vec3 q = u_m * (a + vec3(0.0, -0.02, 0.0)); vn = u_m * nr; vp = a; float w = 3.6 - q.z; gl_Position = vec4((q.xy * 3.25 * u_asp) + u_off * w, (q.z * -0.8 + 0.0) * w * 0.5, w); gl_PointSize = u_ps / w; }`;
    const FRAG = `precision highp float; varying vec3 vn; varying vec3 vp; uniform float u_mode, u_cell, u_t, u_lvl;
float dots(vec2 p, float a, float c) { float s = sin(a), k = cos(a); vec2 q = mat2(k, -s, s, k) * p / c; return length(fract(q) - 0.5) * 1.35; }
void main() {
  vec3 ink = vec3(0.075, 0.08, 0.55), bone = vec3(0.965, 0.937, 0.878), pink = vec3(1.0, 0.36, 0.615);
  if (u_mode > 1.5) { vec2 p = gl_PointCoord - 0.5; float d = length(p); if (d > 0.5) discard; gl_FragColor = vec4(d > 0.36 ? ink : mix(vec3(1.0, 0.86, 0.2), vec3(1.0), u_lvl), 1.0); return; }
  if (u_mode > 0.5) { gl_FragColor = vec4(pink, 1.0); return; }
  vec3 n = normalize(vn);
  float key = max(0.0, dot(n, normalize(vec3(-0.55, 0.65, 0.75)))), rim = pow(1.0 - max(0.0, n.z), 2.2) * max(0.0, n.x * 0.8 + 0.35);
  float L = clamp(key * 1.12 + 0.04, 0.0, 1.0);
  vec3 col = ink;
  if (dots(gl_FragCoord.xy + u_cell * 0.4, 1.3, u_cell) < sqrt(clamp(rim * 1.5 + 0.16 * (1.0 - L), 0.0, 1.0))) col = pink;
  if (dots(gl_FragCoord.xy, 0.4, u_cell) < sqrt(L) * 1.02 - 0.06) col = bone;
  gl_FragColor = vec4(col, 1.0);
}`;
    async function start() {
      gl = cv.getContext('webgl', { antialias: true, alpha: true }); if (!gl) { sec.classList.add('is-still'); return; }
      const buf = await (await fetch('assets/img/posters/bust.bin')).arrayBuffer(), [nv, ni] = new Uint32Array(buf, 0, 2);
      const sh = (ty, src) => { const s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
      gl.bindAttribLocation(pr, 0, 'a'); gl.bindAttribLocation(pr, 1, 'nr'); gl.linkProgram(pr); gl.useProgram(pr);
      const mk = (ty, d) => { const b = gl.createBuffer(); gl.bindBuffer(ty, b); gl.bufferData(ty, d, gl.STATIC_DRAW); return b; };
      const pos = mk(gl.ARRAY_BUFFER, new Uint8Array(buf, 8, nv * 6)), nor = mk(gl.ARRAY_BUFFER, new Uint8Array(buf, 8 + nv * 6, nv * 4)), pts = mk(gl.ARRAY_BUFFER, new Float32Array(EL.flatMap((e) => e.slice(1))));
      mk(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(buf, 8 + nv * 10, ni * 2));
      U = {}; ['u_m', 'u_asp', 'u_off', 'u_ps', 'u_mode', 'u_cell', 'u_t', 'u_lvl'].forEach((n) => (U[n] = gl.getUniformLocation(pr, n)));
      U.mesh = () => { gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.bindBuffer(gl.ARRAY_BUFFER, pos); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, nor); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 4, 0); };
      U.pts = () => { gl.disableVertexAttribArray(1); gl.bindBuffer(gl.ARRAY_BUFFER, pts); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); };
      count = ni; gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); kick();
    }
    const project = (e) => { // the same transform as the vertex shader, to CSS px in the section
      const a = [EL[e][1], EL[e][2] - 0.02, EL[e][3]], q = [0, 1, 2].map((r) => M.m[r] * a[0] + M.m[r + 3] * a[1] + M.m[r + 6] * a[2]), w = 3.6 - q[2];
      return [M.x + (q[0] * 3.25 * M.ax / w * 0.5 + 0.5) * M.w, M.y + (0.5 - q[1] * 3.25 * M.ay / w * 0.5) * M.h, q[2]];
    };
    function draw(t, dt) {
      if (!drag) { ry += vy * dt; vy *= Math.exp(-dt * 1.6); if (!reduced) ry += dt * 0.16; }
      const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
      const m = [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy];
      const A = cv.getBoundingClientRect(), b = lines.getBoundingClientRect(), z = b.width / lines.clientWidth || 1, a = { width: A.width / z, height: A.height / z }, asp = a.width / a.height, fit = Math.min(1, asp / 0.86) * 0.98;
      M = { m, x: (A.left - b.left) / z, y: (A.top - b.top) / z, w: a.width, h: a.height, ax: fit / asp, ay: fit };
      if (U) {
        const s = fitCanvas(cv, 2); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix3fv(U.u_m, false, m); gl.uniform2f(U.u_asp, M.ax, M.ay); gl.uniform1f(U.u_cell, 6.5 * s); gl.uniform1f(U.u_ps, 62 * s * fit * Math.min(1, a.height / 700));
        U.mesh(); gl.uniform1f(U.u_mode, 1); gl.uniform2f(U.u_off, -16 / a.width * 2, -7 / a.height * 2); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
        gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniform1f(U.u_mode, 0); gl.uniform2f(U.u_off, 0, 0); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
        U.pts(); gl.uniform1f(U.u_mode, 2); EL.forEach((_, i) => { gl.uniform1f(U.u_lvl, clamp(eeg(i % 8, t * 0.16) * 0.8)); gl.drawArrays(gl.POINTS, i, 1); });
      }
      const s = fitCanvas(lines, 2), W = lines.clientWidth, H = lines.clientHeight, small = W < 900, top = small ? M.y + M.h * 0.1 : H * 0.3, gap = (small ? M.h * 0.8 : H * 0.62) / 8;
      g.setTransform(s, 0, 0, s, 0, 0); g.clearRect(0, 0, W, H); g.strokeStyle = g.fillStyle = '#f6efe0'; g.lineJoin = 'round'; g.font = '11px "JetBrains Mono", monospace';
      const hx = M.x + M.w / 2, tb = txt.getBoundingClientRect(), tx = (tb.left - b.left) / z - 20, ty = (tb.top - b.top) / z - 24;
      str.forEach((c) => {
        const { u, v } = c; c.y = top + c.i * gap;
        for (let k = 0; k < 3 && dt; k++) { for (let j = 1; j < N - 1; j++) v[j] = (v[j] + (u[j - 1] + u[j + 1] - 2 * u[j]) * 0.32) * 0.985; for (let j = 1; j < N - 1; j++) u[j] += v[j]; }
        g.lineWidth = 1.6; g.beginPath();
        const st = W > 1200 ? 3 : 2, end = !small && c.y + gap * 0.5 > ty ? tx : W;
        for (let x = 0; x <= end; x += st) {
          const f = x / W * (N - 1), j = Math.floor(f), pl = u[j] + ((u[j + 1] || 0) - u[j]) * (f - j), away = Math.abs(x - hx);
          const y = c.y + eeg(c.i, t * 0.16 - away * 0.0011) * gap * 0.2 + pl; x ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.stroke();
        const n = EL[c.e][0], lx = small ? 8 : 14; g.fillStyle = '#1b1fd1'; g.fillRect(lx - 4, c.y - 9, 34, 18); g.fillStyle = '#f6efe0'; g.fillText(n, lx, c.y + 4);
        const [ex, ey] = project(c.e); g.lineWidth = 1; g.beginPath(); g.moveTo(ex, ey); g.bezierCurveTo(ex - 60, ey - 40, hx - M.w * 0.42, c.y - 30, hx - M.w * 0.46, c.y); g.stroke();
      });
    }
    const kick = runner(sec, draw);
    const io = near(sec, (on) => { if (on && !started) { started = true; io.disconnect(); start().catch((e) => console.warn('spanda', e.message)); } }, '900px 0px');
    // drag turns the head; crossing a line plucks it
    cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.x; ry += dx * 0.008; vy = vy * 0.6 + dx * 0.008 * 60 * 0.4; rx = clamp(rx + (e.clientY - drag.y) * 0.004, -0.35, 0.45); drag = { x: e.clientX, y: e.clientY }; if (reduced) kick(); });
    ['pointerup', 'pointercancel'].forEach((n) => cv.addEventListener(n, () => { drag = null; }));
    let py = null;
    sec.addEventListener('pointermove', (e) => {
      const r = sec.getBoundingClientRect(), y = e.clientY - r.top, x = (e.clientX - r.left) / r.width * (N - 1);
      if (py !== null && !drag && !reduced) str.forEach((c) => { if ((py - c.y) * (y - c.y) <= 0 && py !== y) { const a = clamp((y - py) * 1.6, -46, 46); for (let j = 1; j < N - 1; j++) c.u[j] += a * Math.exp(-((j - x) ** 2) / 14); } });
      py = y;
    });
    sec.addEventListener('pointerleave', () => { py = null; });
  })();

  // ---- 4. kula ------------------------------------------------------------------
  (() => {
    const sec = document.querySelector('.kula'); if (!sec) return;
    const slot = sec.querySelector('.slot'), pr = sec.querySelector('.kula__print'), cv = sec.querySelector('.kula__graph'), g = cv.getContext('2d');
    let x = 0, y = 0, k = 0;
    // the print has two inks, so light is just the inks trading places
    const api = shaderPoster(slot, pr, `precision highp float; uniform vec2 u_res, u_p; uniform float u_t, u_s, u_k; uniform sampler2D u_0;
${GLSL_LIB}
void main() {
  vec2 px = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y);
  float sa = u_res.x / u_res.y, ia = 1.791; vec2 sz = sa > ia ? vec2(1.0, ia / sa) : vec2(sa / ia, 1.0);
  vec2 q = 0.5 + (px / u_res - 0.5) * sz; q.y = sa > ia ? 1.0 - (1.0 - px.y / u_res.y) * sz.y : q.y;
  float boil = floor(u_t * 5.0);
  q += (vec2(n(q * 46.0 + boil * 7.1), n(q * 46.0 + 31.0 + boil * 3.7)) - 0.5) * 0.0032;
  float ink = 1.0 - smoothstep(0.42, 0.58, texture2D(u_0, q).r);
  vec2 c = (q - vec2(0.5, 0.30)) * vec2(ia, 1.0); float r = length(c), a = atan(c.y, c.x);
  // two beams turn about the sun
  float beam = abs(fract((a + u_t * 0.22) / 3.14159265) - 0.5) * 2.0;
  float sw = step(beam, 0.17) * step(0.262, r + (n(vec2(a * 9.0, boil)) - 0.5) * 0.01);
  float hole = step(length(px - u_p) / u_s + (n(px / u_s * 0.05 + boil) - 0.5) * 16.0, 92.0 * u_k);
  ink = abs(ink - abs(sw - hole));
  vec2 e = min(px, u_res - px) / u_res;
  ink *= step(b8(px / (2.0 * u_s)) + 0.01, clamp(min(e.x * 7.0, e.y * 9.0), 0.0, 1.0));
  gl_FragColor = vec4(vec3(0.078, 0.063, 0.04) * ink, ink);
}`, ['assets/img/posters/kula.webp'], (gl, u, s, t, dt) => {
      k = ease(k, p.on && !held ? 1 : 0, dt, 6); if (p.on) { x = ease(x, p.x, dt, 14); y = ease(y, p.y, dt, 14); }
      gl.uniform2f(u.u_p, x * s, y * s); gl.uniform1f(u.u_k, k);
    });
    const p = pointer(slot, () => { api.kick(); kick(); });
    // the kinds of thing Kula links together
    const NODE = [['commit', 0.5, 0.26, 30], ['file', 0.25, 0.4, 24], ['function', 0.7, 0.42, 26], ['call', 0.86, 0.22, 18], ['note', 0.14, 0.2, 18], ['memory', 0.84, 0.64, 22], ['agent', 0.52, 0.62, 28], ['fence', 0.2, 0.66, 20], ['task', 0.42, 0.84, 20]].map(([n, hx, hy, r]) => ({ n, hx, hy, r, x: 0, y: 0, vx: 0, vy: 0 }));
    const LINK = [[0, 1], [0, 2], [1, 2], [2, 3], [1, 4], [2, 5], [5, 6], [6, 7], [6, 8], [7, 1], [6, 2]];
    let held = null, w = 0, h = 0;
    function draw(t, dt) {
      const s = fitCanvas(cv, 2), W = cv.clientWidth, H = cv.clientHeight, z = clamp(W / 760, 0.72, 1.15);
      if (W !== w || H !== h) { w = W; h = H; NODE.forEach((a) => { a.x = a.hx * W; a.y = a.hy * H; a.vx = a.vy = 0; }); }
      NODE.forEach((a, i) => {
        if (a === held) { a.vx = (p.x - a.x) * 0.5; a.vy = (p.y - a.y) * 0.5; a.x = p.x; a.y = p.y; return; }
        if (!dt) return;
        a.fx = (a.hx * W + Math.sin(t * 0.7 + i * 2) * 9 - a.x) * 9; a.fy = (a.hy * H + Math.cos(t * 0.6 + i * 3) * 9 - a.y) * 9;
      });
      if (dt) {
        LINK.forEach(([i, j]) => { const a = NODE[i], b = NODE[j], L = Math.hypot((a.hx - b.hx) * W, (a.hy - b.hy) * H), dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = (d - L) * 14 / d; a.fx += dx * f; a.fy += dy * f; b.fx -= dx * f; b.fy -= dy * f; });
        NODE.forEach((a) => { if (a === held) return; const q = Math.exp(-dt * 3); a.vx = (a.vx + a.fx * dt) * q; a.vy = (a.vy + a.fy * dt) * q; a.x += a.vx * dt; a.y += a.vy * dt; });
      }
      g.setTransform(s, 0, 0, s, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = 'round';
      [['#fdb52c', 15], ['#14100a', 6]].forEach(([c, lw]) => { g.strokeStyle = c; g.lineWidth = lw * z; LINK.forEach(([i, j]) => { g.beginPath(); g.moveTo(NODE[i].x, NODE[i].y); g.lineTo(NODE[j].x, NODE[j].y); g.stroke(); }); });
      LINK.forEach(([i, j], e) => { const f = (t * 0.35 + e * 0.37) % 1, a = NODE[i], b = NODE[j]; g.fillStyle = '#e5381b'; g.beginPath(); g.arc(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, 6.5 * z, 0, TAU); g.fill(); });
      g.textAlign = 'center'; g.textBaseline = 'middle';
      NODE.forEach((a) => {
        const r = a.r * 1.55 * z; g.font = `700 ${Math.round(15 * Math.max(z, 0.85))}px "JetBrains Mono", monospace`;
        g.fillStyle = '#14100a'; g.beginPath(); g.arc(a.x, a.y, r + 5, 0, TAU); g.fill(); g.fillStyle = a === held ? '#e5381b' : '#fdb52c'; g.beginPath(); g.arc(a.x, a.y, r, 0, TAU); g.fill();
        const tw = g.measureText(a.n).width + 12; g.fillStyle = '#14100a'; g.fillRect(a.x - tw / 2, a.y - 11, tw, 22); g.fillStyle = '#fff3d6'; g.fillText(a.n, a.x, a.y + 1);
      });
    }
    const kick = runner(slot, draw);
    const hit = (e) => { const r = cv.getBoundingClientRect(), a = e.clientX - r.left, b = e.clientY - r.top; return NODE.find((q) => Math.hypot(q.x - a, q.y - b) < q.r * 1.6 + 8); };
    cv.addEventListener('pointerdown', (e) => { held = hit(e) || null; if (held) cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', (e) => { cv.style.cursor = held ? 'grabbing' : hit(e) ? 'grab' : ''; });
    ['pointerup', 'pointercancel'].forEach((n) => cv.addEventListener(n, () => { held = null; if (reduced) kick(); }));
    cv.addEventListener('touchstart', (e) => { if (hit(e.touches[0])) e.preventDefault(); }, { passive: false });
  })();

  // ---- 5. ink machines, one per world ---------------------------------------------------
  // Each draws gray (ink) and red (accent) on white; the result is thresholded
  // against the Bayer matrix into the poster's own three inks.
  const ACC = (a) => `rgba(255,0,0,${a})`, GRAY = (a) => `rgba(0,0,0,${a})`;
  const circle = (g, x, y, r) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); };
  const seg = (g, pts) => { g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); };
  const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const AT = { x: 0.57, y: 0.55, k: 1 }; // where the machine sits, as a share of the screen
  const EMB = {
    // Wiener: a wheel chases a goal. Error drives it, velocity damps it, and the
    // strip below records the response.
    wiener: { init: () => ({ a: 0, v: 0, goal: 0.9, next: 3, hist: [] }),
      draw(g, w, h, t, st, dt, p) {
        const S = Math.min(w / 2.7, h * AT.k / 2.6), X = w * AT.x, Y = h * AT.y; g.setTransform(S, 0, 0, S, X, Y); const lw = 1 / S;
        if (p) { const x = (p.x - X) / S, y = (p.y - Y) / S; st.goal = Math.atan2(x, -y); } else if (t > st.next) { st.next = t + 4; st.goal = wrapPi(st.goal + 1.7); }
        for (let i = 0; i < 4; i++) { const e = wrapPi(st.goal - st.a); st.v += (e * 26 - st.v * 2.6) * dt / 4; st.a += st.v * dt / 4; }
        const err = wrapPi(st.goal - st.a); st.hist.push(err); if (st.hist.length > 220) st.hist.shift();
        g.strokeStyle = g.fillStyle = GRAY(1);
        g.lineWidth = lw * 9; circle(g, 0, 0, 1); g.stroke(); g.lineWidth = lw * 2; circle(g, 0, 0, 0.88); g.stroke(); circle(g, 0, 0, 0.3); g.stroke();
        for (let i = 0; i < 24; i++) { // 24 petal spokes
          const a = st.a + i * TAU / 24, sx = Math.sin(a), sy = -Math.cos(a), px = -sy, py = sx; g.fillStyle = i ? GRAY(i % 2 ? 0.75 : 1) : ACC(1);
          const b = i ? 0.03 : 0.07; g.beginPath(); g.moveTo(sx * 0.3, sy * 0.3); g.lineTo(sx * 0.6 + px * b, sy * 0.6 + py * b); g.lineTo(sx * 0.86, sy * 0.86); g.lineTo(sx * 0.6 - px * b, sy * 0.6 - py * b); g.closePath(); g.fill();
        }
        // the error, as an arc from where it is to where it should be
        g.strokeStyle = ACC(1); g.lineWidth = lw * 7; g.beginPath(); g.arc(0, 0, 1.13, st.a - Math.PI / 2, st.a - Math.PI / 2 + err, err < 0); g.stroke();
        g.fillStyle = ACC(1); circle(g, Math.sin(st.goal) * 1.13, -Math.cos(st.goal) * 1.13, 0.075); g.fill();
        g.fillStyle = GRAY(1); circle(g, 0, 0, 0.13); g.fill();
        g.strokeStyle = ACC(1); g.lineWidth = lw * 2.5; seg(g, st.hist.map((e, i) => [-0.24 + i / 220 * 0.48, -e * 0.08]));
      } },

    // von Uexkull: the bubble is the creature's Umwelt. A thing outside it leaves
    // no mark; inside, perception runs to the creature and action runs back.
    uexkull: { init() { const r = (i) => hash(i, 5); return { a: 0, x: 0, y: 0, see: 0, dots: Array.from({ length: 84 }, (_, i) => [r(i) * 4.8 - 3, r(i + 99) * 5 - 2.2, r(i + 7) * TAU, 0.03 + r(i + 40) * 0.05, i % 3]) }; },
      draw(g, w, h, t, st, dt, p) {
        const S = Math.min(w / 2.7, h * AT.k / 2.3), X0 = w * AT.x, oy = h * AT.y; g.setTransform(S, 0, 0, S, X0, oy); const lw = 1 / S;
        const ox = p ? (p.x - X0) / S : Math.cos(t * 0.45) * 1.05, oyy = p ? (p.y - oy) / S : Math.sin(t * 0.9) * 0.6;
        const dx = ox - st.x, dy = oyy - st.y, d = Math.hypot(dx, dy), R = 0.86 + Math.sin(t * 1.3) * 0.015, inn = d < R;
        st.see += ((inn ? 1 : 0) - st.see) * Math.min(1, dt * 7 || 1);
        if (inn) { st.a += wrapPi(Math.atan2(dy, dx) - st.a) * dt * 5; if (d > 0.42) { st.x += dx * dt * 0.7; st.y += dy * dt * 0.7; } } else { st.a += dt * 0.35; }
        st.x += (0 - st.x) * dt * 0.35; st.y += (0 - st.y) * dt * 0.35;
        g.fillStyle = GRAY(0.16); circle(g, st.x, st.y, R); g.fill();
        g.strokeStyle = GRAY(1); g.lineWidth = lw * 3; g.beginPath(); for (let i = 0; i <= 120; i++) { const a = i / 120 * TAU, q = R + Math.sin(a * 7 + t * 1.6) * 0.012 + Math.sin(a * 3 - t) * 0.015; g.lineTo(st.x + Math.cos(a) * q, st.y + Math.sin(a) * q); } g.stroke();
        g.lineWidth = lw; [0.62, 0.4].forEach((q) => { circle(g, st.x, st.y, R * q); g.stroke(); });
        st.dots.forEach(([x, y, a, r, k], i) => { // everything else in the meadow
          const X = x + Math.sin(t * 0.3 + a) * 0.12, Y = y + Math.cos(t * 0.25 + a) * 0.12, near1 = Math.hypot(X - st.x, Y - st.y) < R;
          g.fillStyle = GRAY(near1 ? 1 : 0.13); g.strokeStyle = GRAY(1); g.lineWidth = lw * 2;
          if (!near1) { circle(g, X, Y, r * 0.6); g.fill(); return; }
          if (k === 0) { circle(g, X, Y, r); g.fill(); } else if (k === 1) { circle(g, X, Y, r); g.stroke(); } else { seg(g, [[X - r, Y], [X + r, Y]]); seg(g, [[X, Y - r], [X, Y + r]]); }
        });
        const hx = st.x + Math.cos(st.a) * 0.2, hy = st.y + Math.sin(st.a) * 0.2;
        if (st.see > 0.05) { // the functional circle
          const nx = -dy / (d || 1), ny = dx / (d || 1); g.lineWidth = lw * 3; g.strokeStyle = ACC(st.see);
          [1, -1].forEach((q) => { g.setLineDash([lw * 7, lw * 7]); g.lineDashOffset = q * t * lw * 34 * -1; g.beginPath(); g.moveTo(q > 0 ? ox : hx, q > 0 ? oyy : hy); g.quadraticCurveTo((ox + hx) / 2 + nx * 0.3 * q, (oyy + hy) / 2 + ny * 0.3 * q, q > 0 ? hx : ox, q > 0 ? hy : oyy); g.stroke(); }); g.setLineDash([]);
        }
        g.fillStyle = ACC(0.18 + st.see * 0.82); circle(g, ox, oyy, 0.05 + st.see * 0.06); g.fill();
        g.save(); g.translate(st.x, st.y); g.rotate(st.a); g.strokeStyle = g.fillStyle = GRAY(1); g.lineWidth = lw * 3; // the tick
        for (let i = 0; i < 4; i++) [1, -1].forEach((q) => { const lx = 0.1 - i * 0.07, sw = Math.sin(t * 7 + i * 1.6 + q) * 0.025; seg(g, [[lx, q * 0.08], [lx + 0.05 - i * 0.03 + sw, q * 0.2], [lx + 0.09 - i * 0.05 + sw, q * 0.27]]); });
        g.beginPath(); g.ellipse(-0.05, 0, 0.17, 0.12, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(0.13, 0, 0.06, 0.05, 0, 0, TAU); g.fill();
        g.restore();
      } },

    // Turing: Gray-Scott reaction-diffusion; the pointer drops in the activator.
    turing: { init(w, h) {
        const n = w * h, st = { U: new Float32Array(n).fill(1), V: new Float32Array(n), U2: new Float32Array(n), V2: new Float32Array(n), id: null };
        for (let k = 0, m = Math.round(n / 620); k < m; k++) EMB.turing.seed(st, w, h, hash(k, 3) * w, h * hash(k, 8), 3 + k % 3);
        return st;
      },
      seed(st, w, h, cx, cy, s) { cx = Math.floor(cx); cy = Math.floor(cy); for (let y = -s; y <= s; y++) for (let x = -s; x <= s; x++) { if (x * x + y * y > s * s) continue; const i = ((cy + y + h) % h) * w + ((cx + x + w) % w); st.U[i] = 0.5; st.V[i] = 0.28; } },
      draw(g, w, h, t, st, dt, p) {
        if (p) EMB.turing.seed(st, w, h, p.x, p.y, 3);
        const F = 0.0367, k = 0.0649, its = reduced && !p ? 40 : (st.age = (st.age || 0) + 1) < 260 ? 12 : 7;
        for (let it = 0; it < its; it++) {
          const { U, V, U2, V2 } = st;
          for (let y = 0; y < h; y++) {
            const yu = ((y - 1 + h) % h) * w, yd = ((y + 1) % h) * w, yc = y * w;
            for (let x = 0; x < w; x++) {
              const xl = x ? x - 1 : w - 1, xr = x === w - 1 ? 0 : x + 1, i = yc + x, u = U[i], v = V[i];
              const lu = U[yc + xl] + U[yc + xr] + U[yu + x] + U[yd + x] - 4 * u, lv = V[yc + xl] + V[yc + xr] + V[yu + x] + V[yd + x] - 4 * v, uvv = u * v * v;
              U2[i] = u + (0.2 * lu - uvv + F * (1 - u)); V2[i] = v + (0.1 * lv + uvv - (F + k) * v);
            }
          }
          st.U = U2; st.U2 = U; st.V = V2; st.V2 = V;
        }
        if (!st.id) st.id = g.createImageData(w, h);
        const d = st.id.data, V = st.V;
        for (let i = 0; i < w * h; i++) { const c = 255 * (1 - clamp(V[i] * 4.2 - 0.12)); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = c; d[i * 4 + 3] = 255; }
        g.setTransform(1, 0, 0, 1, 0, 0); g.putImageData(st.id, 0, 0);
      } },

    // Cajal: pyramidal neurons grown by recursive branching. Spikes run down each
    // axon; a click plants another cell.
    cajal: { init: () => ({ cells: [{ x: AT.x, y: AT.y + 0.22 * AT.k, s: 11, age: 0, z: AT.k }, { x: AT.x - 0.24, y: AT.y + 0.05, s: 5, age: -1.5, z: 0.45 }, { x: 0.92, y: AT.y + 0.1, s: 23, age: -2.5, z: 0.5 }] }),
      plant(st, w, h, p) { st.cells.push({ x: p.x / w, y: p.y / h, s: Math.floor(p.x * 7 + p.y * 13) % 997, age: reduced ? 9 : 0, z: 0.55 }); if (st.cells.length > 8) st.cells.splice(1, 1); },
      draw(g, w, h, t, st, dt, p) {
        st.cells.forEach((c) => {
          c.age += dt; const S = Math.min(w * 0.8, h * 0.6) * c.z, lw = 1 / S, grow = reduced ? 1 : clamp(c.age / 5); if (grow <= 0) return;
          g.setTransform(S, 0, 0, S, c.x * w, c.y * h);
          const r = (id, k) => hash(id * 7 + k, c.s), lean = p ? clamp((p.x / w - c.x) * 0.22, -0.12, 0.12) : 0;
          g.strokeStyle = GRAY(1);
          const branch = (id, x, y, a, len, d, D, start) => {
            const span = 0.9 / D, f = clamp((grow - start) / span); if (f <= 0) return;
            const aa = a + 0.05 * Math.sin(t * 0.8 + d * 1.7) + lean * (D - d) * 0.35, l = len * f, x2 = x + Math.cos(aa) * l, y2 = y + Math.sin(aa) * l;
            g.lineWidth = lw * Math.max(1, d * 0.8 * c.z + 0.2); seg(g, [[x, y], [x2, y2]]);
            if (d <= 1) { g.fillStyle = GRAY(0.9); circle(g, x2, y2, 0.012); g.fill(); return; }
            if (f < 1) return;
            const n = r(id, 0) < 0.25 ? 3 : 2;
            for (let i = 0; i < n; i++) branch(id * 4 + i + 1, x2, y2, aa + (i - (n - 1) / 2) * (0.5 + r(id, i + 1) * 0.35), len * (0.62 + r(id, i + 5) * 0.16), d - 1, D, start + span);
          };
          branch(1, 0, -0.1, -Math.PI / 2 + (r(0, 1) - 0.5) * 0.12, 0.34, 7, 7, 0);
          for (let i = 0; i < 4; i++) branch(1e4 + i, (i - 1.5) * 0.06, 0.05, Math.PI / 2 + (i - 1.5) * 0.75 + (r(0, i + 2) - 0.5) * 0.3, 0.16, 4, 7, 0.1);
          g.lineWidth = lw * 2.4; seg(g, [[0, 0.08], [0.02, 3]]);
          g.fillStyle = GRAY(1); g.beginPath(); g.moveTo(0, -0.14); g.lineTo(-0.1, 0.08); g.lineTo(0.1, 0.08); g.closePath(); g.fill();
          const k = (t * 0.45 + r(0, 9)) % 1.6; if (k < 1 && grow >= 1) { g.fillStyle = ACC(1); circle(g, 0.01, 0.1 + k * 1.3, 0.045); g.fill(); circle(g, 0, 0, 0.05 * (1 - k)); g.fill(); }
        });
      } },
  };
  // ---- 5b. the ride ----------------------------------------------------------------
  // One pinned stage. `pos` is the place on the line: 0 to 3 are the stations, 4 is
  // the tunnel mouth into post-AI. Each world is an ink machine; the next one opens
  // out of the vanishing point as a tunnel mouth while the last one rushes past.
  const line = { pos: 0 };
  (() => {
    const sec = document.querySelector('.ride'); if (!sec) return;
    const stage = sec.querySelector('.ride__stage'), cv = sec.querySelector('.ride__art'), g = cv.getContext('2d');
    // ink, accent, paper, rail. `x` is where the track vanishes; `r` is how coarse the machine runs
    const WORLD = [
      { k: 'wiener', x: 0.68, r: 1, ink: ['#140504', '#ffe9d6', '#f0391c', '#140504'] },
      { k: 'turing', x: 0.68, r: 2, ink: ['#7d1408', '#7d1408', '#000000', '#e8e2d9'] },
      { k: 'uexkull', x: 0.3, r: 1, ink: ['#8d92ff', '#ffd83d', '#1b1fd1', '#f6efe0'] },
      { k: 'cajal', x: 0.7, r: 1, ink: ['#d27a10', '#e5381b', '#fdb52c', '#14100a'] },
    ].map((m) => { const off = document.createElement('canvas'); return { ...m, e: EMB[m.k], ink: m.ink.map(rgb), off, og: off.getContext('2d', { willReadFrequently: true }), st: null }; });
    const stns = [...sec.querySelectorAll('.stn')].map((el) => ({ el, vis: el.querySelector('.stn__vis'), word: el.querySelector('.word') }));
    const tc = document.createElement('canvas'), tg = tc.getContext('2d', { willReadFrequently: true });
    let w = 0, h = 0, W = 0, H = 0, cell = 3, small = false, noise = null, out = null, vel = 0, first = true, hy = 0.47;
    const at = () => { // where the scroll says the train should be, with a dwell at each stop
      const q = -sec.getBoundingClientRect().top / Math.max(1, sec.offsetHeight - innerHeight) * 4;
      if (q < 0) return Math.max(-0.6, q * 0.3); if (q >= 4) return 4;
      const i = Math.floor(q); return reduced ? Math.round(q) : i + smooth(0.2, 0.8, q - i);
    };
    const run = (m, t, dt, q) => {
      const c = m.og, mw = Math.ceil(w / m.r), mh = Math.ceil(h / m.r);
      Object.assign(AT, small ? { x: 0.5, y: 0.32, k: 0.66 } : { x: m.x, y: 0.47, k: 0.92 });
      if (!m.st) { m.off.width = mw; m.off.height = mh; m.st = m.e.init(mw, mh); }
      c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#fff'; c.fillRect(0, 0, mw, mh); c.lineCap = c.lineJoin = 'round'; c.setLineDash([]);
      if (reduced && !m.st.ran) { m.st.ran = true; if (m.k === 'turing') for (let i = 0; i < 50; i++) m.e.draw(c, mw, mh, t, m.st, 0); }
      m.e.draw(c, mw, mh, t, m.st, reduced && m.k === 'wiener' ? 0.2 : dt, q && { x: q.x / m.r, y: q.y / m.r });
      return c.getImageData(0, 0, mw, mh);
    };
    // rails, sleepers and gantries in perspective. Black is rail, red is a signal.
    function track(vx, vy, bend, dist, t) {
      tg.setTransform(1, 0, 0, 1, 0, 0); tg.clearRect(0, 0, w, h); tg.fillStyle = tg.strokeStyle = '#000'; tg.lineCap = 'butt';
      const G = (h - vy) * 1.02, K = Math.min(w * (small ? 0.24 : 0.13), h * 0.24), far = 30;
      const X = (x, z) => vx + x * K / z + bend * w * ((1 - 1 / z) - 1) * 0.9, Y = (z, y = 0) => vy + (G - y * K) / z; // y is height above the ballast
      const quad = (a, b, z0, z1) => { tg.beginPath(); tg.moveTo(X(a, z0), Y(z0)); tg.lineTo(X(b, z0), Y(z0)); tg.lineTo(X(b, z1), Y(z1)); tg.lineTo(X(a, z1), Y(z1)); tg.closePath(); tg.fill(); };
      tg.globalAlpha = 1; for (let z = 0.8 - dist % 0.8; z < 20; z += 0.8) if (z > 0.6) quad(-1.7, 1.7, z, z + 0.26);
      [-1, 1].forEach((s) => { for (let z = 0.8; z < far; z *= 1.25) quad(s - 0.11, s + 0.11, z, z * 1.27); });
      for (let n = Math.floor(dist / 8), i = 0; i < 5; i++) { // gantries, one every eight lengths, so none stands close at a stop
        const z = (n + i + 1) * 8 - dist - 1.2; if (z < 0.5) continue;
        const lw = Math.max(1, K * 0.13 / z), a = X(-3.6, z), b = X(3.6, z), y0 = Y(z), y1 = Y(z, 8.4);
        tg.lineWidth = lw; tg.beginPath(); tg.moveTo(a, y0); tg.lineTo(a, y1); tg.lineTo(b, y1); tg.lineTo(b, y0); tg.stroke();
        tg.lineWidth = Math.max(1, lw * 0.5); tg.beginPath(); tg.moveTo(a, Y(z, 7.7)); tg.lineTo(b, Y(z, 7.7)); for (let k = 0; k < 8; k++) { const x0 = X(-3.6 + k * 0.9, z), x1 = X(-3.6 + k * 0.9 + 0.9, z); tg.moveTo(x0, Y(z, k % 2 ? 8.4 : 7.7)); tg.lineTo(x1, Y(z, k % 2 ? 7.7 : 8.4)); } tg.stroke();
        tg.fillStyle = (t * 1.4 + n + i) % 2 < 1 ? '#f00' : '#000'; [a, b].forEach((x) => { tg.beginPath(); tg.arc(x, Y(z, 5.4), Math.max(1, K * 0.24 / z), 0, TAU); tg.fill(); }); tg.fillStyle = '#000';
      }
      return tg.getImageData(0, 0, w, h).data;
    }
    const BARS = ['#f6efe0', '#ffd83d', '#19d8ff', '#3bd16f', '#ff5c9d', '#e8321a', '#1b1fd1'].map(rgb);
    const kick = runner(sec, (t, dt) => {
      W = cv.clientWidth; H = cv.clientHeight; small = W <= 900; cell = W < 600 ? 2 : 3; hy = small ? 0.32 : 0.47;
      const nw = Math.max(60, Math.ceil(W / cell)), nh = Math.max(60, Math.ceil(H / cell));
      if (nw !== w || Math.abs(nh - h) > (small ? 60 : 0)) { // phones change height as their bars slide away
        w = cv.width = tc.width = nw; h = cv.height = tc.height = nh; out = g.createImageData(w, h); WORLD.forEach((m) => { m.st = null; });
        noise = new Float32Array(w * h); const v = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), a = smooth(0, 1, x - i), b = smooth(0, 1, y - j), k = (p, q) => hash(p + s, q); return (k(i, j) * (1 - a) + k(i + 1, j) * a) * (1 - b) + (k(i, j + 1) * (1 - a) + k(i + 1, j + 1) * a) * b; };
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) noise[y * w + x] = (v(x / 26, y / 26, 9) - 0.5) * 0.2 + (v(x / 7, y / 7, 27) - 0.5) * 0.07 + (BAYER[(y & 7) * 8 + (x & 7)] - 0.5) * 0.07;
      }
      const goal = at(), was = line.pos; line.pos = first || reduced ? goal : ease(line.pos, goal, dt, 6); first = false;
      if (Math.abs(goal - line.pos) < 0.0006) line.pos = goal;
      const pos = line.pos, a = clamp(Math.floor(pos), 0, 3), f = clamp(pos - a), done = pos >= 3.995;
      vel = ease(vel, dt ? Math.min(3, Math.abs(pos - was) / dt) : 0, dt, 10);
      stage.classList.toggle('is-done', done);
      const vxs = small ? 0.5 : (a === 3 ? WORLD[3].x + (0.74 - WORLD[3].x) * smooth(0, 0.8, f) : WORLD[a].x + (WORLD[a + 1].x - WORLD[a].x) * smooth(0, 1, f));
      const bend = Math.sin(f * Math.PI) * (a % 2 ? -0.1 : 0.1), sway = reduced ? 0 : Math.sin(t * 0.7) * 0.002 + Math.sin(t * 31) * 0.0012 * Math.min(1, vel), VX = (vxs + sway) * w, VY = hy * h;
      // the stations: subjects come up out of the vanishing point and pass on the right
      const on = pos < 3.7 ? clamp(Math.round(pos), 0, 3) : -1;
      stns.forEach((s, i) => {
        const d = i - pos, live = d < 0.62 && d > -0.44, k = d > 0 ? 3 : 1.8, z = 1 / Math.max(0.08, 1 + d * k), was = s.live; s.live = live;
        const here = i === on && Math.abs(d) < 0.32; if (here !== s.on) { s.on = here; s.el.classList.toggle('is-on', here); }
        if (live !== was) { s.el.classList.toggle('is-off', !live); s.el.dispatchEvent(new Event('stage')); }
        if (!live || !s.word) return;
        const wx = small ? 0 : (vxs - WORLD[i].x) * W, o = d > 0 ? clamp((0.62 - d) * 6) : clamp((d + 0.44) * 6), side = i === 2 ? -1 : 1;
        s.vis.style.transform = d ? `translate(${(wx + (d < 0 ? side * (z - 1) * W * 0.3 : 0)).toFixed(1)}px, ${(sway * H * 1.5).toFixed(1)}px) scale(${z.toFixed(4)})` : ''; s.vis.style.opacity = o;
        const u = 1 / Math.max(0.1, 1 + d * (d > 0 ? 4 : 1.5)); s.word.style.transform = d ? `translate(${(wx * 0.6).toFixed(1)}px, ${(d < 0 ? (u - 1) * -H * 0.45 : 0).toFixed(1)}px) scale(${u.toFixed(4)})` : ''; s.word.style.opacity = d > 0 ? clamp((0.5 - d) * 6) : clamp((d + 0.4) * 6);
      });
      if (done) return;
      // the two worlds in sight
      const q = p.on ? { x: p.x / cell, y: p.y / cell } : null, m0 = WORLD[a], m1 = f > 0.1 ? WORLD[a + 1] : null, open = f > 0.1;
      const zoom = (d) => 1 / Math.max(0.12, 1 + d * (d > 0 ? 2.2 : 1.35)), R = !open ? -1 : f > 0.8 ? 9 : 0.16 / (1 - f / 0.84) - 0.18;
      const A = R < 3 ? run(m0, t, dt, on === a ? q : null) : null, B = m1 ? run(m1, t, dt, on === a + 1 ? q : null) : null;
      const z0 = zoom(a - pos), z1 = zoom(a + 1 - pos), T = track(VX, VY, bend, (pos + 1) * 24, t), d = out.data;
      const cx0 = (small ? 0.5 : m0.x) * w, cx1 = m1 ? (small ? 0.5 : m1.x) * w : 0, tk = Math.floor(t * 14), tearing = clamp(vel - 0.35);
      const lip = 0.012 + 0.05 * clamp(R), CLEAR = -1;
      for (let y = 0, n = 0; y < h; y++) {
        const dy = (y - VY) / h, row = y >> 1, r1 = hash(row, tk), tear = tearing > 0 && r1 < 0.5 * tearing ? Math.round((hash(tk, row) - 0.5) * 60 * tearing) : 0;
        const bar = tearing > 0.1 && hash(y >> 2, tk + 7) < 0.05 * tearing, sy0 = Math.floor(VY + (y - VY) / z0), sy1 = Math.floor(VY + (y - VY) / z1);
        for (let x = 0; x < w; x++, n++) {
          const i = n * 4; let next = false, edge = false;
          if (open) { const dx = Math.abs(x - VX) / h, m = (dy < 0 ? Math.sqrt(dx * dx + dy * dy) : Math.max(dx, dy * 1.35)) + noise[n] * (0.25 + Math.min(1, Math.max(0, R))); next = m < R; edge = !next && m < R + lip; }
          const W0 = next ? m1 : m0, src = next ? B : A, th = BAYER[(y & 7) * 8 + (x & 7)]; let c;
          const ta = T[i + 3];
          if (next && !m1) { d[i + 3] = 0; continue; }                        // the last mouth opens onto post-AI
          if (edge) c = m0.ink[3];
          else if (bar) c = BARS[Math.floor((x + tk * 9) / (w / 7)) % 7];
          else if (ta && ta / 255 > th) c = T[i] > 128 ? W0.ink[1] : W0.ink[3];
          else if (!src) c = W0.ink[2];
          else {
            const z = next ? z1 : z0, iw = src.width, ih = src.height; let sx = Math.floor((next ? cx1 : cx0) + (x + tear - VX) / z) , sy = next ? sy1 : sy0;
            if (W0.r > 1) { sx = Math.floor(sx / W0.r); sy = Math.floor(sy / W0.r); sx = ((sx % iw) + iw) % iw; sy = ((sy % ih) + ih) % ih; }
            if (sx < 0 || sy < 0 || sx >= iw || sy >= ih) c = W0.ink[2];
            else { const j = (sy * iw + sx) * 4, r = src.data[j] / 255, gg = src.data[j + 1] / 255; c = r - gg > th ? W0.ink[1] : 1 - r > th ? W0.ink[0] : W0.ink[2]; }
          }
          d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
        }
      }
      g.putImageData(out, 0, 0);
    }, '0px 0px');
    const p = pointer(stage, kick);
    if (reduced) addEventListener('scroll', kick, { passive: true });
    stage.addEventListener('click', (ev) => { const m = WORLD[3]; if (Math.round(line.pos) !== 3 || !m.st || ev.target.closest('a, button')) return; Object.assign(AT, { k: 0.92 }); const r = cv.getBoundingClientRect(); m.e.plant(m.st, w, h, { x: (ev.clientX - r.left) / cell, y: (ev.clientY - r.top) / cell }); if (reduced) kick(); });
    // keyboard: a control inside a station brings that station in
    const go = (i, how) => scrollTo({ top: scrollY + sec.getBoundingClientRect().top + i / 4 * (sec.offsetHeight - innerHeight), behavior: how });
    stns.forEach((s, i) => s.el.addEventListener('focusin', () => { if (Math.round(at()) !== i || Math.abs(at() - i) > 0.2) go(i, 'auto'); }));
  })();

  // ---- 5c. the line along the bottom ----------------------------------------------
  (() => {
    const nav = document.querySelector('.line'); if (!nav) return;
    const st = nav.querySelector('.line__st'), as = [...st.querySelectorAll('a')], ride = document.querySelector('.ride');
    const touch = document.querySelector('.touch'), art = document.getElementById('articles'), con = document.getElementById('contact'), cv = document.createElement('canvas'), g = cv.getContext('2d');
    cv.className = 'line__sq'; cv.setAttribute('aria-hidden', 'true'); st.before(cv);
    // the line as loose squares: a block of nine at each station, a single file between.
    // They fill as you travel and never quite sit still; the faster the ride, the more they shake.
    let shake = 0, beat = 0, last = -1;
    function squares() {
      const w = st.clientWidth, h = 32, s = Math.min(2, devicePixelRatio || 1), n = as.length, seg = w / n, u = w < 600 ? 6 : 8, gap = w < 600 ? 2 : 3, a = u + gap, q = Math.max(0, last), now = Math.round(q); if (!w) return;
      if (cv.width !== Math.round(w * s)) { cv.width = Math.round(w * s); cv.height = h * s; cv.style.width = w + 'px'; cv.style.left = st.offsetLeft + 'px'; }
      g.setTransform(s, 0, 0, s, 0, 0); g.clearRect(0, 0, w, h); beat++;
      const amp = reduced ? 0 : 0.7 + Math.min(3, shake * 60); shake *= 0.75;
      const sq = (x, y, at, k, hot) => {
        const on = at <= q + 0.02, j = (m) => (hash(k * 7 + m, beat) - 0.5) * 2 * amp * (hot ? 1.5 : 1), front = !reduced && !on && at < q + 0.3 && hash(k, beat + 5) < 0.3;
        g.fillStyle = hot && on ? '#ffd83d' : on || front ? '#f0391c' : '#5a5048'; g.fillRect(x - u / 2 + j(1), y - u / 2 + j(2), u, u);
      };
      for (let i = 0; i < n; i++) {
        const cx = (i + 0.5) * seg; for (let k = 0; k < 9; k++) sq(cx + (k % 3 - 1) * a, h / 2 + (Math.floor(k / 3) - 1) * a, i, i * 40 + k, i === now);
        if (i < n - 1) { const from = cx + a * 2, room = seg - a * 4, m = Math.max(1, Math.floor(room / a) + 1); for (let k = 0; k < m; k++) { const x = from + (m > 1 ? k * room / (m - 1) : room / 2); sq(x, h / 2, i + (x - cx) / seg, i * 40 + 9 + k, false); } }
      }
    }
    if (!reduced) setInterval(() => { if (!document.hidden && nav.classList.contains('is-up')) squares(); }, 80);
    let busy = 0;
    function tick() {
      busy = 0; const vh = innerHeight, top = (e) => e.getBoundingClientRect().top;
      nav.classList.toggle('is-up', top(ride) < vh * 0.35);
      const e = touch.getBoundingClientRect(), c = top(con);
      const rr = ride.getBoundingClientRect(); if (rr.bottom <= 0) line.pos = 4; else if (rr.top >= vh) line.pos = 0; // jumped clean past it
      let q = line.pos; if (q >= 3.99) q = c < vh ? 5 + clamp(1 - c / (vh * 0.7)) : 4 + smooth(0, 1, clamp((vh * 1.15 - e.bottom + vh * 0) / (vh * 0.9)));
      q = Math.max(0, q); if (q !== last) { shake = Math.max(shake, Math.min(1, last < 0 ? 0 : Math.abs(q - last)));
        const near1 = Math.round(q); last = q; if (reduced) squares();
        as.forEach((l, i) => { if (i === near1) l.setAttribute('aria-current', 'step'); else l.removeAttribute('aria-current'); });
      }
      if (Math.abs(line.pos - (line.seen || 0)) > 0.0005) { line.seen = line.pos; ask(); }
    }
    const ask = () => { if (!busy) busy = requestAnimationFrame(tick); };
    addEventListener('scroll', () => { ask(); setTimeout(ask, 250); setTimeout(ask, 700); }, { passive: true }); addEventListener('resize', () => { ask(); if (reduced) squares(); }); ask();
  })();

  // ---- 5d. post-AI: the track runs on into the dream ---------------------------------
  // Frames from Google's DeepDream notebook (2015): the sky, then the sky dreamt at
  // deeper and deeper layers, ending in the zoom's frame 29 (dogs, pagodas).
  (() => {
    const post = document.querySelector('.post'); if (!post) return;
    const dc = post.querySelector('.dream'), txt = post.querySelector('.post__txt'), VOCAB = ['dog', 'eye', 'eyes', 'pagoda', 'slug', 'bird', 'fur', 'feather', 'temple', 'iris', 'spiral', 'scales', 'dogslug', 'tower', 'snout', 'eye'], words = [];
    post.querySelectorAll('[data-hallucinate], .drift li').forEach((el) => {
      const text = el.textContent, sr = document.createElement('span'), vis = document.createElement('span');
      sr.className = 'sr'; sr.textContent = text; vis.setAttribute('aria-hidden', 'true');
      text.split(/(\s+)/).forEach((x) => { if (!x || /^\s+$/.test(x)) { vis.append(x); return; } const s = document.createElement('span'); s.className = 'hw'; s.textContent = x; s.dataset.w = x; vis.append(s); words.push(s); });
      el.textContent = ''; el.append(sr, vis);
    });
    // the drifting lines swap words only among themselves, like a cut-up
    const DRIFT = words.filter((s) => s.closest('.drift')).map((s) => s.dataset.w);
    let key = '';
    function hallucinate(amount, t) {
      const b = Math.floor(scrollY / 40) + (reduced ? 0 : Math.floor(t * 2.6)), k = amount > 0.01 ? b : 'awake'; if (k === key) return; key = k;
      words.forEach((s, i) => {
        const swap = !reduced && hash(i, b) < amount * 0.4, x = swap ? (s.closest('.drift') ? DRIFT : VOCAB)[Math.floor(hash(i + 3e4, b) * (s.closest('.drift') ? DRIFT : VOCAB).length)] : s.dataset.w;
        if (s.textContent !== x) s.textContent = x; s.classList.toggle('hw--swap', swap);
        s.style.transform = amount > 0.02 && !reduced ? `translate(${((hash(i, b + 1) - 0.5) * amount * 8).toFixed(1)}px, ${((hash(i + 1e4, b) - 0.5) * amount * 6).toFixed(1)}px) rotate(${((hash(i + 2e4, b) - 0.5) * amount * 7).toFixed(1)}deg)` : '';
      });
    }
    const FRAG = `precision highp float;
uniform vec2 u_res; uniform float u_t, u_z, u_a, u_d, u_x, u_z0, u_z1, u_run, u_vx; uniform sampler2D u_f0, u_f1;
${GLSL_LIB}
vec3 frame(sampler2D s, vec2 uv, float z) {
  float sa = u_res.x / u_res.y, ia = 1.78; vec2 k = sa > ia ? vec2(1.0, ia / sa) : vec2(sa / ia, 1.0);
  return texture2D(s, 0.5 + (uv - 0.5) * k / z).rgb;
}
void main() {
  vec2 fc = gl_FragCoord.xy, uv = vec2(fc.x / u_res.x, 1.0 - fc.y / u_res.y), p = (fc - 0.5 * u_res) / min(u_res.x, u_res.y);
  float r = length(p), an = atan(p.y, p.x), b = b8(fc);
  vec2 lp = vec2(log(r + 0.02) * 1.2 - u_z, an / 3.14159 * 2.0), q = vec2(fbm(lp * 2.0 + u_t * 0.05), fbm(lp * 2.0 + 4.1 - u_t * 0.04));
  float f = fbm(lp * 3.0 + 2.6 * q);
  vec2 w = uv + (q - 0.5) * 0.03 * u_a;
  vec3 col = mix(frame(u_f0, w, u_z0), frame(u_f1, w, u_z1), u_x);
  col = mix(col, col * (0.7 + 0.6 * f), 0.35 * u_a);
  col = floor(col * 4.0 + b) / 4.0;
  // the dissolve: large blocks first, finer as it completes
  float m = step(h(floor(fc / mix(26.0, 2.0, u_d))), u_d * 1.04) * step(0.004, u_d);
  col *= m * (1.0 - 0.62 * exp(-pow((uv.y - 0.45) / 0.2, 2.0))); // darker behind the title
  // the track, straight ahead, bending as the dream takes hold
  vec2 g = (fc / u_res.y - vec2(u_vx * u_res.x / u_res.y, 0.53)) + (q - 0.5) * vec2(0.5, 0.12) * u_a;
  if (g.y < -0.004) {
    float z = 0.53 / -g.y, x = g.x * z / 0.24, fade = exp(-z * 0.05);
    float rail = 1.0 - step(0.1, abs(abs(x) - 1.0)), tie = step(abs(x), 1.7) * step(fract((z + u_run) / 0.8), 0.33) * step(z, 18.0);
    float ink = max(rail, tie) * step(b + 0.01, fade * 1.15);
    col = mix(col, u_a > 0.02 ? mix(vec3(0.91, 0.886, 0.85), 1.0 - col, u_a * 0.6) : vec3(0.91, 0.886, 0.85), ink);
  }
  gl_FragColor = vec4(col, 1.0);
}`;
    const gl = dc.getContext('webgl', { antialias: false }); let u = null, tex = [];
    if (gl) try { u = program(gl, FRAG); gl.uniform1i(u.u_f0, 0); gl.uniform1i(u.u_f1, 1); } catch (e) { console.warn('dream', e.message); }
    const io = near(post, (on) => { if (!on || !u) return; io.disconnect(); Promise.all([0, 1, 2, 3, 4].map((i) => load(`assets/dream/frames/${i}.jpg`))).then((ims) => { tex = ims.map((im) => { gl.activeTexture(gl.TEXTURE0); return texture(gl, im); }); kick(); }).catch(() => {}); }, '900px 0px');
    const kick = runner(post, (t) => {
      if (line.pos < 3.05 && post.getBoundingClientRect().top > -innerHeight * 1.4) return; // still hidden behind the ride
      const vh = innerHeight, room = post.offsetHeight - vh, start = 1.5 * vh, q = clamp((-post.getBoundingClientRect().top - start) / (room - start)); // 0 as the ride ends, 1 as it leaves
      const wake = 1 - smooth(0.7, 0.82, q), d = tex.length ? smooth(0.1, 0.5, q) * wake : 0, a = smooth(0.25, 0.65, q) * wake;
      post.style.setProperty('--dream', a.toFixed(3)); hallucinate(a, t); line.run = line.pos * 14 + q * 40 + (reduced ? 0 : t * 0.5);
      txt.style.opacity = u ? (1 - smooth(0.93, 1, q)).toFixed(2) : ''; if (!u) return;
      const cell = innerWidth < 600 ? 1.5 : 2.5, w = Math.round(dc.clientWidth / cell), h = Math.round(dc.clientHeight / cell); if (dc.width !== w || dc.height !== h) { dc.width = w; dc.height = h; gl.viewport(0, 0, w, h); }
      if (tex.length) {
        const fq = clamp((q - 0.1) / 0.8) * 4, i = Math.min(3, Math.floor(fq)), x = fq - i;
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[i + 1]);
        gl.uniform1f(u.u_x, smooth(0.45, 1, x)); gl.uniform1f(u.u_z0, 1 + 0.45 * x); gl.uniform1f(u.u_z1, 1 + 0.1 * x);
      }
      gl.uniform2f(u.u_res, w, h); gl.uniform1f(u.u_t, reduced ? 0 : t); gl.uniform1f(u.u_vx, innerWidth <= 900 ? 0.5 : 0.74); gl.uniform1f(u.u_z, q * 5); gl.uniform1f(u.u_a, a); gl.uniform1f(u.u_d, reduced ? d * 0.6 : d); gl.uniform1f(u.u_run, line.run);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });
    if (reduced) addEventListener('scroll', kick, { passive: true });
  })();

  // ---- 5e. the touch: a finger, a phone, and the body answering --------------------
  // The camera backs out of the dream's track and finds it playing on a phone. Four
  // registered frames from Homonin's Touch sequence follow: the arm reaches out of the
  // dark in dither; contact lights the phone; vessels, nerves, then muscle and bone
  // run back down the arm from the fingertip; and it all goes to dust before Articles.
  (() => {
    const sec = document.querySelector('.touch'); if (!sec) return;
    const cv = sec.querySelector('.layer');
    const FRAG = `precision highp float;
uniform vec2 u_res, u_c; uniform float u_t, u_q, u_s, u_turn, u_unit, u_run, u_e, u_all; uniform sampler2D u_f0, u_f1, u_f2, u_f3, u_f4;
${GLSL_LIB}
float sm(float a, float b, float x) { return smoothstep(a, b, x); }
void main() {
  vec2 fc = gl_FragCoord.xy, s = (vec2(fc.x, u_res.y - fc.y) - 0.5 * u_res) * u_s;
  vec2 px = u_c + vec2(s.x * cos(u_turn) + s.y * sin(u_turn), -s.x * sin(u_turn) + s.y * cos(u_turn)), uv = (px + vec2(1045.0, 315.0)) / vec2(1600.0, 893.0);
  // o: the same point in the phone's upright pixels; sd: distance to its lit screen
  vec2 o = vec2(px.x * 0.88295 - px.y * 0.46947, px.x * 0.46947 + px.y * 0.88295), bx = abs(o - vec2(38.5, 11.7)) - vec2(52.0, 112.7) + 14.0;
  float sd = length(max(bx, 0.0)) + min(max(bx.x, bx.y), 0.0) - 14.0; vec2 nt = abs(o - vec2(40.0, -101.0)) - vec2(29.0, 9.0); sd = max(sd, -max(nt.x, nt.y));
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  vec2 d = (uv - vec2(0.655, 0.375)) * vec2(1.792, 1.0); float b = b8(fc), r = length(d) + (fbm(uv * 9.0) - 0.5) * 0.16;
  float hit = sm(0.19, 0.24, u_q), ring = 0.0;
  // rings on the painting itself: one hard one at contact, then slow ones
  float pulse = (u_q - 0.19) * 9.0; ring += exp(-pow((r - pulse) * 16.0, 2.0)) * step(0.0, pulse) * step(pulse, 1.8);
  ring += hit * 0.35 * exp(-pow((r - fract(u_t * 0.22) * 1.2) * 30.0, 2.0)) * (1.0 - fract(u_t * 0.22));
  vec2 w = uv + normalize(d + 0.0001) * ring * 0.012;
  vec3 col = texture2D(u_f0, w).rgb, base = col; float edge = 0.0, k;
  k = (u_q - 0.27) * 11.0; col = mix(col, texture2D(u_f1, w).rgb, step(r, k)); edge += exp(-abs(r - k) * 34.0);
  k = (u_q - 0.42) * 11.0; col = mix(col, texture2D(u_f2, w).rgb, step(r, k)); edge += exp(-abs(r - k) * 34.0);
  k = (u_q - 0.57) * 11.0; col = mix(col, texture2D(u_f3, w).rgb, step(r, k)); edge += exp(-abs(r - k) * 34.0);
  col = mix(col, vec3(1.0, 0.62, 0.28), clamp(edge * 0.8 + ring * 0.7, 0.0, 0.9));
  // before contact, and again at the end, only two inks
  float lum = dot(base, vec3(0.3, 0.59, 0.11)), glow = exp(-dot(d - vec2(0.0, -0.03), d - vec2(0.0, -0.03)) * 26.0);
  float ink = step(b * 0.62 + 0.13, lum * (1.0 - glow * (1.0 - hit) * 0.8));
  float reach = step(uv.x + (n(uv * 24.0) - 0.5) * 0.12, mix(-0.12, 0.8, sm(0.0, 0.19, u_q)));
  float colour = sm(0.2, 0.3, u_q) * (1.0 - sm(0.76, 0.84, u_q));
  float seen = colour >= 1.0 ? 1.0 : step(h(floor(fc / 3.0)), colour);
  vec3 bone = vec3(0.91, 0.886, 0.85) * ink * max(reach, hit);
  col = mix(bone, floor(col * 6.0 + b) / 6.0, seen);
  // the screen: the track goes on playing, and turns to light when it is touched
  float body = 1.0 - max(reach, hit); col = mix(col, vec3(0.91, 0.886, 0.85) * step(b + 0.02, sd < 9.0 ? 0.34 : 0.5 * exp(-(sd - 9.0) / 34.0)), body * step(0.0, sd));
  if (sd < 0.0) {
    vec2 g = vec2(o.x - 38.5, 5.0 - o.y) / u_unit; float lit = step(length((o - vec2(20.0, 30.0)) / 170.0) + (b - 0.5) * 0.3, hit * 1.6 - 0.3), ink = 0.0;
    vec3 sky = floor(texture2D(u_f4, vec2(0.5) + (o - vec2(38.5, 11.7)) / vec2(400.0, 226.0) * (0.9 - 0.2 * sin(u_t * 0.1))).rgb * 4.0 + b) / 4.0 * sm(0.15, 0.8, u_e);
    if (g.y < -0.004) {
      float z = 0.53 / -g.y, x = g.x * z / 0.24, rail = 1.0 - step(0.1, abs(abs(x) - 1.0)), tie = step(abs(x), 1.7) * step(fract((z + u_run) / 0.8), 0.33) * step(z, 18.0);
      ink = max(rail, tie) * step(b + 0.01, exp(-z * 0.05) * 1.15);
      sky *= 1.0 - 0.75 * step(abs(x), 2.1);
    }
    vec3 scr = mix(mix(sky, vec3(0.91, 0.886, 0.85), ink), mix(vec3(1.0), vec3(0.2, 0.12, 0.08), ink * 0.3), lit);
    // a player's bar along the bottom
    float bar = step(abs(o.y - 106.0), 1.3) * step(abs(o.x - 38.5), 38.0) * step(0.3, u_e); scr = mix(scr, o.x < 0.5 + 76.0 * u_all ? vec3(0.94, 0.22, 0.11) : vec3(0.55), bar);
    float open = max(1.0 - max(reach, hit), sm(0.86, 0.94, lum)); col = mix(col, scr, open);
  }
  // dust: pixels leave from the phone outward
  float gone = sm(0.84, 0.99, u_q) * 1.5; col *= step(gone, h(floor(fc / 2.0)) * 0.5 + 0.02 + clamp(r, 0.0, 1.0) * 0.98 + step(gone, 0.0001));
  // the picture has no frame
  float f = sm(0.0, 0.16, uv.y) * sm(1.0, 0.84, uv.y) * sm(1.0, 0.85, uv.x); col *= step(b * 0.98, f);
  gl_FragColor = vec4(col, 1.0);
}`;
    const gl = cv.getContext('webgl', { antialias: false }); let u = null, ready = false;
    if (gl) try { u = program(gl, FRAG); [0, 1, 2, 3, 4].forEach((i) => gl.uniform1i(u['u_f' + i], i)); } catch (e) { console.warn('touch', e.message); }
    const io = near(sec, (on) => { if (!on || !u) return; io.disconnect(); Promise.all([...[0, 1, 2, 3].map((i) => load(`assets/img/touch/${i}.webp`)), load('assets/dream/frames/2.jpg')]).then((ims) => { ims.forEach((im, i) => { gl.activeTexture(gl.TEXTURE0 + i); texture(gl, im); }); ready = true; sec.classList.add('gl'); kick(); }).catch(() => {}); }, '1200px 0px');
    // where the lit screen sits in the painting, in its own upright pixels
    const TILT = 28 * Math.PI / 180, unturn = (x, y) => [x * Math.cos(TILT) + y * Math.sin(TILT), -x * Math.sin(TILT) + y * Math.cos(TILT)];
    let run = 0, was = 0;
    const kick = runner(sec, (t, dt) => {
      const vh = innerHeight, top = sec.getBoundingClientRect().top, on = top <= 1; sec.classList.toggle('is-on', on);
      if (!on) { run = line.run || 0; was = 0; return; }
      const all = clamp(-top / (sec.offsetHeight - vh * 1.1)), e = reduced ? 1 : smooth(0, 1, clamp(all / 0.27)), q = clamp((all - 0.23) / 0.77);
      run += dt * (0.5 + e) + Math.max(0, all - was) * 60; was = all;
      if (!ready) return;
      const cell = innerWidth < 600 ? 1.25 : 2, w = Math.round(cv.clientWidth / cell), hh = Math.round(cv.clientHeight / cell); if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; gl.viewport(0, 0, w, hh); }
      const iw = Math.min(Math.max(w, hh * 1.792), w / 0.6), f = w / iw, vx = innerWidth <= 900 ? 0.5 : 0.74; // on a phone the arm keeps its length and the dark takes the rest
      // the camera: inside the screen, level with it, then back and round to the painting
      const s0 = Math.min(0.92 * 52 / (vx * w), 188 / hh), s1 = 1600 / iw, s = s0 * Math.pow(s1 / s0, e), k = (s1 - s) / (s1 - s0);
      const c0 = unturn(38.5 + (0.5 - vx) * w * s0, 5 + 0.03 * hh * s0), c1 = [clamp(0.8 - f / 2, f / 2, 1 - f / 2) * 1600 - 1045, 0.48 * 893 - 315];
      gl.uniform2f(u.u_res, w, hh); gl.uniform2f(u.u_c, c1[0] + (c0[0] - c1[0]) * k, c1[1] + (c0[1] - c1[1]) * k); gl.uniform1f(u.u_s, s); gl.uniform1f(u.u_turn, TILT * (1 - smooth(0.25, 1, e))); gl.uniform1f(u.u_unit, hh * s0); gl.uniform1f(u.u_run, run); gl.uniform1f(u.u_e, e); gl.uniform1f(u.u_all, all);
      gl.uniform1f(u.u_t, reduced ? 1.6 : t); gl.uniform1f(u.u_q, reduced ? Math.min(0.7, Math.max(0.36, q)) : q);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });
    if (reduced) addEventListener('scroll', kick, { passive: true });
  })();

  // ---- 6. hermes ------------------------------------------------------------------
  (() => {
    const sec = document.querySelector('.herm'); if (!sec) return;
    const cv = sec.querySelector('.layer'), slot = sec.querySelector('.slot'), sg = sec.querySelector('.herm__signal'), g = sg.getContext('2d'), mail = sec.querySelector('.mail');
    let x = 0, y = 0, hot = 0, want = 0, ph = 0;
    const api = shaderPoster(sec, cv, `precision highp float; uniform vec2 u_res, u_tilt; uniform vec4 u_r; uniform float u_t, u_s; uniform sampler2D u_0, u_1;
${GLSL_LIB}
float dep(vec2 q) { return texture2D(u_1, clamp(q, 0.002, 0.998)).r; }
void main() {
  // one ink, one paper: everything between is dots
  vec2 cell = floor(vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y) / (1.5 * u_s)), px = (cell + 0.5) * 1.5 * u_s, q = (px - u_r.xy) / u_r.zw;
  vec2 v = u_tilt * vec2(0.045, 0.03), o = q;
  for (int i = 0; i < 6; i++) o = q - v * (dep(o) - 0.35);
  if (o.x < 0.0 || o.y < 0.0 || o.x > 1.0 || o.y > 1.0) { gl_FragColor = vec4(0.0); return; }
  vec4 c = texture2D(u_0, o); if (c.a < 0.5) { gl_FragColor = vec4(0.0); return; }
  vec2 e = vec2(0.006, 0.008);
  vec3 nr = normalize(vec3(-(dep(o + vec2(e.x, 0.0)) - dep(o - vec2(e.x, 0.0))) * 8.0, -(dep(o + vec2(0.0, e.y)) - dep(o - vec2(0.0, e.y))) * 8.0, 1.0));
  float lit = dot(nr, normalize(vec3(u_tilt * 1.5, 0.8)));
  float L = (c.r / c.a) * (0.5 + 0.72 * max(0.0, lit));
  // dissolve into loose dots at the foot
  float gone = smoothstep(0.86, 1.02, o.y + (n(o * 30.0) - 0.5) * 0.12);
  if (b8(cell) < gone) { gl_FragColor = vec4(0.0); return; }
  gl_FragColor = vec4(L > b8(cell) * 0.86 + 0.06 ? vec3(0.985, 0.972, 0.94) : vec3(0.047, 0.039, 0.035), 1.0);
}`, ['assets/img/posters/hermes.webp', 'assets/img/posters/hermes-d.webp'], (gl, u, s, t, dt) => {
      const W = cv.clientWidth, H = cv.clientHeight, i = reduced ? 0 : 1;
      x = ease(x, p.on ? p.x / W * 2 - 1 : -0.35 + Math.sin(t * 0.4) * 0.5 * i, dt, 4); y = ease(y, p.on ? p.y / H * 2 - 1 : -0.3 + Math.cos(t * 0.33) * 0.3 * i, dt, 4);
      gl.uniform4f(u.u_r, ...contain(slot, cv, 1100 / 821, s)); gl.uniform2f(u.u_tilt, x, y);
    });
    // the instrument round the head: ring, orbit, nose line, and the message leaving as a dotted wave
    const kick = runner(sec, (t, dt) => {
      const s = fitCanvas(sg, 2), W = sg.clientWidth, [bx, by, bw, bh] = contain(slot, sg, 1100 / 821, 1), cx = bx + bw * 0.45, cy = by + bh * 0.46, R = bh * 0.47, ny = cy;
      hot = ease(hot, want, dt, 5); ph += dt * (0.5 + hot * 1.8);
      g.setTransform(s, 0, 0, s, 0, 0); g.clearRect(0, 0, W, sg.clientHeight); g.strokeStyle = g.fillStyle = '#0c0a09'; g.lineCap = 'butt';
      if (W > 900) { // the track comes in from the articles and ends at the ring
        const top = cy - R * 1.24, at = (f) => { const v = smooth(0, 1, f); return [W / 2 + (cx - W / 2) * v, top * f]; }, gw = 39;
        for (let y = 6; y < top; y += 44) { const [x] = at(y / top); g.fillRect(x - 66, y, 132, 16); }
        [-1, 1].forEach((k) => { g.lineWidth = 10; g.beginPath(); for (let i = 0; i <= 24; i++) { const [x, y] = at(i / 24); g.lineTo(x + k * gw, y); } g.stroke(); }); g.fillRect(cx - 74, top - 12, 148, 12);
      }
      g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke(); g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, R * 0.965, 0, TAU); g.stroke();
      for (let i = 0; i < 120; i++) { const a = i / 120 * TAU + ph * 0.06, l = i % 10 ? 1.03 : 1.065; g.beginPath(); g.moveTo(cx + Math.cos(a) * R * 1.015, cy + Math.sin(a) * R * 1.015); g.lineTo(cx + Math.cos(a) * R * l, cy + Math.sin(a) * R * l); g.stroke(); }
      for (let i = 0; i < 90; i++) { const a = -2.5 + i / 90 * 3.6 - ph * 0.05; g.beginPath(); g.arc(cx + Math.cos(a) * R * 1.2, cy + Math.sin(a) * R * 1.2, 1.3, 0, TAU); g.fill(); }
      const oa = -0.9 - ph * 0.35; g.beginPath(); g.arc(cx + Math.cos(oa) * R * 1.2, cy + Math.sin(oa) * R * 1.2, 7, 0, TAU); g.fill();
      g.lineWidth = 2; g.beginPath(); g.moveTo(0, ny); g.lineTo(cx - R, ny); g.stroke(); g.beginPath(); g.arc(cx - R, ny, 8, 0, TAU); g.fill();
      const x0 = cx + R * 1.06, span = Math.max(60, W - x0), wave = (u) => ny + Math.sin(u / 74 - ph * 1.6) * 34 * Math.sin(Math.min(1, u / span) * Math.PI * 0.9 + 0.1);
      for (let u = 0; u < W - x0; u += 9) { const near1 = Math.exp(-(((u / span - (ph * 0.22) % 1.2) * 7) ** 2)); g.beginPath(); g.arc(x0 + u, wave(u), 1.6 + near1 * (3 + hot * 2), 0, TAU); g.fill(); }
      const ux = ((ph * 0.22) % 1.2) * span; g.beginPath(); g.arc(x0 + ux, wave(ux), 11, 0, TAU); g.fill();
    });
    const p = pointer(sec, () => { api.kick(); kick(); });
    [['pointerenter', 1], ['pointerleave', 0], ['focus', 1], ['blur', 0]].forEach(([n, v]) => mail.addEventListener(n, () => { want = v; }));
  })();

  // ---- 7. dithered seams ----------------------------------------------------
  (() => {
    const fades = [...document.querySelectorAll('.fade')];
    function draw(el) {
      const cv = el.querySelector('canvas'), cell = 3, w = Math.ceil(el.clientWidth / cell), h = Math.ceil(el.clientHeight / cell);
      cv.width = w; cv.height = h;
      const g = cv.getContext('2d'), id = g.createImageData(w, h), d = id.data, A = rgb(el.dataset.from), B = rgb(el.dataset.to);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const f = (y + 0.5) / h + (hash(x, y) - 0.5) * 0.12 + Math.sin(x * 0.07 + y * 0.02) * 0.04, c = f > BAYER[(y & 7) * 8 + (x & 7)] ? B : A, i = (y * w + x) * 4;
        d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
      }
      g.putImageData(id, 0, 0);
    }
    fades.forEach(draw);
    let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => fades.forEach(draw), 200); });
  })();

  // ---- 7b. retro seams: blinds, driven by the scroll -----------
  document.querySelectorAll('.retro').forEach((el) => {
    const cv = el.querySelector('canvas'), g = cv.getContext('2d'), kind = el.dataset.retro, A = el.dataset.from, B = el.dataset.to;
    const fit = (w, h) => { if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } g.fillStyle = A; g.fillRect(0, 0, w, h); };
    const DRAW = {
      // one-bit blinds, closing as you pass
      blinds(q, t, W, H) {
        const w = Math.ceil(W / 3), h = Math.ceil(H / 3), n = 9, b = h / n; fit(w, h);
        for (let i = 0; i < n; i++) { const f = clamp((i + 0.5) / n + (q - 0.5) * 0.7), k = Math.round(b * f); g.fillStyle = '#0c0a09'; g.fillRect(0, Math.round((i + 1) * b) - k - 2, w, 2); g.fillStyle = B; g.fillRect(0, Math.round((i + 1) * b) - k, w, k + 1); }
      },
    };
    const kick = runner(el, (t) => { const r = el.getBoundingClientRect(); DRAW[kind](clamp((innerHeight - r.top) / (innerHeight + r.height)), t, r.width, r.height); });
    if (reduced) addEventListener('scroll', kick, { passive: true });
  });
})();
