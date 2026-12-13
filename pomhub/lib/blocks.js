// blocks.js: Pom's building blocks for generative pictures (D, 7 Dec 2026).
// Taken apart from D's seven p5 templates (op-art plot, inflated cushion, cut-paper contours, gel blob, iridescent
// halftone, neon liquid gradient, contour moiré) so he can put them back together in new ways.
// A picture = a canvas (B.start) + fields (B.field.*: numbers 0..1 over the canvas) + renderers that turn a field into
// paint (B.render.*) + marks (B.marks.*) + a finish (B.finish.*) + B.done(art). Plain canvas 2D, no p5 needed.
// Served read-only at /lib/blocks.js. Guide: library/blocks.md.
(function () {
  'use strict';
  const B = {};
  const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const frac = (x) => x - Math.floor(x);
  const sstep = (a, b, x) => { x = clamp01((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  B.util = { clamp01, frac, sstep };

  // ---------------------------------------------------------------- seeded random + noise
  function mulberry(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Ken Perlin's improved noise, 3D, seeded. Returns about -1..1 (mostly -0.7..0.7).
  function makeNoise(rand) {
    const perm = new Uint8Array(512), p = [];
    for (let i = 0; i < 256; i++) p.push(i);
    for (let i = 255; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
    const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    const lerp = (a, b, t) => a + (b - a) * t;
    const grad = (h, x, y, z) => {
      h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z;
      return ((h & 1) ? -u : u) + ((h & 2) ? -v : v);
    };
    return function (x, y, z = 0) {
      const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
      x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
      const u = fade(x), v = fade(y), w = fade(z);
      const A = perm[X] + Y, AA = perm[A] + Z, AB = perm[A + 1] + Z, B2 = perm[X + 1] + Y, BA = perm[B2] + Z, BB = perm[B2 + 1] + Z;
      return lerp(lerp(lerp(grad(perm[AA], x, y, z), grad(perm[BA], x - 1, y, z), u),
        lerp(grad(perm[AB], x, y - 1, z), grad(perm[BB], x - 1, y - 1, z), u), v),
      lerp(lerp(grad(perm[AA + 1], x, y, z - 1), grad(perm[BA + 1], x - 1, y, z - 1), u),
        lerp(grad(perm[AB + 1], x, y - 1, z - 1), grad(perm[BB + 1], x - 1, y - 1, z - 1), u), v), w);
    };
  }

  // ---------------------------------------------------------------- the canvas
  // B.start('c', {seed}) → art. The <canvas id="c" width height> in the page sets the size (one of his shapes).
  B.start = function (canvas, o = {}) {
    const el = typeof canvas === 'string' ? document.getElementById(canvas) : canvas;
    if (!el) throw new Error('B.start: no canvas with that id');
    // no seed given: the page's seed (/lib/seed.js, D 9 Dec 2026), else a random one
    const seed = Number.isFinite(+o.seed) && o.seed !== '' && o.seed != null ? Math.floor(+o.seed) : window.Seed ? window.Seed.value : Math.floor(Math.random() * 1e6);
    const rand = mulberry(seed * 9301 + 49297);
    const n3 = makeNoise(rand);
    const W = el.width, H = el.height;
    // the picture fits the window (previews are a small window), at its real size when there's room.
    // fit: false leaves the page layout alone (contact sheets: several canvases on one page).
    if (o.fit !== false) {
      el.style.cssText += ';display:block;max-width:100vw;max-height:100vh;width:auto;height:auto;margin:auto';
      document.documentElement.style.cssText += ';margin:0;height:100%;background:' + (o.page ?? '#000');
      document.body.style.cssText += ';margin:0;height:100%;display:flex;align-items:center;justify-content:center;overflow:hidden';
    }
    const art = {
      canvas: el, ctx: el.getContext('2d'), W, H, S: Math.min(W, H), seed,
      res: o.res ?? Math.max(2, Math.round(Math.min(W, H) / 360)),
      rand, noise: n3,
      random: (a = 1, b) => (b === undefined ? rand() * a : a + rand() * (b - a)),
      pick: (list) => list[Math.floor(rand() * list.length)],
      gauss: () => { let u = 0, v = 0; while (!u) u = rand(); while (!v) v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); },
      fbm(x, y, z = 0, oct = 3, gain = 0.5) {
        let s = 0, a = 1, f = 1, n = 0;
        for (let i = 0; i < oct; i++) { s += a * n3(x * f, y * f, z + i * 17.13); n += a; a *= gain; f *= 2; }
        return s / n;
      },
      t0: Date.now(), used: [],
    };
    art.ctx.fillStyle = o.background ?? '#000'; art.ctx.fillRect(0, 0, W, H);
    return art;
  };
  B.fill = function (art, color) { art.ctx.save(); art.ctx.fillStyle = color; art.ctx.fillRect(0, 0, art.W, art.H); art.ctx.restore(); };
  B.done = function (art) {
    const secs = ((Date.now() - art.t0) / 1000).toFixed(1);
    document.title = `seed ${art.seed} · ${art.W}×${art.H} · ${secs}s`;
    document.body.dataset.done = '1';
    document.body.dataset.seed = art.seed;
    return { seed: art.seed, secs: +secs, blocks: art.used };
  };
  const use = (art, name) => { if (!art.used.includes(name)) art.used.push(name); };

  // ---------------------------------------------------------------- colour
  const hex = (c) => {
    if (Array.isArray(c)) return c;
    let s = String(c).trim().replace('#', '');
    if (s.length === 3) s = s.split('').map((x) => x + x).join('');
    const n = parseInt(s, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  // B.palette(['#08080e', '#2a3fd0', '#f4c542']) or with positions [[0, '#000'], [0.4, '#123456'], [1, '#fff']].
  // Returns a function u (0..1) → [r, g, b], with .colors (the list) and .css(u).
  B.palette = function (list) {
    if (typeof list === 'function') return list;
    if (typeof list === 'string') list = PRESETS[list] ?? (() => { throw new Error('B.palette: no preset "' + list + '"'); })();
    const stops = list.map((c, i) => (Array.isArray(c) && c.length === 2 && typeof c[0] === 'number' && !Array.isArray(c[1]) && typeof c[1] !== 'number'
      ? [c[0], hex(c[1])] : [list.length === 1 ? 0 : i / (list.length - 1), hex(c)]));
    const fn = function (u, out = [0, 0, 0]) {
      u = clamp01(u); let i = 1;
      while (i < stops.length - 1 && stops[i][0] < u) i++;
      const a = stops[Math.max(0, i - 1)], b = stops[Math.min(stops.length - 1, i)];
      const f = b[0] === a[0] ? 0 : clamp01((u - a[0]) / (b[0] - a[0]));
      out[0] = a[1][0] + (b[1][0] - a[1][0]) * f; out[1] = a[1][1] + (b[1][1] - a[1][1]) * f; out[2] = a[1][2] + (b[1][2] - a[1][2]) * f;
      return out;
    };
    fn.colors = stops.map((s) => s[1]);
    fn.css = (u) => { const c = fn(u); return `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`; };
    return fn;
  };
  // Starting palettes from the templates (no pink: D's rule). Use them to learn, then make your own.
  const PRESETS = {
    oilslick: [[0, '#08080e'], [0.16, '#14186e'], [0.32, '#2846e6'], [0.44, '#825aeb'], [0.54, '#46dceb'], [0.62, '#5ae16e'],
      [0.69, '#faeb46'], [0.76, '#fa8228'], [0.82, '#d7282d'], [0.89, '#3c0a14'], [1, '#08080e']],
    neon: [[0, '#06040e'], [0.2, '#080516'], [0.34, '#5c30e4'], [0.5, '#683cf0'], [0.58, '#ff5a3c'], [0.66, '#ffa618'],
      [0.74, '#ff7a30'], [0.86, '#18b0e2'], [1, '#14aade']],
    moss: ['#09221a', '#123a24', '#347042', '#eee6b8', '#1e5432', '#0b281a'],
    lime: ['#1a4202', '#9ede12', '#e8ffaa'],
    gel: ['#5680ec', '#76d8ec', '#40de8c', '#dadcf6', '#ffd2a0'],
    dusk: ['#161a4e', '#265cbe', '#707ce2', '#b4a4ec', '#ff8a5c', '#ff803e', '#ffba54'],
    paper: ['#18181b', '#e9e7e2'],
  };
  B.palettes = Object.keys(PRESETS);

  // ---------------------------------------------------------------- fields
  // A field = numbers 0..1 on a grid over the canvas (every `res` px), read anywhere with f.at(x, y).
  function makeField(art, res, fn, { normalize = true } = {}) {
    res = Math.max(1, Math.round(res ?? art.res));
    const gw = Math.ceil(art.W / res) + 1, gh = Math.ceil(art.H / res) + 1, v = new Float32Array(gw * gh);
    for (let j = 0, k = 0; j < gh; j++) for (let i = 0; i < gw; i++, k++) v[k] = fn(i * res, j * res);
    if (normalize) stretch(v);
    return fieldOf(art, res, gw, gh, v);
  }
  function fieldOf(art, res, gw, gh, v) {
    const f = { art, res, gw, gh, v };
    f.at = function (x, y) {
      let gx = x / res, gy = y / res;
      if (gx < 0) gx = 0; if (gy < 0) gy = 0; if (gx > gw - 1.001) gx = gw - 1.001; if (gy > gh - 1.001) gy = gh - 1.001;
      const i = gx | 0, j = gy | 0, fx = gx - i, fy = gy - j, k = j * gw + i;
      const a = v[k] + (v[k + 1] - v[k]) * fx, b = v[k + gw] + (v[k + gw + 1] - v[k + gw]) * fx;
      return a + (b - a) * fy;
    };
    return f;
  }
  // stretch values so 1% sit at 0 and 1% at 1: every field uses the whole 0..1 range, whatever the seed
  function stretch(v) {
    const n = Math.min(v.length, 4096), s = new Float32Array(n), step = v.length / n;
    for (let i = 0; i < n; i++) s[i] = v[Math.floor(i * step)];
    s.sort();
    const lo = s[Math.floor(n * 0.01)], hi = s[Math.floor(n * 0.99)], d = hi - lo || 1;
    for (let i = 0; i < v.length; i++) v[i] = clamp01((v[i] - lo) / d);
  }
  const derive = (a, fn, { normalize = false } = {}) => {
    const v = new Float32Array(a.v.length);
    for (let j = 0, k = 0; j < a.gh; j++) for (let i = 0; i < a.gw; i++, k++) v[k] = fn(a.v[k], i * a.res, j * a.res);
    if (normalize) stretch(v);
    return fieldOf(a.art, a.res, a.gw, a.gh, v);
  };

  B.field = {
    // Domain-warped noise: liquid, marbled, topographic. scale = how many shapes across the short side (1-6),
    // warp = how far it bends (0 none, 0.5 liquid, 1.5 marbled), twice = warp again (marble), stretch = [sx, sy],
    // detail = noise layers (1-5), t = time (for a second slice of the same field).
    warp(art, o = {}) {
      use(art, 'field.warp');
      const scale = o.scale ?? 2, warp = o.warp ?? 0.6, twice = !!o.twice, detail = o.detail ?? 3, t = o.t ?? 0;
      const [sx, sy] = o.stretch ?? [1, 1], off = art.rand() * 500, S = art.S;
      return makeField(art, o.res, (x, y) => {
        let u = (x / S) * scale * sx + off, v = (y / S) * scale * sy + off;
        u += warp * 2 * art.fbm(u + 1.7, v + 9.2, t, 2); v += warp * 2 * art.fbm(u + 8.3, v + 2.8, t, 2);
        if (twice) { u += warp * 1.2 * art.fbm(u + 4.1, v + 5.3, t * 0.7, 2); v += warp * 1.2 * art.fbm(u + 6.7, v + 1.9, t * 0.7, 2); }
        return art.fbm(u, v, t * 0.5, detail);
      });
    },
    // Warped cells (the cushion's seams): 0 on the seams between cells, rising to 1 inside. count = cells,
    // warp = how wavy the seams are (0..0.3), puff = how wide the rise from a seam is (fraction of the short side).
    // ids: true → each cell gets its own flat value instead (to colour cells differently).
    cells(art, o = {}) {
      use(art, 'field.cells');
      const n = o.count ?? 6, warp = (o.warp ?? 0.1) * art.S, puff = (o.puff ?? 0.08) * art.S, off = art.rand() * 500, S = art.S;
      const sites = []; for (let i = 0; i < n; i++) sites.push([art.random(0.1, 0.9) * art.W, art.random(0.1, 0.9) * art.H]);
      const ids = sites.map(() => art.rand());
      return makeField(art, o.res, (x, y) => {
        const wx = x + art.fbm(x / S * 3 + off, y / S * 3, 0, 2) * warp * 2, wy = y + art.fbm(x / S * 3, y / S * 3 + off, 0, 2) * warp * 2;
        let best = 0, bd = 1e18;
        for (let i = 0; i < n; i++) { const d = (wx - sites[i][0]) ** 2 + (wy - sites[i][1]) ** 2; if (d < bd) { bd = d; best = i; } }
        if (o.ids) return ids[best];
        let seam = 1e9; const a = sites[best];
        for (let i = 0; i < n; i++) if (i !== best) {
          const b = sites[i], ex = b[0] - a[0], ey = b[1] - a[1], el = Math.hypot(ex, ey) || 1;
          seam = Math.min(seam, ((a[0] + b[0]) / 2 - wx) * ex / el + ((a[1] + b[1]) / 2 - wy) * ey / el);
        }
        return 1 - Math.exp(-Math.max(0, seam) / puff);
      }, { normalize: false });
    },
    // A shape to hold the picture: 'roundrect' | 'circle' | 'ellipse'. 0 outside, rising to 1 inside over `soft`.
    // margin and corner are fractions of the short side; wobble bends the outline (0..0.05).
    shape(art, o = {}) {
      use(art, 'field.shape');
      const kind = o.kind ?? 'roundrect', S = art.S, m = (o.margin ?? 0.08) * S, corner = (o.corner ?? 0.08) * S;
      const soft = Math.max(1, (o.soft ?? 0.03) * S), wob = (o.wobble ?? 0.01) * S, off = art.rand() * 500;
      const cx = (o.x ?? 0.5) * art.W, cy = (o.y ?? 0.5) * art.H;
      return makeField(art, o.res, (x, y) => {
        let din;
        if (kind === 'circle' || kind === 'ellipse') {
          const rx = kind === 'circle' ? (o.r ?? 0.4) * S : art.W / 2 - m, ry = kind === 'circle' ? rx : art.H / 2 - m;
          din = (1 - Math.hypot((x - cx) / rx, (y - cy) / ry)) * Math.min(rx, ry);
        } else {
          const hx = art.W / 2 - m - corner, hy = art.H / 2 - m - corner;
          const qx = Math.abs(x - cx) - hx, qy = Math.abs(y - cy) - hy;
          din = -(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - corner);
        }
        din += art.fbm(x / S * 8 + off, y / S * 8, 0, 2) * wob * 2;
        return clamp01(din / soft);
      }, { normalize: false });
    },
    // Soft round bumps ("eyes" that make rings in contours). count, size (fraction of the short side), at = [[x, y], ...] (0..1) to place them.
    bumps(art, o = {}) {
      use(art, 'field.bumps');
      const n = o.at ? o.at.length : (o.count ?? 5), S = art.S, list = [];
      for (let i = 0; i < n; i++) {
        const p = o.at?.[i];
        list.push({ x: (p ? p[0] : art.random(0.1, 0.9)) * art.W, y: (p ? p[1] : art.random(0.1, 0.9)) * art.H,
          r: (o.size ?? 0.1) * S * art.random(0.6, 1.4), a: art.random(0.5, 1) * (o.dips && art.rand() < 0.5 ? -1 : 1) });
      }
      return makeField(art, o.res, (x, y) => {
        let s = 0; for (const e of list) s += e.a * Math.exp(-((x - e.x) ** 2 + (y - e.y) ** 2) / (e.r * e.r));
        return s;
      });
    },
    // Straight gradient across the canvas: angle in degrees (0 = left→right, 90 = top→bottom).
    linear(art, o = {}) {
      use(art, 'field.linear');
      const a = ((o.angle ?? 90) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
      return makeField(art, o.res, (x, y) => x * c + y * s);
    },
    // Distance from a point (x, y as 0..1): 0 at the point, 1 far away.
    radial(art, o = {}) {
      use(art, 'field.radial');
      const cx = (o.x ?? 0.5) * art.W, cy = (o.y ?? 0.5) * art.H;
      return makeField(art, o.res, (x, y) => Math.hypot(x - cx, y - cy));
    },

    // ---- changing and combining fields (they keep the first field's grid)
    // Stripes: the field cut into `count` bands. hard → 0/1 (op-art), else a soft triangle wave.
    bands(f, o = {}) { use(f.art, 'field.bands'); const k = o.count ?? 12; return derive(f, (v) => { const q = frac(v * k); return o.hard === false ? 1 - Math.abs(q * 2 - 1) : q < 0.5 ? 1 : 0; }); },
    // Where two fields disagree (two stripe fields → checkerboards; op-art).
    cross(a, b) { use(a.art, 'field.cross'); return derive(a, (v, x, y) => { const w = b.at(x, y); return v + w - 2 * v * w; }); },
    // A soft edge at value `at`: below → 0, above → 1, over `soft` (blob silhouettes, masks).
    threshold(f, o = {}) { use(f.art, 'field.threshold'); const at = o.at ?? 0.5, s = o.soft ?? 0.02; return derive(f, (v) => sstep(at - s, at + s, v)); },
    add(a, b, k = 1) { use(a.art, 'field.add'); return derive(a, (v, x, y) => v + k * b.at(x, y), { normalize: true }); },
    mul(a, b) { use(a.art, 'field.mul'); return derive(a, (v, x, y) => v * b.at(x, y)); },
    mix(a, b, w = 0.5) { use(a.art, 'field.mix'); return derive(a, (v, x, y) => v + (b.at(x, y) - v) * (typeof w === 'number' ? w : w.at(x, y))); },
    invert(f) { return derive(f, (v) => 1 - v); },
    // Any change of your own: fn(value, x, y) → a new value.
    map(f, fn, o = {}) { use(f.art, 'field.map'); return derive(f, fn, o); },
  };

  // ---------------------------------------------------------------- layers
  // Every renderer paints into its own layer, then puts it on the canvas with the common options:
  //   mask: a field (paint only where it is high), alpha: 0..1, blend: 'source-over' | 'multiply' | 'screen' |
  //   'overlay' | 'lighter' | 'soft-light' | 'color-dodge' | 'difference' ...
  const layer = (art, w = art.W, h = art.H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  function maskCanvas(art, m, invert) {
    const c = layer(art, m.gw, m.gh), g = c.getContext('2d'), img = g.createImageData(m.gw, m.gh);
    for (let k = 0; k < m.v.length; k++) { img.data[k * 4 + 3] = (invert ? 1 - m.v[k] : m.v[k]) * 255; }
    g.putImageData(img, 0, 0);
    const big = layer(art), bg = big.getContext('2d');
    bg.imageSmoothingEnabled = true; bg.imageSmoothingQuality = 'high';
    bg.drawImage(c, 0, 0, m.gw * m.res, m.gh * m.res);
    return big;
  }
  function put(art, c, o = {}) {
    if (o.mask) {
      const g = c.getContext('2d'); g.save(); g.globalCompositeOperation = 'destination-in';
      g.drawImage(maskCanvas(art, o.mask, o.maskInvert), 0, 0); g.restore();
    }
    const ctx = art.ctx; ctx.save();
    ctx.globalAlpha = o.alpha ?? 1; ctx.globalCompositeOperation = o.blend ?? 'source-over';
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(c, 0, 0, art.W, art.H); ctx.restore();
  }
  // a pixel layer computed at 1/res size, scaled up soft. fn(x, y, out) fills out = [r, g, b, a(0..255)]
  function pixels(art, res, fn) {
    res = Math.max(1, Math.round(res));
    const w = Math.ceil(art.W / res), h = Math.ceil(art.H / res), c = layer(art, w, h), g = c.getContext('2d'), img = g.createImageData(w, h), d = img.data;
    const out = [0, 0, 0, 255];
    for (let j = 0, p = 0; j < h; j++) for (let i = 0; i < w; i++, p += 4) {
      out[3] = 255; fn(i * res, j * res, out);
      d[p] = out[0]; d[p + 1] = out[1]; d[p + 2] = out[2]; d[p + 3] = out[3];
    }
    g.putImageData(img, 0, 0);
    if (res === 1) return c;
    const big = layer(art), bg = big.getContext('2d'); bg.imageSmoothingEnabled = true; bg.imageSmoothingQuality = 'high';
    bg.drawImage(c, 0, 0, w * res, h * res);
    return big;
  }
  // a palette function from: a palette, a preset name, a list of colours, or one colour
  const colourOf = (c) => (typeof c === 'function' ? c
    : typeof c === 'string' && PRESETS[c] ? B.palette(c)
      : Array.isArray(c) && !(c.length === 3 && typeof c[0] === 'number') ? B.palette(c) : B.palette([c, c]));

  // ---------------------------------------------------------------- renderers
  B.render = {
    // Colour every point by the field through a palette (neon liquid, oil slick). bands = how many times the palette
    // repeats (1 = once); wrap 'mirror' (smooth back and forth) or 'repeat' (needs a palette that starts and ends alike).
    gradient(art, f, o = {}) {
      use(art, 'render.gradient');
      const pal = colourOf(o.palette ?? 'neon'), k = o.bands ?? 1, mirror = (o.wrap ?? 'mirror') === 'mirror';
      put(art, pixels(art, o.res ?? 2, (x, y, out) => {
        let u = f.at(x, y) * k;
        if (k !== 1) { const q = frac(u); u = mirror ? (Math.floor(u) % 2 ? 1 - q : q) : q; }
        pal(u, out);
      }), o);
    },
    // Flat zones like stacked cut paper: the field is cut at `cuts` (values 0..1) into one zone per palette colour,
    // each zone a little darker at its low side (shade 0..0.6). Edges are anti-aliased.
    zones(art, f, o = {}) {
      use(art, 'render.zones');
      const cols = (o.colors ?? colourOf(o.palette ?? 'moss').colors).map(hex), n = cols.length;
      const cuts = o.cuts ?? Array.from({ length: n - 1 }, (_, i) => (i + 1) / n), shade = o.shade ?? 0.3, E = o.edge ?? 0.003;
      const zone = (z, v, out) => {
        const lo = z === 0 ? cuts[0] - 0.2 : cuts[z - 1], hi = z === n - 1 ? lo + 0.2 : cuts[z];
        const m = 1 - shade / 2 + shade * clamp01((v - lo) / (hi - lo));
        out[0] = cols[z][0] * m; out[1] = cols[z][1] * m; out[2] = cols[z][2] * m;
      };
      const zc = [0, 0, 0];
      put(art, pixels(art, o.res ?? 1, (x, y, out) => {
        const v = f.at(x, y); zone(0, v, out);
        for (let z = 0; z < cuts.length; z++) {
          if (v < cuts[z] - E) break;
          const w = sstep(cuts[z] - E, cuts[z] + E, v); zone(z + 1, v, zc);
          out[0] += (zc[0] - out[0]) * w; out[1] += (zc[1] - out[1]) * w; out[2] += (zc[2] - out[2]) * w;
        }
      }), o);
    },
    // Lit like a soft 3D surface: the field is a height map (cushion, gel). height = how tall (fraction of the
    // short side, 0.02-0.15), light = [x, y, z] direction it comes from, palette = colours from shadow to lit,
    // or colorBy (a field) + palette = the surface's own colours, lit. sheen = highlight colour, shine 0..1, gloss 5..80.
    shade(art, f, o = {}) {
      use(art, 'render.shade');
      const pal = colourOf(o.palette ?? 'lime'), by = o.colorBy, h = (o.height ?? 0.06) * art.S, sheen = hex(o.sheen ?? '#ffffff');
      const shine = o.shine ?? 0.4, gloss = o.gloss ?? 30, L = o.light ?? [-0.45, -0.6, 0.65];
      const ll = Math.hypot(...L), lx = L[0] / ll, ly = L[1] / ll, lz = L[2] / ll;
      const hl = Math.hypot(lx, ly, lz + 1), hx = lx / hl, hy = ly / hl, hz = (lz + 1) / hl, e = Math.max(1, f.res);
      put(art, pixels(art, o.res ?? 2, (x, y, out) => {
        let nx = -(f.at(x + e, y) - f.at(x - e, y)) * h / (2 * e), ny = -(f.at(x, y + e) - f.at(x, y - e)) * h / (2 * e), nz = 1;
        const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
        const diff = clamp01(nx * lx + ny * ly + nz * lz), spec = Math.pow(clamp01(nx * hx + ny * hy + nz * hz), gloss) * shine;
        if (by) { pal(by.at(x, y), out); const s = 0.35 + 0.8 * diff; out[0] *= s; out[1] *= s; out[2] *= s; }
        else pal(diff, out);
        out[0] += (sheen[0] - out[0]) * spec; out[1] += (sheen[1] - out[1]) * spec; out[2] += (sheen[2] - out[2]) * spec;
      }), o);
    },
    // A glowing skin where a field crosses `at` (the gel blob's orange edge): width of the rim and of the halo
    // outside, in field units (0.01-0.1).
    rim(art, f, o = {}) {
      use(art, 'render.rim');
      const at = o.at ?? 0.5, w = o.width ?? 0.03, halo = o.halo ?? 0.04, c = hex(o.color ?? '#ff7642');
      put(art, pixels(art, o.res ?? 2, (x, y, out) => {
        const d = f.at(x, y) - at;
        const a = d >= 0 ? 1 - sstep(0, w, d) : Math.exp(d / Math.max(1e-3, halo)) * 0.45;
        out[0] = c[0]; out[1] = c[1]; out[2] = c[2]; out[3] = a * 255;
      }), o);
    },
    // Contour lines (topographic, moiré): `levels` lines across the field's range, colour from palette by level
    // or by another field (colorBy), weight in px; thick: true → lines swell where they are far apart (moiré bands).
    contours(art, f, o = {}) {
      use(art, 'render.contours');
      const res = Math.max(1, o.res ?? 3), levels = o.levels ?? 40, pal = colourOf(o.palette ?? o.color ?? '#111111');
      const by = o.colorBy, wgt = o.weight ?? 1, thick = !!o.thick, every = o.every;
      const gw = Math.ceil(art.W / res) + 1, gh = Math.ceil(art.H / res) + 1, v = new Float32Array(gw * gh);
      for (let j = 0, k = 0; j < gh; j++) for (let i = 0; i < gw; i++, k++) v[k] = f.at(i * res, j * res) * levels;
      const c = layer(art), g = c.getContext('2d'), paths = new Map(), rgb = [0, 0, 0], pts = [];
      g.lineCap = 'round';
      for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) {
        const k = j * gw + i, a = v[k], b = v[k + 1], cc = v[k + gw + 1], d = v[k + gw];
        const lo = Math.min(a, b, cc, d), hi = Math.max(a, b, cc, d);
        let L = Math.ceil(lo - 0.5) + 0.5; if (L > hi) continue;
        let w = wgt;
        if (thick) { const gx = (b - a + cc - d) * 0.5, gy = (d - a + cc - b) * 0.5, gr = Math.hypot(gx, gy) / res; w = Math.min(wgt * 7, Math.max(wgt * 0.7, wgt * 0.5 / (gr + 1e-4))); }
        const x0 = i * res, y0 = j * res;
        for (; L <= hi; L += 1) {
          const lvl = Math.floor(L);
          let col;
          if (every && lvl % every.n === 0) col = every.color;
          else { pal(by ? by.at(x0, y0) : L / levels, rgb); col = `rgb(${rgb[0] & 248},${rgb[1] & 248},${rgb[2] & 248})`; }
          const key = col + '|' + (Math.round(w * 2) / 2);
          let p = paths.get(key); if (!p) paths.set(key, (p = new Path2D()));
          pts.length = 0;
          if ((a < L) !== (b < L)) pts.push(x0 + res * (L - a) / (b - a), y0);
          if ((b < L) !== (cc < L)) pts.push(x0 + res, y0 + res * (L - b) / (cc - b));
          if ((d < L) !== (cc < L)) pts.push(x0 + res * (L - d) / (cc - d), y0 + res);
          if ((a < L) !== (d < L)) pts.push(x0, y0 + res * (L - a) / (d - a));
          if (pts.length >= 4) { p.moveTo(pts[0], pts[1]); p.lineTo(pts[2], pts[3]); }
          if (pts.length === 8) { p.moveTo(pts[4], pts[5]); p.lineTo(pts[6], pts[7]); }
        }
      }
      for (const [key, p] of paths) { const [col, w] = key.split('|'); g.strokeStyle = col; g.lineWidth = +w; g.stroke(p); }
      put(art, c, { alpha: o.alpha ?? 0.85, ...o, alpha: o.alpha ?? 0.85 });
    },
    // Halftone print (iridescent halftone). mode 'rgb': three light plates (red, green, blue) on black, each slightly
    // off register (shift px), colour from palette(field) → rainbow fringes. mode 'ink': one ink on paper, dots grow
    // where the field is high. cell = dot pitch in px, jitter px, round 0 (square) .. 0.5 (round), skips = ink that didn't take (0..1).
    halftone(art, f, o = {}) {
      use(art, 'render.halftone');
      const cell = o.cell ?? 9, jit = o.jitter ?? 0.5, rnd = o.round ?? 0.32, mode = o.mode ?? 'rgb', sh = o.shift ?? 1.5;
      const pal = colourOf(o.palette ?? 'oilslick'), k = o.bands ?? 1, skips = o.skips ?? 0.15;
      const c = layer(art), g = c.getContext('2d'), cols = Math.ceil(art.W / cell) + 1, rows = Math.ceil(art.H / cell) + 1;
      const jx = [], jy = [], js = [];
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        jx.push(art.random(-jit, jit)); jy.push(art.random(-jit, jit));
        let s = art.random(0.86, 1.04);
        if (art.noise(i * 0.09, j * 0.09, 99) > 0.6 - skips * 0.6) s *= art.random(0.35, 0.9);
        js.push(s);
      }
      const dot = (x, y, s) => { if (s < 0.8) return; if (g.roundRect) { g.roundRect(x - s / 2, y - s / 2, s, s, s * rnd); } else g.rect(x - s / 2, y - s / 2, s, s); };
      const colAt = (x, y, out) => { let u = f.at(x, y) * k; if (k !== 1) u = frac(u); return pal(u, out); };
      const rgb = [0, 0, 0];
      if (mode === 'rgb') {
        g.fillStyle = o.paper ?? '#060609'; g.fillRect(0, 0, art.W, art.H); g.globalCompositeOperation = 'lighter';
        const inks = (o.inks ?? ['#ff281e', '#1eff3c', '#283cff']).map(hex), offs = [[sh, -sh * 0.55], [0, 0], [-sh * 0.8, sh * 0.75]];
        for (let ch = 0; ch < 3; ch++) {
          g.fillStyle = `rgb(${inks[ch].join(',')})`; g.beginPath();
          for (let j = 0, q = 0; j < rows; j++) for (let i = 0; i < cols; i++, q++) {
            const x = i * cell + jx[q], y = j * cell + jy[q];
            colAt(x + offs[ch][0] * 6, y + offs[ch][1] * 6, rgb);
            dot(x + offs[ch][0], y + offs[ch][1], Math.min(cell * 0.9, cell * Math.sqrt(rgb[ch] / 255) * js[q]));
          }
          g.fill();
        }
      } else {
        g.fillStyle = o.paper ?? '#e9e7e2'; g.fillRect(0, 0, art.W, art.H);
        g.fillStyle = o.ink ?? '#18181b'; g.beginPath();
        for (let j = 0, q = 0; j < rows; j++) for (let i = 0; i < cols; i++, q++) {
          const x = i * cell + jx[q], y = j * cell + jy[q];
          dot(x, y, Math.min(cell * 1.05, cell * Math.sqrt(f.at(x, y)) * js[q]));
        }
        g.fill();
      }
      put(art, c, o);
    },
    // An uneven blocky grid (op-art plot): columns and rows swell and shrink; each cell is ink where the field is
    // above 0.5 (use bands / cross fields). hatch: a field → where it's above `above`, the cell is drawn as fine
    // vertical plotter lines instead. col / row = [min px, extra px].
    grid(art, f, o = {}) {
      use(art, 'render.grid');
      const col = o.col ?? [5, 30], row = o.row ?? [9, 30], ink = o.ink ?? '#18181b', gap = o.gap ?? 3;
      const hatch = o.hatch, above = o.above ?? 0.6, off = art.rand() * 500;
      const xs = [0], ys = [0];
      for (let i = 0; xs[xs.length - 1] < art.W; i++) xs.push(xs[xs.length - 1] + col[0] + col[1] * Math.pow(clamp01(0.5 + art.noise(i * 0.09 + off, 5)), 1.6));
      for (let j = 0; ys[ys.length - 1] < art.H; j++) ys.push(ys[ys.length - 1] + row[0] + row[1] * Math.pow(clamp01(0.5 + art.noise(j * 0.07 + off, 50)), 1.3));
      const c = layer(art), g = c.getContext('2d'), hash = (a, b, cc) => frac(Math.sin(a * 127.1 + b * 311.7 + cc * 74.7) * 43758.5453);
      g.fillStyle = ink; g.strokeStyle = ink; g.lineWidth = o.weight ?? 1;
      const lines = new Path2D(); g.beginPath();
      for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) {
        const x0 = xs[i], x1 = xs[i + 1], y0 = ys[j], y1 = ys[j + 1], cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        if (hatch && hatch.at(cx, cy) > above) {
          for (let lx = x0 + 1, n = 0; lx < x1; lx += gap, n++) {
            const h1 = hash(i, j, n), h2 = hash(j, n, i);
            if (h1 < 0.07) continue;
            const over = h2 < 0.22 ? hash(n, i, j) * 46 : 0;
            lines.moveTo(lx, y0 - (h1 > 0.9 ? over : 0)); lines.lineTo(lx, y1 + over);
          }
          continue;
        }
        if (f.at(cx, cy) > 0.5) g.rect(x0, y0, x1 - x0 + 0.4, y1 - y0 + 0.4);
      }
      g.fill(); g.stroke(lines);
      put(art, c, o);
    },
  };

  // ---------------------------------------------------------------- marks
  B.marks = {
    // Dots scattered where a field is above `above` (sparkles, beads, seeds). size = [min, max] px, colors = list,
    // alpha = [min, max]. clusters: {count, spread px, size: [min, max] px} → groups that thin out, with a trail.
    scatter(art, o = {}) {
      use(art, 'marks.scatter');
      const where = o.where, above = o.above ?? 0.5, cols = (o.colors ?? ['#ffffff']).map(hex), sz = o.size ?? [0.8, 2.6], al = o.alpha ?? [0.2, 0.9];
      const c = layer(art), g = c.getContext('2d'), ok = (x, y) => !where || where.at(x, y) > above;
      const dot = (x, y, d, col, a) => { g.fillStyle = `rgba(${col.join(',')},${a})`; g.beginPath(); g.arc(x, y, d / 2, 0, Math.PI * 2); g.fill(); };
      if (o.clusters) {
        const cl = o.clusters, n = cl.count ?? 8, spread = cl.spread ?? 50, s2 = cl.size ?? [4, 60];
        for (let ci = 0, tries = 0; ci < n && tries < 500; tries++) {
          const cx = art.random(art.W), cy = art.random(art.H); if (!ok(cx, cy)) continue; ci++;
          const ang = art.random(Math.PI * 2), sp = spread * art.random(0.5, 1.4);
          for (let m = 0, M = Math.floor(art.random(8, 26)); m < M; m++) {
            const ox = art.gauss() * sp, oy = art.gauss() * sp * 0.55;
            const x = cx + ox * Math.cos(ang) - oy * Math.sin(ang), y = cy + ox * Math.sin(ang) + oy * Math.cos(ang);
            if (ok(x, y)) dot(x, y, Math.max(s2[0], art.random(s2[0], s2[1]) * Math.exp(-Math.hypot(ox, oy) / sp * 0.8)), art.pick(cols), 1);
          }
          let x = cx, y = cy, a = art.random(Math.PI * 2);
          for (let m = 0; m < 26; m++) { a += art.random(-0.5, 0.5); x += Math.cos(a) * art.random(8, 20); y += Math.sin(a) * art.random(8, 20); if (ok(x, y)) dot(x, y, art.random(2.5, 9), art.pick(cols), 1); }
        }
      } else {
        const count = o.count ?? Math.round(art.W * art.H / 450);
        for (let m = 0; m < count; m++) { const x = art.random(art.W), y = art.random(art.H); if (ok(x, y)) dot(x, y, art.random(sz[0], sz[1]), art.pick(cols), art.random(al[0], al[1])); }
      }
      put(art, c, o);
    },
    // Lines that flow along a field (along its contours, or across them with across: true). count lines, steps per
    // line, step px, weight px, palette or color, colorBy field, where/above to keep them inside a region.
    flow(art, f, o = {}) {
      use(art, 'marks.flow');
      const count = o.count ?? 600, steps = o.steps ?? 60, st = o.step ?? 2, pal = colourOf(o.palette ?? o.color ?? '#ffffff');
      const by = o.colorBy, where = o.where, above = o.above ?? 0.5, e = Math.max(1, f.res), rgb = [0, 0, 0];
      const c = layer(art), g = c.getContext('2d'); g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = o.weight ?? 1;
      for (let m = 0; m < count; m++) {
        let x = art.random(art.W), y = art.random(art.H);
        if (where && where.at(x, y) <= above) continue;
        pal(by ? by.at(x, y) : art.rand(), rgb); g.strokeStyle = `rgb(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0})`;
        g.beginPath(); g.moveTo(x, y);
        for (let s = 0; s < steps; s++) {
          let gx = f.at(x + e, y) - f.at(x - e, y), gy = f.at(x, y + e) - f.at(x, y - e); const gl = Math.hypot(gx, gy) || 1;
          gx /= gl; gy /= gl;
          const dx = o.across ? gx : -gy, dy = o.across ? gy : gx;
          x += dx * st; y += dy * st;
          if (x < 0 || y < 0 || x > art.W || y > art.H || (where && where.at(x, y) <= above)) break;
          g.lineTo(x, y);
        }
        g.stroke();
      }
      put(art, c, { alpha: 0.7, ...o });
    },
  };

  // ---------------------------------------------------------------- finishes
  const grainCache = new Map();
  function grainLayer(art, weave, scale = 1) {
    const key = weave + '|' + scale;
    if (grainCache.has(key)) return grainCache.get(key);
    const w = Math.ceil(art.W / scale), h = Math.ceil(art.H / scale), c = layer(art, w, h), g = c.getContext('2d'), img = g.createImageData(w, h);
    for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, p += 4) {
      const v = weave ? art.rand() * 150 + (((x + y) & 3) < 2 ? 105 : 0) : art.rand() * 255;
      img.data[p] = img.data[p + 1] = img.data[p + 2] = v; img.data[p + 3] = 255;
    }
    g.putImageData(img, 0, 0); grainCache.set(key, c); return c;
  }
  B.finish = {
    // Film / paper grain over everything. amount 0..0.5, weave: true → a fine diagonal print weave, coarse 0..0.3 → mottling.
    grain(art, o = {}) {
      use(art, 'finish.grain');
      put(art, grainLayer(art, !!o.weave), { blend: 'overlay', alpha: o.amount ?? 0.25 });
      if (o.coarse) put(art, grainLayer(art, false, 3), { blend: 'overlay', alpha: o.coarse });
      put(art, grainLayer(art, !!o.weave), { blend: 'lighter', alpha: o.lift ?? 0.04 });
    },
    // Worn print: pale and dark specks, curled lint, hairline scratches, blotches. amount 0..2.
    dust(art, o = {}) {
      use(art, 'finish.dust');
      const k = (o.amount ?? 1) * art.W * art.H / (736 * 1308), g = art.ctx;
      g.save();
      for (let i = 0; i < 900 * k; i++) { g.fillStyle = `rgba(235,232,225,${art.random(0.24, 0.75)})`; g.beginPath(); g.arc(art.random(art.W), art.random(art.H), art.random(0.3, 1.2), 0, 7); g.fill(); }
      for (let i = 0; i < 500 * k; i++) { g.fillStyle = `rgba(10,10,14,${art.random(0.3, 0.8)})`; g.beginPath(); g.arc(art.random(art.W), art.random(art.H), art.random(0.4, 1.6), 0, 7); g.fill(); }
      for (let i = 0; i < 70 * k; i++) {
        g.strokeStyle = `rgba(230,228,220,${art.random(0.15, 0.5)})`; g.lineWidth = art.random(0.4, 1.1);
        let x = art.random(art.W), y = art.random(art.H), a = art.random(7); g.beginPath(); g.moveTo(x, y);
        for (let s = 0, n = art.random(6, 30); s < n; s++) { a += art.random(-0.5, 0.5); x += Math.cos(a) * 2.5; y += Math.sin(a) * 2.5; g.lineTo(x, y); }
        g.stroke();
      }
      for (let i = 0; i < 14 * k; i++) {
        const x = art.random(art.W), y = art.random(art.H);
        g.fillStyle = `rgba(8,8,12,${art.random(0.1, 0.27)})`;
        for (let b = 0; b < 40; b++) { g.beginPath(); g.arc(x + art.gauss() * 14, y + art.gauss() * 14, art.random(1, 4.5), 0, 7); g.fill(); }
      }
      g.restore();
    },
    // Short pale fibres, like printed paper. count, alpha 0..0.2.
    fibres(art, o = {}) {
      use(art, 'finish.fibres');
      const g = art.ctx, n = o.count ?? Math.round(art.W * art.H / 400), al = o.alpha ?? 0.08;
      g.save(); g.globalCompositeOperation = 'screen'; g.lineWidth = 0.6;
      for (let i = 0; i < n; i++) {
        const x = art.random(art.W), y = art.random(art.H), a = art.random(Math.PI), l = art.random(3, 12);
        g.strokeStyle = `rgba(255,240,235,${al * art.random(0.5, 1.5)})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
      }
      g.restore();
    },
    // Darker edges. amount 0..0.6.
    vignette(art, o = {}) {
      use(art, 'finish.vignette');
      const g = art.ctx, v = g.createRadialGradient(art.W / 2, art.H / 2, Math.max(art.W, art.H) * 0.3, art.W / 2, art.H / 2, Math.max(art.W, art.H) * 0.75);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${o.amount ?? 0.35})`);
      g.save(); g.fillStyle = v; g.fillRect(0, 0, art.W, art.H); g.restore();
    },
  };

  B.version = '1.0';
  window.B = B;
})();
