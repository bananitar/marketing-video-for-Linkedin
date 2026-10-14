// 10 — "Respectfully."  Serif italic, white on black. Hold, then cut to black.
import { TX, W, H, C, ital, measureRuns, drawRuns, fitRuns, grain } from '../lib.js';
export default {
  start: 37,
  end: 40,
  draw(ctx, t, frame) {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    if (t > 39.4) return; // cut to black
    const run = [ital('Respectfully', C.white), ital('.', C.white)];
    const s = fitRuns(run, W * 0.78, -0.005);
    const m = measureRuns(run, s, -0.005);
    const x0 = (W - m.width) / 2 - m.left, by = H / 2 + (m.asc - m.desc) / 2;
    const wm = measureRuns([run[0]], s, -0.005), dm = measureRuns([run[1]], s, -0.005);
    drawRuns(ctx, [run[0]], s, x0, by, -0.005);
    if (!TX.hide.period) drawRuns(ctx, [run[1]], s, x0 + wm.advance, by, -0.005);
    const dw = dm.right - dm.left;
    TX.marks.period = { cx: x0 + wm.advance + (dm.left + dm.right) / 2, cy: by - dm.asc / 2, w: dw, h: dw, r: dw / 2, rot: 0, color: [243, 239, 231] };
    grain(ctx, frame, 0.07);
  },
};
