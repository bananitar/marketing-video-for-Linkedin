// Mock "bad AI ads": procedurally drawn posters full of generator tells —
// misspellings, warped type, extra parts, two suns. No people, no brands.
import { F, font, rng, makeNoise } from './lib.js';

export const PW = 600, PH = 800;
const ANTON = 'Anton';

export async function loadPosterFonts() {
  if ([...document.fonts].some((f) => f.family === ANTON)) return;
  document.fonts.add(await new FontFace(ANTON, 'url(/assets/fonts/anton-latin-400-normal.woff2)').load());
}

function canvas() {
  const c = document.createElement('canvas'); c.width = PW; c.height = PH;
  return [c, c.getContext('2d')];
}
const grad = (g, stops, x0 = 0, y0 = 0, x1 = 0, y1 = PH) => {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((s, i) => gr.addColorStop(i / (stops.length - 1), s));
  return gr;
};

// Text fitted to a width, optionally warped (sine-sliced columns, like a bad render).
function warpText(g, text, x, y, maxW, { fam = ANTON, size = 140, color = '#fff', warp = 0, italic = false, align = 'left', seed = 1 } = {}) {
  const tmp = document.createElement('canvas');
  tmp.width = PW; tmp.height = Math.ceil(size * 1.5);
  const t = tmp.getContext('2d');
  let fs = size;
  t.font = font(fam, fs, { italic });
  const w0 = t.measureText(text).width;
  if (w0 > maxW) fs *= maxW / w0;
  t.font = font(fam, fs, { italic });
  const w = t.measureText(text).width;
  t.fillStyle = color; t.textBaseline = 'alphabetic';
  const ox = align === 'center' ? (PW - w) / 2 : x;
  t.fillText(text, ox, fs * 1.1);
  const n = makeNoise(seed);
  for (let cx = 0; cx < PW; cx += 2) {
    const dy = warp * (Math.sin(cx * 0.035 + seed) * 0.6 + (n(cx / 40, seed) - 0.5) * 1.4);
    g.drawImage(tmp, cx, 0, 2, tmp.height, cx, y - fs * 1.1 + dy, 2, tmp.height);
  }
  return fs;
}

// Gibberish body copy: real-looking words that are not words.
function gibberish(g, x, y, w, lines, seed, color, size = 15) {
  const r = rng(seed), sy = 'abcdefghilmnoprstuvaeio';
  g.fillStyle = color; g.font = font(F.grot, size, { weight: 900 });
  for (let l = 0; l < lines; l++) {
    let s = '';
    while (g.measureText(s).width < w - 60) {
      const n = 2 + Math.floor(r() * 7);
      for (let i = 0; i < n; i++) s += sy[Math.floor(r() * sy.length)];
      s += r() < 0.15 ? '. ' : ' ';
    }
    g.globalAlpha = 0.75; g.fillText(s.trim(), x, y + l * size * 1.35);
  }
  g.globalAlpha = 1;
}

function sparkle(g, x, y, r, color = '#fff') {
  g.save(); g.translate(x, y); g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, rr = i % 2 ? r * 0.22 : r; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  g.closePath(); g.fill(); g.restore();
}

// A grey sphere that has started to melt: the "product".
function meltedBlob(g, x, y, r) {
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.2);
  gr.addColorStop(0, '#d8d6d2'); gr.addColorStop(1, '#6d6b67');
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(x - r, y);
  g.bezierCurveTo(x - r, y - r * 1.3, x + r, y - r * 1.3, x + r, y);
  g.bezierCurveTo(x + r * 1.1, y + r * 0.5, x + r * 1.6, y + r * 0.7, x + r * 1.5, y + r * 0.85);
  g.lineTo(x - r * 1.3, y + r * 0.85);
  g.bezierCurveTo(x - r * 1.4, y + r * 0.6, x - r * 1.05, y + r * 0.4, x - r, y);
  g.fill();
  g.fillRect(x - r * 0.4, y + r * 0.8, r * 0.16, r * 0.6);
  g.beginPath(); g.arc(x - r * 0.32, y + r * 1.42, r * 0.11, 0, 7); g.fill();
}

