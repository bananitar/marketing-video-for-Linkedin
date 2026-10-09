// 7 — "The machine has no taste. It was hoping you'd bring some."
// Flat black poster type on off-white; "taste." is inflated glossy pink 3D on top.
import {
  W, H, C, sans, ital, fitRuns, measureRuns, drawRuns, ease, prog, lerp, grain, drawWithShadow,
} from '../lib.js';
import { THREE, studioScene, pixelCamera, px, render, puffyGlyph, glossyPink } from '../gl.js';

const T0 = 24;
const MARGIN = 40;
const TRACK = -0.04;
const PUFF_AT = 25.0;     // "taste." inflates
const SECOND_AT = 26.55;  // second sentence lands

let L, scene3d, cam, letters;

function build() {
  const fit = (runs, w = W - MARGIN * 2, tr = TRACK) => {
    const size = fitRuns(runs, w, tr);
    return { runs, size, m: measureRuns(runs, size, tr), tr };
  };
  const a = fit([sans('The machine', C.black)]);
  const b = fit([sans('has no', C.black)]);
  const c = fit([sans('It was hoping', C.black)]);
  const d = fit([sans('you’d bring ', C.black), ital('some.', C.black, { scale: 1.3, tracking: -0.01 })]);
  a.x = MARGIN - a.m.left; a.y = 70 + a.m.asc;
  b.x = MARGIN - b.m.left; b.y = a.y + a.m.desc + 16 + b.m.asc;
  d.x = MARGIN - d.m.left; d.y = H - 80 - d.m.desc;
  c.x = MARGIN - c.m.left; c.y = d.y - d.m.asc - 22 - c.m.desc;
  L = { a, b, c, d };
}

function build3d() {
  scene3d = studioScene();
  cam = pixelCamera(24);
  const word = 'taste.';
  const size = 380;
  const group = new THREE.Group();
  const mat = glossyPink();
  let x = 0;
  letters = [];
  // Hand-placed jitter so the letters jostle like squeezed balloons.
  const jit = [
    { y: 26, rz: 0.12, ry: -0.18 },
    { y: -22, rz: -0.08, ry: 0.12 },
    { y: 14, rz: 0.10, ry: -0.08 },
    { y: -26, rz: -0.14, ry: 0.15 },
    { y: 6, rz: 0.06, ry: -0.12 },
    { y: -10, rz: 0, ry: 0 },
  ];
  for (let i = 0; i < word.length; i++) {
    const { geo, advance } = puffyGlyph(word[i], size, { swell: 0.022, depth: 0.75, step: 1 });
    const mesh = new THREE.Mesh(geo, mat);
    const pivot = new THREE.Group();
    pivot.add(mesh);
    pivot.position.set(x, jit[i].y, i * 6);
    pivot.userData = { ...jit[i], i };
    group.add(pivot);
    letters.push(pivot);
    x += advance * 0.95;
  }
  // Centre the word horizontally, sit it across the gap under "has no".
  const [cx, cy] = px(W / 2, L.b.y + 330);
  const fitS = Math.min(1, (W - 110) / x);
  group.scale.setScalar(fitS);
  group.position.set(cx - (x * fitS) / 2 + 6, cy, 60);
  group.rotation.set(-0.12, 0.08, -0.05);
  scene3d.add(group);
}

export default {
  start: 24,
  end: 29,
  draw(ctx, t, frame) {
    if (!L) { build(); build3d(); }
    const lt = t - T0;
    ctx.fillStyle = C.white;
    ctx.fillRect(0, 0, W, H);

    // Line A/B: masked slide-up per line, staggered.
    const rows = [[L.a, 0.0], [L.b, 0.12]];
    for (const [r, delay] of rows) {
      const k = ease.outExpo(prog(lt, delay, delay + 0.5));
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, r.y - r.m.asc - 4, W, r.m.asc + r.m.desc + 8);
      ctx.clip();
      drawRuns(ctx, r.runs, r.size, r.x, r.y + (1 - k) * (r.m.asc + r.m.desc + 10), r.tr);
      ctx.restore();
    }

    // Second sentence: slides in from the left edge, second line a beat later.
    const rows2 = [[L.c, SECOND_AT - T0], [L.d, SECOND_AT - T0 + 0.14]];
    for (const [r, delay] of rows2) {
      const k = ease.outExpo(prog(lt, delay, delay + 0.45));
      if (k <= 0) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, r.y - r.m.asc - 30, W, r.m.asc + r.m.desc + 60);
      ctx.clip();
      drawRuns(ctx, r.runs, r.size, r.x - (1 - k) * (r.m.width + 80), r.y, r.tr);
      ctx.restore();
    }

    // Inflate the letters one after another with an elastic overshoot.
    let any = false;
    for (const p of letters) {
      const { i, rz, ry } = p.userData;
      const k = prog(t, PUFF_AT + i * 0.055, PUFF_AT + i * 0.055 + 0.7);
      const s = k <= 0 ? 0.0001 : ease.outElastic(k);
      const z = k <= 0 ? 0.0001 : ease.outBack(prog(t, PUFF_AT + i * 0.055, PUFF_AT + i * 0.055 + 0.35), 3);
      p.scale.set(s, s, Math.max(0.0001, z));
      const idle = Math.sin((t - PUFF_AT) * 2.2 + i * 1.3) * 0.03;
      p.rotation.set(0, ry + idle, rz + idle * 0.5);
      if (k > 0) any = true;
    }
    if (any) drawWithShadow(ctx, render(scene3d, cam), { dx: 8, dy: 30, blur: 20, alpha: 0.26 });

    grain(ctx, frame, 0.07, 'soft-light');
  },
};
