// Shared constants and helpers: palette, fonts, easing, text layout, grain.

export const W = 1080;
export const H = 1350;
export const FPS = 30;

export const C = {
  black: '#0D0C0B',
  grey: '#D8D4CD',      // warm light grey
  greyCool: '#DAD9D5',  // receipt backdrop
  white: '#F3EFE7',     // off-white
  paper: '#F6F3EC',
  orange: '#E4472A',    // red-orange
  burgundy: '#5B1526',
  ice: '#CFE2E9',       // pale ice blue
  pink: '#F27DB8',      // glossy pink, line 7 only
};

export const F = {
  sans: 'Archivo Black',
  serif: 'Instrument Serif',
  mono: 'Space Mono',
  grot: 'Inter Tight',
  news: 'Newsreader',
};

export async function loadFonts() {
  const faces = [
    new FontFace(F.sans, 'url(/assets/fonts/archivo-black-latin-400-normal.woff2)'),
    new FontFace(F.serif, 'url(/assets/fonts/instrument-serif-latin-400-normal.woff2)'),
    new FontFace(F.serif, 'url(/assets/fonts/instrument-serif-latin-400-italic.woff2)', { style: 'italic' }),
    new FontFace(F.mono, 'url(/assets/fonts/space-mono-latin-400-normal.woff2)'),
    new FontFace(F.mono, 'url(/assets/fonts/space-mono-latin-700-normal.woff2)', { weight: '700' }),
    new FontFace(F.grot, 'url(/assets/fonts/inter-tight-latin-900-normal.woff2)', { weight: '900' }),
    new FontFace(F.news, 'url(/assets/fonts/newsreader-latin-400-italic.woff2)', { style: 'italic' }),
  ];
  for (const f of faces) document.fonts.add(await f.load());
}

// ---------- easing ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const prog = (t, a, b) => clamp((t - a) / (b - a));
export const ease = {
  outExpo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inExpo: (t) => (t <= 0 ? 0 : Math.pow(2, 10 * t - 10)),
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outBack: (t, s = 1.7) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2),
  outElastic: (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
  },
};

// Deterministic PRNG so every render is identical.
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- text ----------
export function font(family, size, { italic = false, weight = 400 } = {}) {
  return `${italic ? 'italic ' : ''}${weight} ${size}px "${family}"`;
}

const mctx = document.createElement('canvas').getContext('2d');

// Measure a run list: [{text, family, italic, weight, color}] at a given size.
// `tracking` is letter-spacing in em. Returns ink bounds relative to the pen origin.
export function measureRuns(runs, size, tracking = 0) {
  let x = 0, left = Infinity, right = -Infinity, asc = 0, desc = 0;
  const placed = [];
  for (const r of runs) {
    const sz = size * (r.scale || 1);
    mctx.font = font(r.family, sz, r);
    mctx.letterSpacing = `${(r.tracking ?? tracking) * sz}px`;
    const m = mctx.measureText(r.text);
    placed.push({ ...r, x, size: sz });
    left = Math.min(left, x - m.actualBoundingBoxLeft);
    right = Math.max(right, x + m.actualBoundingBoxRight);
    asc = Math.max(asc, m.actualBoundingBoxAscent);
    desc = Math.max(desc, m.actualBoundingBoxDescent);
    x += m.width + (r.gap || 0) * sz;
  }
  return { placed, advance: x, left, right, width: right - left, asc, desc };
}

// Font size at which the runs' ink exactly spans `width`.
export function fitRuns(runs, width, tracking = 0) {
  const m = measureRuns(runs, 200, tracking);
  return (200 * width) / m.width;
}

export function drawRuns(ctx, runs, size, x, y, tracking = 0) {
  const m = measureRuns(runs, size, tracking);
  for (const p of m.placed) {
    ctx.font = font(p.family, p.size, p);
    ctx.letterSpacing = `${(p.tracking ?? tracking) * p.size}px`;
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, x + p.x, y);
  }
  ctx.letterSpacing = '0px';
  return m;
}

