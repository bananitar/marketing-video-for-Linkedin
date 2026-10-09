// 9 — Supervision. "It just had supervision."
// The studio again, seen by a security camera in the high corner: wide-angle,
// barrel-distorted, dim and desaturated, with a timestamp. A few stray spheres
// are left on the floor. The APPROVED stamp lands, small, in the corner.
import { W, H, C, F, font, ital, measureRuns, drawRuns, grain, prog, ease } from '../lib.js';
import { renderShot } from '../gl.js';
import { THREE, aimShadowAt } from '../sets/kit.js';
import { buildStudio, PLINTH } from '../sets/studio.js';
import { drawStamp } from '../stamp.js';

const T0 = 34;
export const STAMP2_AT = 35.15;

let st, feed, feedG, out, outG;

// Barrel distortion + CCTV grade, done per pixel on the composited feed.
function cctv(src) {
  const sd = src.data, od = out.data;
  const cx = W / 2, cy = H / 2, norm = Math.hypot(cx, cy), k = 0.16;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = (x - cx) / norm, dy = (y - cy) / norm;
      const r2 = dx * dx + dy * dy;
      const f = (1 + k * r2) / (1 + k * 0.62);
      const sx = cx + dx * norm * f, sy = cy + dy * norm * f;
      const o = (y * W + x) * 4;
      if (sx < 0 || sy < 0 || sx >= W - 1 || sy >= H - 1) { od[o] = od[o + 1] = od[o + 2] = 8; od[o + 3] = 255; continue; }
      const x0 = sx | 0, y0 = sy | 0, fx = sx - x0, fy = sy - y0;
      const i00 = (y0 * W + x0) * 4, i10 = i00 + 4, i01 = i00 + W * 4, i11 = i01 + 4;
      for (let c = 0; c < 3; c++) {
        const v = (sd[i00 + c] * (1 - fx) + sd[i10 + c] * fx) * (1 - fy) + (sd[i01 + c] * (1 - fx) + sd[i11 + c] * fx) * fy;
        od[o + c] = v;
      }
      // Grade: mostly desaturated, dimmed, lifted blacks, a cool cast.
      const l = 0.3 * od[o] + 0.59 * od[o + 1] + 0.11 * od[o + 2];
      const sat = 0.6;
      const vig = 1 - 0.55 * r2;
      od[o] = (14 + (l + (od[o] - l) * sat) * 0.64) * vig;
      od[o + 1] = (16 + (l + (od[o + 1] - l) * sat) * 0.65) * vig;
      od[o + 2] = (19 + (l + (od[o + 2] - l) * sat) * 0.68) * vig;
      od[o + 3] = 255;
    }
  }
  // Scanlines.
  for (let y = 0; y < H; y += 3) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4;
    od[o] *= 0.9; od[o + 1] *= 0.9; od[o + 2] *= 0.9;
  }
}

function build() {
  st = buildStudio({ strays: true });
  st.cam.fov = 60;
  st.cam.updateProjectionMatrix();
  feed = document.createElement('canvas'); feed.width = W; feed.height = H;
  feedG = feed.getContext('2d', { willReadFrequently: true });
  out = feedG.createImageData(W, H);
}

function overlay(ctx, t) {
  const pad = 46;
  ctx.save();
  ctx.fillStyle = 'rgba(243,239,231,0.9)';
  ctx.font = font(F.mono, 26, { weight: 700 });
  ctx.textBaseline = 'top';
  ctx.fillText('CAM 03', pad, pad);
  // Blinking REC dot, one second cycle.
  if ((t % 1) < 0.6) { ctx.beginPath(); ctx.arc(W - pad - 96, pad + 13, 8, 0, 7); ctx.fillStyle = C.orange; ctx.fill(); }
  ctx.fillStyle = 'rgba(243,239,231,0.9)';
  ctx.textAlign = 'right';
  ctx.fillText('REC', W - pad, pad);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = font(F.mono, 22);
  const s = Math.floor(t), fr = Math.floor((t % 1) * 30);
  ctx.fillText('09.10.2026', pad, H - pad - 34);
  ctx.fillText(`00:00:${String(s).padStart(2, '0')}:${String(fr).padStart(2, '0')}`, pad, H - pad);
  // Corner brackets.
  ctx.strokeStyle = 'rgba(243,239,231,0.55)';
  ctx.lineWidth = 3;
  const b = 34, m = 24;
  for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(x, y + sy * b); ctx.lineTo(x, y); ctx.lineTo(x + sx * b, y); ctx.stroke();
  }
  ctx.restore();
}

export default {
  start: 34,
  end: 37,
  draw(ctx, t, frame) {
    if (!st) build();
    const { cam, sun } = st;
    const lt = t - T0;
    // High corner, looking down across the studio. Barely moves: a slow pan.
    const pan = lt * 0.6;
    cam.position.set(-300, 340, 380);
    cam.lookAt(20 + pan * 6, 0, -20);
    cam.updateMatrixWorld();
    aimShadowAt(sun, new THREE.Vector3(0, PLINTH.h, 0));
    feedG.drawImage(renderShot(st, { focus: 600, aperture: 0 }), 0, 0, W, H);
    cctv(feedG.getImageData(0, 0, W, H));
    ctx.putImageData(out, 0, 0);
    // Breathing grain: plate drifts slowly and its strength swells.
    const breathe = 0.13 + 0.05 * Math.sin(lt * 2.1);
    ctx.save();
    ctx.translate(Math.sin(lt * 0.7) * 14, Math.cos(lt * 0.5) * 10);
    grain(ctx, Math.floor(lt * 6), breathe, 'overlay');
    ctx.restore();

    // The line, soft off-white serif italic.
    const runs = [ital('It just had supervision.', 'rgba(243,239,231,0.96)')];
    const size = 104;
    const m = measureRuns(runs, size, -0.01);
    const e = ease.outExpo(prog(lt, 0.25, 0.9));
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, H * 0.74 - m.asc - 10, W, m.asc + m.desc + 30);
    ctx.clip();
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 24;
    drawRuns(ctx, runs, size, (W - m.width) / 2 - m.left, H * 0.74 + (1 - e) * (m.asc + m.desc + 20), -0.01);
    ctx.restore();

    overlay(ctx, t);
    // Payoff: the same stamp, small, bottom-right corner.
    drawStamp(ctx, t, STAMP2_AT, { x: W - 250, y: H - 190, width: 360, rot: -0.2, mode: 'source-over', alpha: 0.92 });
  },
};
