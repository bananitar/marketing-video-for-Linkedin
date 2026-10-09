// The APPROVED rubber stamp — a screen-space graphic that hits the video itself.
// Used exactly twice: line 4 (large, over everything) and line 9 (small, corner).
import { C, F, font, makeNoise, rng, ease, prog, lerp, clamp } from './lib.js';

const SW = 1000, SH = 340; // stamp artwork size at scale 1
let art;

function buildArt() {
  const pad = 30;
  const w = SW + pad * 2, h = SH + pad * 2;
  // 1. Clean shape mask.
  const m = document.createElement('canvas'); m.width = w; m.height = h;
  const g = m.getContext('2d');
  g.translate(pad, pad);
  g.strokeStyle = '#000'; g.fillStyle = '#000';
  g.lineWidth = 18; g.beginPath(); g.roundRect(9, 9, SW - 18, SH - 18, 34); g.stroke();
  g.lineWidth = 6; g.beginPath(); g.roundRect(40, 40, SW - 80, SH - 80, 18); g.stroke();
  let fs = 200;
  g.font = font(F.sans, fs);
  g.letterSpacing = '4px';
  fs *= (SW - 170) / g.measureText('APPROVED').width;
  g.font = font(F.sans, fs);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('APPROVED', SW / 2, SH / 2 + fs * 0.04);

  // 2. Soften, then re-threshold against noise: rough, chewed rubber edges.
  const b = document.createElement('canvas'); b.width = w; b.height = h;
  const bg = b.getContext('2d');
  bg.filter = 'blur(2.2px)';
  bg.drawImage(m, 0, 0);
  const src = bg.getImageData(0, 0, w, h);
  const out = bg.createImageData(w, h);
  const nEdge = makeNoise(5), nInk = makeNoise(11), nGrain = makeNoise(23);
  const r = rng(77);
  const [cr, cg, cb] = [0xE4, 0x47, 0x2A];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const a = src.data[i + 3] / 255;
      if (a < 0.02) continue;
      const edge = a + (nEdge(x / 6, y / 6, 3) - 0.5) * 0.55;
      const cover = clamp((edge - 0.42) / 0.14);
      if (cover <= 0) continue;
      // Uneven ink: broad pressure falloff (one side pressed harder),
      // mottled patches, fine rubber grain and dry pinholes.
      const pressure = 0.78 + 0.22 * (1 - x / w) * 0.6 + 0.22 * (y / h) * 0.4;
      const mottled = 0.7 + 0.3 * nInk(x / 70, y / 70, 3);
      const grain = 0.82 + 0.18 * nGrain(x / 2.2, y / 2.2, 2);
      const pin = r() < 0.012 ? 0.15 : 1;
      const ink = clamp(cover * pressure * mottled * grain * pin * 1.12);
      out.data[i] = cr; out.data[i + 1] = cg; out.data[i + 2] = cb;
      out.data[i + 3] = ink * 255;
    }
  }
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d').putImageData(out, 0, 0);
  art = c;
}

// Impact timing helpers. Returns 0..1 jolt strength for the camera.
export function stampJolt(t, hit) {
  const k = t - hit;
  if (k < 0) return 0;
  return Math.exp(-k * 14) * Math.cos(k * 40);
}

// Draw the stamp hitting the screen at time `hit`.
// x, y: centre in frame px. width: final printed width. rot: radians.
export function drawStamp(ctx, t, hit, { x, y, width = 860, rot = -0.16, mode = 'multiply', alpha = 1 } = {}) {
  if (!art) buildArt();
  const k = t - hit;
  if (k < -0.1) return;
  const s0 = width / SW;
  let sx = 1, sy = 1, a = alpha, lift = 0;
  if (k < 0) {
    // Approach: comes down from "above the glass" — large, faint, fast.
    const p = ease.inExpo(prog(k, -0.1, 0));
    sx = sy = lerp(1.9, 1, p);
    a = alpha * lerp(0.0, 0.5, p);
  } else {
    // Impact: a few frames of squash (wide and flat), then the rubber recovers.
    const q = Math.exp(-k * 24);
    sx = 1 + 0.07 * q;
    sy = 1 - 0.09 * q;
    lift = 0;
  }
  ctx.save();
  ctx.globalCompositeOperation = mode;
  ctx.globalAlpha = a;
  ctx.translate(x, y + lift);
  ctx.rotate(rot);
  ctx.scale(s0 * sx, s0 * sy);
  ctx.drawImage(art, -art.width / 2, -art.height / 2);
  // A second, normal-blend pass keeps the ink on-brand red-orange over any tone.
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = a * 0.55;
  ctx.drawImage(art, -art.width / 2, -art.height / 2);
  ctx.restore();
  // Ink is wettest right at impact: a brief extra density pass.
  if (k >= 0 && k < 0.25) {
    ctx.save();
    ctx.globalCompositeOperation = mode;
    ctx.globalAlpha = 0.35 * (1 - k / 0.25);
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(s0 * sx, s0 * sy);
    ctx.drawImage(art, -art.width / 2, -art.height / 2);
    ctx.restore();
  }
}

// The finished ink artwork, for use as a texture (e.g. marks on objects).
export function stampArt() {
  if (!art) buildArt();
  return art;
}