// Shorthand run constructors.
export const sans = (text, color, o = {}) => ({ text, color, family: F.sans, ...o });
export const ital = (text, color, o = {}) => ({ text, color, family: F.serif, italic: true, ...o });
export const mono = (text, color, o = {}) => ({ text, color, family: F.mono, ...o });
export const grot = (text, color, o = {}) => ({ text, color, family: F.grot, weight: 900, ...o });
export const news = (text, color, o = {}) => ({ text, color, family: F.news, italic: true, ...o });

// ---------- grain ----------
// A handful of pre-baked monochrome noise plates, cycled per frame.
const grainPlates = [];
export function initGrain(count = 6) {
  for (let i = 0; i < count; i++) {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const img = g.createImageData(W, H);
    const r = rng(1000 + i);
    for (let p = 0; p < img.data.length; p += 4) {
      // Slightly clumped grain: average two samples for a softer, filmic look.
      const v = ((r() + r()) * 0.5) * 255;
      img.data[p] = img.data[p + 1] = img.data[p + 2] = v;
      img.data[p + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    grainPlates.push(c);
  }
}

export function grain(ctx, frame, amount = 0.08, mode = 'overlay') {
  ctx.save();
  ctx.globalCompositeOperation = mode;
  ctx.globalAlpha = amount;
  ctx.drawImage(grainPlates[frame % grainPlates.length], 0, 0);
  ctx.restore();
}

export function vignette(ctx, strength = 0.35) {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.8);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${strength})`);
  ctx.save();
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

export function offscreen(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

// Draw an image (e.g. the WebGL canvas) with a soft contact shadow under it.
export function drawWithShadow(ctx, img, { dx = 0, dy = 24, blur = 18, alpha = 0.28, tint = 'rgba(0,0,0,1)' } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.filter = `blur(${blur}px) brightness(0)`;
  ctx.drawImage(img, dx, dy, W, H);
  ctx.restore();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, W, H);
}

// Smooth 2D value noise (deterministic), ~[0,1]. Octaves add detail.
export function makeNoise(seed = 1) {
  const r = rng(seed);
  const N = 256, perm = new Uint8Array(N * 2), val = new Float32Array(N);
  for (let i = 0; i < N; i++) { perm[i] = i; val[i] = r(); }
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < N; i++) perm[i + N] = perm[i];
  const sm = (t) => t * t * (3 - 2 * t);
  const n2 = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const a = val[perm[(xi & 255) + perm[yi & 255]]], b = val[perm[((xi + 1) & 255) + perm[yi & 255]]];
    const c = val[perm[(xi & 255) + perm[(yi + 1) & 255]]], d = val[perm[((xi + 1) & 255) + perm[(yi + 1) & 255]]];
    const u = sm(xf), v = sm(yf);
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  };
  return (x, y, oct = 1) => {
    let s = 0, amp = 1, f = 1, tot = 0;
    for (let o = 0; o < oct; o++) { s += n2(x * f, y * f) * amp; tot += amp; amp *= 0.5; f *= 2; }
    return s / tot;
  };
}

// Shot list helper: returns { i, k, q } — cut index, seconds into the cut, 0..1 progress.
export function shotAt(t, cuts, end) {
  let i = 0;
  while (i + 1 < cuts.length && t >= cuts[i + 1]) i++;
  const t0 = cuts[i], t1 = cuts[i + 1] ?? end;
  return { i, k: t - t0, q: clamp((t - t0) / (t1 - t0)) };
}

// Shared state a transition sets before drawing the scenes on either side of it:
// shift = screen-space pan (px) — scenes rotate their camera to match and slide
// their overlay type by the same amount; hide = glyphs a match cut has taken over;
// marks = where scenes drew those glyphs (filled in by the scenes).
export const TX = { shift: 0, hide: {}, marks: {} };
export function panCamera(cam, shift) {
  if (!shift) return;
  const f = (H / 2) / Math.tan(THREE_DEG(cam.fov) / 2);
  cam.rotateY(Math.atan(shift / f));
  cam.updateMatrixWorld();
}
const THREE_DEG = (d) => (d * Math.PI) / 180;
