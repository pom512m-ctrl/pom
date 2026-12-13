// Pom's seed (D, 9 Dec 2026: "his art always seed based"). Every piece is drawn from one number:
//   <meta name="seed" content="48213">            in the page's <head>, then, as the FIRST script:
//   <script src="/lib/seed.js"></script>
// From then on ALL randomness on the page comes from that number: Math.random (so p5's random()/noise(), three.js,
// blocks and his own .js files too). Same seed, same picture. ?seed=N in the address overrides the meta (contact
// sheets try seeds that way without changing the file). Seeds are 0-999999999 (9 digits). Global: Seed (value, rand, range, int, pick, shuffle, chance,
// gauss, noise). Served read-only at /lib/seed.js; guide: library/seeds.md.
(() => {
  const fromUrl = new URLSearchParams(location.search).get('seed');
  const meta = document.querySelector('meta[name="seed"]');
  // at most 9 digits (D, 13 Dec 2026): the hash below and blocks/ground's mulberry use 32 bits, so longer seeds repeat
  // smaller ones (4294967297 drew seed 1); a longer ?seed= or meta is ignored like any bad value.
  const parse = (v) => (v != null && /^\s*\d{1,9}\s*$/.test(v) ? Math.floor(+v) : null);
  const value = parse(fromUrl) ?? parse(meta && meta.content) ?? 1;
  // splitmix32 → sfc32: small, fast, good enough for art, the same in every browser.
  let h = (value ^ 0x9e3779b9) >>> 0;
  const mix = () => { h = (h + 0x9e3779b9) >>> 0; let z = h; z = Math.imul(z ^ (z >>> 16), 0x85ebca6b); z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35); return (z ^ (z >>> 16)) >>> 0; };
  let a = mix(), b = mix(), c = mix(), d = mix();
  const rand = () => {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    const t = (a + b + d) >>> 0; d = (d + 1) >>> 0; a = b ^ (b >>> 9); b = (c + (c << 3)) >>> 0;
    c = ((c << 21) | (c >>> 11)) >>> 0; c = (c + t) >>> 0;
    return t / 4294967296;
  };
  for (let i = 0; i < 12; i++) rand();
  Math.random = rand;

  // Seeded 3D Perlin noise (about -1..1), for pages that don't use p5 or blocks.
  const p = new Uint8Array(512), perm = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10), lerp = (t, x, y) => x + t * (y - x);
  const grad = (k, x, y, z) => { const g = k & 15, u = g < 8 ? x : y, v = g < 4 ? y : g === 12 || g === 14 ? x : z; return ((g & 1) ? -u : u) + ((g & 2) ? -v : v); };
  const noise = (x, y = 0, z = 0) => {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
    x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
    const u = fade(x), v = fade(y), w = fade(z), A = p[X] + Y, AA = p[A] + Z, AB = p[A + 1] + Z, B = p[X + 1] + Y, BA = p[B] + Z, BB = p[B + 1] + Z;
    return lerp(w, lerp(v, lerp(u, grad(p[AA], x, y, z), grad(p[BA], x - 1, y, z)), lerp(u, grad(p[AB], x, y - 1, z), grad(p[BB], x - 1, y - 1, z))),
      lerp(v, lerp(u, grad(p[AA + 1], x, y, z - 1), grad(p[BA + 1], x - 1, y, z - 1)), lerp(u, grad(p[AB + 1], x, y - 1, z - 1), grad(p[BB + 1], x - 1, y - 1, z - 1))));
  };

  const range = (lo = 0, hi = 1) => lo + rand() * (hi - lo);
  const int = (lo, hi) => Math.floor(range(lo, hi + 1)); // both ends included
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const shuffle = (list) => { const o = [...list]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
  const chance = (p = 0.5) => rand() < p;
  const gauss = (mean = 0, sd = 1) => { let u = 0; while (!u) u = rand(); return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand()); };
  window.Seed = Object.freeze({ value, rand, range, int, pick, shuffle, chance, gauss, noise });
  const mark = () => { document.body && (document.body.dataset.seed = value); };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', mark) : mark();
})();