const DRAW = [
  // 1. Summer sale, misspelled, sparkles, melted product.
  (g) => {
    g.fillStyle = grad(g, ['#F28A3C', '#E4472A', '#C23A6B']); g.fillRect(0, 0, PW, PH);
    warpText(g, 'SUMMMER', 0, 170, 540, { size: 190, align: 'center', warp: 8, seed: 3 });
    warpText(g, 'SAEL!!', 0, 330, 520, { size: 190, align: 'center', warp: 10, seed: 5, color: '#FFE7A8' });
    meltedBlob(g, 300, 520, 110);
    for (const [x, y, r] of [[120, 420, 30], [470, 400, 22], [430, 640, 34], [150, 650, 18]]) sparkle(g, x, y, r);
    warpText(g, '50% OF EVRYTHING*', 0, 760, 520, { fam: F.grot, size: 46, align: 'center', warp: 3, seed: 7 });
  },
  // 2. Bottle with two necks.
  (g) => {
    g.fillStyle = grad(g, ['#BFE0EC', '#E9F4F7', '#9FC6D6']); g.fillRect(0, 0, PW, PH);
    g.fillStyle = '#5FA3BD';
    g.beginPath(); g.roundRect(190, 330, 220, 360, 50); g.fill();
    for (const nx of [230, 330]) { g.beginPath(); g.roundRect(nx, 200, 44, 160, 14); g.fill(); g.fillStyle = '#E4472A'; g.fillRect(nx - 4, 186, 52, 30); g.fillStyle = '#5FA3BD'; }
    g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(212, 360, 26, 300);
    g.fillStyle = '#F1E8DA'; g.fillRect(190, 450, 220, 120);
    warpText(g, 'Refreshhing.', 0, 130, 520, { fam: F.serif, size: 110, italic: true, color: '#1d4a5c', align: 'center', warp: 4, seed: 11 });
    warpText(g, 'Like never befor', 0, 770, 480, { fam: F.serif, size: 64, color: '#1d4a5c', align: 'center', warp: 2, seed: 12 });
    gibberish(g, 210, 495, 230, 4, 2, '#1d4a5c', 12);
  },
  // 3. A watch with fourteen hours.
  (g) => {
    g.fillStyle = grad(g, ['#7a1d33', '#3d0a18']); g.fillRect(0, 0, PW, PH);
    g.fillStyle = '#d9b46a'; g.fillRect(265, 120, 70, 560);
    g.beginPath(); g.arc(300, 400, 190, 0, 7); g.fill();
    g.fillStyle = '#F1E8DA'; g.beginPath(); g.arc(300, 400, 165, 0, 7); g.fill();
    g.fillStyle = '#3d0a18'; g.font = font(F.serif, 30); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 1; i <= 14; i++) { const a = (i / 14) * Math.PI * 2 - Math.PI / 2; g.fillText(String(i), 300 + Math.cos(a) * 135, 400 + Math.sin(a) * 135); }
    g.strokeStyle = '#3d0a18'; g.lineCap = 'round';
    for (const [a, l, w] of [[-1.1, 100, 8], [0.6, 130, 5], [2.2, 120, 4]]) { g.lineWidth = w; g.beginPath(); g.moveTo(300, 400); g.lineTo(300 + Math.cos(a) * l, 400 + Math.sin(a) * l); g.stroke(); }
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    warpText(g, 'TIMELESS TIME', 0, 690, 540, { fam: ANTON, size: 96, color: '#d9b46a', align: 'center', warp: 3, seed: 21 });
    warpText(g, 'is now. always. now.', 0, 760, 420, { fam: F.serif, size: 50, italic: true, color: '#F1E8DA', align: 'center', seed: 22 });
  },
  // 4. Burger with too many layers.
  (g) => {
    g.fillStyle = '#F1E8DA'; g.fillRect(0, 0, PW, PH);
    const layers = ['#d79a48', '#5a2a18', '#7FAF4B', '#E4472A', '#F2D36B', '#5a2a18', '#7FAF4B', '#E4472A', '#5a2a18', '#d79a48'];
    layers.forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.ellipse(300 + Math.sin(i) * 14, 640 - i * 34, 200 - Math.abs(i - 5) * 4, 30, 0, 0, 7); g.fill(); });
    g.fillStyle = '#d79a48'; g.beginPath(); g.ellipse(300, 300, 190, 110, 0, Math.PI, 0); g.fill();
    warpText(g, 'Taste the', 0, 110, 500, { fam: F.serif, size: 90, italic: true, color: '#5B1526', align: 'center', warp: 3, seed: 31 });
    warpText(g, 'TASTIEST TASTE', 0, 200, 560, { fam: ANTON, size: 110, color: '#E4472A', align: 'center', warp: 7, seed: 32 });
    gibberish(g, 70, 735, 520, 3, 4, '#5B1526', 14);
  },
  // 5. Landscape with two suns.
  (g) => {
    g.fillStyle = grad(g, ['#5B1526', '#C23A6B', '#F28A3C', '#F2D36B']); g.fillRect(0, 0, PW, PH);
    for (const [x, y, r] of [[200, 430, 70], [400, 400, 55]]) { g.fillStyle = '#FFF1C2'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.fillStyle = '#3d0a18';
    g.beginPath(); g.moveTo(0, 560); g.lineTo(140, 430); g.lineTo(250, 520); g.lineTo(380, 390); g.lineTo(600, 560); g.lineTo(600, 800); g.lineTo(0, 800); g.fill();
    g.fillStyle = '#5B1526';
    g.beginPath(); g.moveTo(0, 640); g.lineTo(200, 560); g.lineTo(420, 650); g.lineTo(600, 600); g.lineTo(600, 800); g.lineTo(0, 800); g.fill();
    warpText(g, 'LIVE YOUR', 0, 130, 520, { fam: F.sans, size: 92, color: '#fff', align: 'center', warp: 4, seed: 41 });
    warpText(g, 'BEST LIFE', 0, 230, 520, { fam: F.sans, size: 92, color: '#fff', align: 'center', warp: 6, seed: 42 });
    warpText(g, 'TODAY ALWAYS', 0, 310, 470, { fam: F.sans, size: 70, color: '#FFE7A8', align: 'center', warp: 9, seed: 43 });
  },
  // 6. Phone with nine lenses.
  (g) => {
    g.fillStyle = '#1c1b1f'; g.fillRect(0, 0, PW, PH);
    g.fillStyle = grad(g, ['#cfd3d8', '#7d8288'], 150, 0, 450, 0);
    g.beginPath(); g.roundRect(150, 170, 300, 520, 46); g.fill();
    g.fillStyle = '#2a2a2e'; g.beginPath(); g.roundRect(180, 200, 190, 190, 36); g.fill();
    for (let i = 0; i < 9; i++) { const x = 212 + (i % 3) * 63, y = 232 + Math.floor(i / 3) * 63; g.fillStyle = '#0b0b0d'; g.beginPath(); g.arc(x, y, 25, 0, 7); g.fill(); g.fillStyle = '#4a5f8a'; g.beginPath(); g.arc(x - 6, y - 6, 7, 0, 7); g.fill(); }
    warpText(g, 'INNOVATION,', 0, 110, 500, { fam: F.grot, size: 80, color: '#fff', align: 'center', seed: 51 });
    warpText(g, 'INNOVATED.', 0, 770, 500, { fam: F.grot, size: 80, color: '#E4472A', align: 'center', warp: 3, seed: 52 });
  },
  // 7. Buy one get one get one.
  (g) => {
    g.fillStyle = '#E4472A'; g.fillRect(0, 0, PW, PH);
    g.save(); g.translate(300, 400); g.fillStyle = '#F2D36B';
    g.beginPath(); for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2, r = i % 2 ? 210 : 260; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); g.restore();
    warpText(g, 'BUY 1', 0, 330, 380, { fam: ANTON, size: 150, color: '#5B1526', align: 'center', warp: 4, seed: 61 });
    warpText(g, 'GET 1', 0, 470, 380, { fam: ANTON, size: 150, color: '#5B1526', align: 'center', warp: 6, seed: 62 });
    warpText(g, 'GET 1 GET', 0, 560, 340, { fam: ANTON, size: 80, color: '#5B1526', align: 'center', warp: 9, seed: 63 });
    warpText(g, 'LIMMITED TIME OFER', 0, 110, 520, { fam: F.grot, size: 56, color: '#fff', align: 'center', warp: 2, seed: 64 });
  },
  // 8. Perfume glowing.
  (g) => {
    g.fillStyle = grad(g, ['#2b0b17', '#5B1526', '#2b0b17']); g.fillRect(0, 0, PW, PH);
    const gl = g.createRadialGradient(300, 450, 10, 300, 450, 300); gl.addColorStop(0, 'rgba(242,125,184,0.65)'); gl.addColorStop(1, 'rgba(242,125,184,0)');
    g.fillStyle = gl; g.fillRect(0, 0, PW, PH);
    g.fillStyle = 'rgba(241,232,218,0.85)'; g.beginPath(); g.roundRect(200, 330, 200, 270, 30); g.fill();
    g.fillStyle = '#d9b46a'; g.fillRect(260, 260, 80, 80); g.fillRect(250, 240, 100, 30);
    for (const [x, y, r] of [[160, 300, 26], [450, 340, 20], [470, 560, 30], [130, 600, 16]]) sparkle(g, x, y, r, '#FFD1E8');
    warpText(g, 'Luxxury Essense', 0, 150, 540, { fam: F.serif, size: 90, italic: true, color: '#F1E8DA', align: 'center', warp: 3, seed: 71 });
    warpText(g, 'eau de parfun', 0, 720, 360, { fam: F.serif, size: 54, color: '#d9b46a', align: 'center', seed: 72 });
  },
];

export function drawPoster(i) {
  const [c, g] = canvas();
  DRAW[i % DRAW.length](g);
  return c;
}
export const POSTER_COUNT = DRAW.length;
