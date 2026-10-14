// Timeline + deterministic frame renderer. window.renderAt(t) draws time t.
import { W, H, FPS, loadFonts, initGrain } from './lib.js';
import s01, { DOT_POS } from './scenes/s01.js';
import { FX, TURN } from './transitions.js';
import { TX } from './lib.js';
import s02 from './scenes/s02.js';
import s03 from './scenes/s03.js';
import s04 from './scenes/s04.js';
import s05 from './scenes/s05.js';
import s06, { DOOR_RECT } from './scenes/s06.js';
import s07 from './scenes/s07.js';
import s08 from './scenes/s08.js';
import s09 from './scenes/s09.js';
import s10 from './scenes/s10.js';

const scenes = [s01, s02, s03, s04, s05, s06, s07, s08, s09, s10];
const stage = document.getElementById('stage');
const ctx = stage.getContext('2d');

// Transitions: at = boundary time, [a, b] = window around it (seconds).
const STAMP_POS = { x: 560, y: 700 };
const TRANSITIONS = [
  { at: 3, a: -0.45, b: 0.25, fx: 'fall', opt: () => DOT_POS },
  { at: 6, a: -0.55, b: 0.3, fx: 'portal', opt: () => ({ x: 905, y: 885 }) },
  { at: 11, a: -0.7, b: 0.4, fx: 'carry', opt: () => ({ from: 'pill', to: 'receipt', dir: 'x', arc: 160 }) },
  { at: 15, a: -0.6, b: 0.25, fx: 'carry', opt: () => ({ from: 'stamp', to: 'frame', dir: 'up', arc: 0, frameColor: [228, 71, 42] }) },
  { at: 20, a: -0.6, b: 0, fx: 'pullback', opt: () => ({ rect: DOOR_RECT }) },
  { at: 24, a: -0.6, b: 0.45, fx: 'carry', opt: () => ({ from: 'flood', to: 'knot', dir: 'up', arc: 60, sphere: true }) },
  { at: 29, a: -0.95, b: 0.55, fx: 'turn' },
  { at: 34, a: -0.22, b: 0.14, fx: 'snap' },
  { at: 37, a: -0.5, b: 0.5, fx: 'carry', opt: () => ({ from: 'rec', to: 'period', dir: 'push', arc: 0 }) },
];
const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
const bufA = mk(), bufB = mk();
const sceneAt = (t) => scenes.find((sc) => t >= sc.start && t < sc.end);

function drawScene(g, t, frame) {
  const s = sceneAt(t);
  g.save();
  if (s) s.draw(g, t, frame);
  else { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); }
  g.restore();
}

window.renderAt = (t) => {
  const frame = Math.round(t * FPS);
  const tr = TRANSITIONS.find((x) => t >= x.at + x.a && t < x.at + x.b);
  if (!tr) return drawScene(ctx, t, frame);
  const ga = bufA.getContext('2d'), gb = bufB.getContext('2d');
  const p = (t - (tr.at + tr.a)) / (tr.b - tr.a);
  const turn = tr.fx === 'turn' ? TURN.shifts(p) : null;
  TX.marks.rec = { cx: 954, cy: 55, w: 18, h: 18, r: 9, rot: 0, color: [228, 71, 42] };
  TX.marks.flood = { cx: 560, cy: 820, w: 120, h: 120, r: 60, rot: 0, color: [143, 141, 137] };
  if (tr.fx === 'carry' && tr.opt?.().to === 'period') TX.hide = { period: true };
  if (turn) { TX.shift = turn.a; TX.hide = { dot: true }; }
  drawScene(ga, Math.min(t, tr.at - 1e-4), frame);
  if (turn) { TX.shift = turn.b; TX.hide = { q: true }; }
  if (tr.fx === 'carry' && tr.opt?.().to === 'period') TX.hide = { period: true };
  drawScene(gb, Math.max(t, tr.at), frame);
  TX.shift = 0; TX.hide = {};
  ctx.save();
  FX[tr.fx](ctx, bufA, bufB, p, tr.opt?.(), t);
  ctx.restore();
};

window.__ready = (async () => {
  await loadFonts();
  initGrain();
  for (const sc of scenes) await sc.prepare?.();
  return true;
})();
