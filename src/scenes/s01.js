// 1 — "Your AI ads suck."  Black and silence, then a hard cut to full-bleed type.
import { W, H, C, sans, fitRuns, measureRuns, drawRuns, grain, vignette } from '../lib.js';

const MARGIN = 40;
const GAP = 26;
const TRACK = -0.035;
const CUT = 0.5; // seconds of black before the hit

const lines = [
  [sans('Your', C.white)],
  [sans('AI ads', C.white)],
  [sans('suck', C.white), sans('.', C.orange)],
];

let layout;
function build() {
  const rows = lines.map((runs) => {
    const size = fitRuns(runs, W - MARGIN * 2, TRACK);
    const m = measureRuns(runs, size, TRACK);
    return { runs, size, m, h: m.asc + m.desc };
  });
  const total = rows.reduce((s, r) => s + r.h, 0) + GAP * (rows.length - 1);
  let y = (H - total) / 2;
  for (const r of rows) {
    r.x = MARGIN - r.m.left;
    r.y = y + r.m.asc;
    y += r.h + GAP;
  }
  layout = rows;
}

export default {
  start: 0,
  end: 3,
  draw(ctx, t, frame) {
    if (!layout) build();
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    if (t < CUT) return;

    const k = t - CUT;
    // Hit: lands a touch oversized and snaps home in a few frames,
    // then a barely-there push-in carries the hold.
    const s = 1 + 0.07 * Math.exp(-k * 22) + 0.018 * (k / (3 - CUT));
    ctx.fillStyle = C.black;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(s, s);
    ctx.translate(-W / 2, -H / 2);
    for (const r of layout) drawRuns(ctx, r.runs, r.size, r.x, r.y, TRACK);
    ctx.restore();
    vignette(ctx, 0.45);
    grain(ctx, frame, 0.09);
  },
};
