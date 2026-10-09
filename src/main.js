// Timeline + deterministic frame renderer. window.renderAt(t) draws time t.
import { W, H, FPS, loadFonts, initGrain } from './lib.js';
import s01 from './scenes/s01.js';
import s02 from './scenes/s02.js';
import s03 from './scenes/s03.js';
import s04 from './scenes/s04.js';
import s05 from './scenes/s05.js';
import s06 from './scenes/s06.js';
import s07 from './scenes/s07.js';
import s08 from './scenes/s08.js';
import s09 from './scenes/s09.js';
import s10 from './scenes/s10.js';

const scenes = [s01, s02, s03, s04, s05, s06, s07, s08, s09, s10];
const stage = document.getElementById('stage');
const ctx = stage.getContext('2d');

window.renderAt = (t) => {
  const frame = Math.round(t * FPS);
  const s = scenes.find((sc) => t >= sc.start && t < sc.end);
  ctx.save();
  if (s) s.draw(ctx, t, frame);
  else { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
};

window.__ready = (async () => {
  await loadFonts();
  initGrain();
  for (const sc of scenes) await sc.prepare?.();
  return true;
})();
