// 10 — "Respectfully."  Serif italic, white on black. Hold, then cut to black.
import { W, H, C, ital, measureRuns, drawRuns, fitRuns, grain } from '../lib.js';
export default {
  start: 37,
  end: 40,
  draw(ctx, t, frame) {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    if (t > 39.4) return; // cut to black
    const run = [ital('Respectfully.', C.white)];
    const s = fitRuns(run, W * 0.78, -0.005);
    const m = measureRuns(run, s, -0.005);
    drawRuns(ctx, run, s, (W - m.width) / 2 - m.left, H / 2 + (m.asc - m.desc) / 2, -0.005);
    grain(ctx, frame, 0.07);
  },
};
