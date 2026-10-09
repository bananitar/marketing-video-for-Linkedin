// Security-camera look: wide-angle barrel distortion, light grain, overlays
// (CAMxx label, timestamp, small REC dot). Also renders small feeds for the
// monitor wall.
import { W, H, C, F, font, grain } from '../lib.js';
import { renderer, glCanvas, SS, renderShot } from '../gl.js';

// Barrel distortion of a canvas region into `dst` (same size), bilinear.
export function barrel(srcCanvas, dst, k = 0.14) {
  const w = dst.width, h = dst.height;
  const sg = srcCanvas.getContext('2d', { willReadFrequently: true });
  const src = sg.getImageData(0, 0, w, h).data;
  const dg = dst.getContext('2d');
  const out = dg.createImageData(w, h);
  const od = out.data;
  const cx = w / 2, cy = h / 2, norm = Math.hypot(cx, cy);
  const fit = 1 + k * 1.02; // zoom so the corners stay filled
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (x - cx) / norm, dy = (y - cy) / norm;
      const f = (1 + k * (dx * dx + dy * dy)) / fit;
      const sx = cx + dx * norm * f, sy = cy + dy * norm * f;
      const o = (y * w + x) * 4;
      const x0 = Math.min(w - 2, Math.max(0, sx | 0)), y0 = Math.min(h - 2, Math.max(0, sy | 0));
      const fx = sx - x0, fy = sy - y0;
      const i00 = (y0 * w + x0) * 4, i10 = i00 + 4, i01 = i00 + w * 4, i11 = i01 + 4;
      for (let c = 0; c < 3; c++) {
        od[o + c] = (src[i00 + c] * (1 - fx) + src[i10 + c] * fx) * (1 - fy) + (src[i01 + c] * (1 - fx) + src[i11 + c] * fx) * fy;
      }
      od[o + 3] = 255;
    }
  }
  dg.putImageData(out, 0, 0);
}

// Overlay drawn at any size: s = scale relative to the full 1080-wide frame.
export function overlay(ctx, { label, t, w = W, h = H, s = 1, date = '09.10.2026' }) {
  const pad = 40 * s;
  ctx.save();
  ctx.fillStyle = 'rgba(243,239,231,0.94)';
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 6 * s;
  ctx.textBaseline = 'top';
  ctx.font = font(F.mono, 30 * s, { weight: 700 });
  ctx.fillText(label, pad, pad);
  ctx.textAlign = 'right';
  ctx.fillText('REC', w - pad, pad);
  if (t % 1 < 0.62) {
    ctx.beginPath();
    ctx.arc(w - pad - 86 * s, pad + 15 * s, 9 * s, 0, 7);
    ctx.fillStyle = C.orange;
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(243,239,231,0.94)';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.font = font(F.mono, 24 * s);
  const sec = Math.floor(t), fr = Math.floor((t % 1) * 30);
  ctx.fillText(`${date}  00:00:${String(sec).padStart(2, '0')}:${String(fr).padStart(2, '0')}`, w - pad, h - pad);
  ctx.restore();
}

// A full-frame security-camera shot.
let work, workG, lens;
export function cctvShot(ctx, set, { label, t, frame, k = 0.14, grainAmt = 0.06 }) {
  if (!work) {
    work = document.createElement('canvas'); work.width = W; work.height = H;
    workG = work.getContext('2d', { willReadFrequently: true });
    lens = document.createElement('canvas'); lens.width = W; lens.height = H;
  }
  workG.imageSmoothingQuality = 'high';
  workG.drawImage(renderShot(set, { aperture: 0 }), 0, 0, W, H);
  barrel(work, lens, k);
  ctx.drawImage(lens, 0, 0);
  // Slight lens vignette.
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.78);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(20,4,10,0.32)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  grain(ctx, frame, grainAmt);
  overlay(ctx, { label, t });
}

// Render a small feed (scene + camera) into a 2D canvas of size fw x fh.
export function renderFeed(scene, cam, fw, fh, target) {
  const vw = fw * SS, vh = fh * SS;
  cam.aspect = fw / fh;
  cam.updateProjectionMatrix();
  renderer.setScissorTest(true);
  renderer.setViewport(0, 0, vw, vh);
  renderer.setScissor(0, 0, vw, vh);
  renderer.render(scene, cam);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, W * SS, H * SS);
  const g = target.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(glCanvas, 0, glCanvas.height - vh, vw, vh, 0, 0, fw, fh);
  cam.aspect = W / H;
  cam.updateProjectionMatrix();
}
