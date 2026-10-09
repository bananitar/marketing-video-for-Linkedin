// Style specimens: one card per proposed style, same storyline, own font pairing.
// renderAt(1) riso print · renderAt(2) swiss poster · renderAt(3) bad-AI smear
import { W, H, rng, makeNoise, measureRuns, drawRuns, fitRuns, initGrain, grain } from './lib.js';

const fam = {
  brico: 'Bricolage Grotesque', fraunces: 'Fraunces', inter: 'Inter Tight', news: 'Newsreader',
  anton: 'Anton', dmserif: 'DM Serif Display', plex: 'IBM Plex Mono',
};
async function fonts() {
  const list = [
    [fam.brico, 'bricolage-grotesque-latin-800-normal', { weight: '800' }],
    [fam.fraunces, 'fraunces-latin-400-italic', { style: 'italic' }],
    [fam.inter, 'inter-tight-latin-900-normal', { weight: '900' }],
    [fam.news, 'newsreader-latin-400-italic', { style: 'italic' }],
    [fam.anton, 'anton-latin-400-normal', {}],
    [fam.dmserif, 'dm-serif-display-latin-400-italic', { style: 'italic' }],
    [fam.plex, 'ibm-plex-mono-latin-500-normal', { weight: '500' }],
  ];
  for (const [f, file, d] of list) document.fonts.add(await new FontFace(f, `url(/assets/fonts/${file}.woff2)`, d).load());
}
const R = (text, color, family, o = {}) => ({ text, color, family, ...o });
const stage = document.getElementById('stage');
const ctx = stage.getContext('2d');
const PAL = { pink: '#CFA2A0', burg: '#5B1526', orange: '#E4472A', ice: '#CFE2E9', cream: '#F1E8DA', grey: '#D8D4CD' };

function layer() { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; }

// ---------- 1. Risograph print ----------
// Two spot inks (burgundy + red-orange) on cream stock, slightly misregistered,
// halftone dots for tone, grainy uneven ink coverage.
function riso() {
  ctx.fillStyle = PAL.cream; ctx.fillRect(0, 0, W, H);
  const n = makeNoise(4);
  const ink = (color, draw, dx, dy) => {
    const [c, g] = layer();
    g.fillStyle = '#000'; g.strokeStyle = '#000';
    draw(g);
    // Uneven ink: knock out speckle where noise is low.
    const id = g.getImageData(0, 0, W, H), d = id.data, r = rng(color.length * 7);
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const x = (i / 4) % W, y = (i / 4 / W) | 0;
      const cov = 0.78 + 0.22 * n(x / 90, y / 90, 2);
      d[i + 3] *= r() < 0.06 ? 0.45 : cov;
    }
    g.putImageData(id, 0, 0);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(c, dx, dy); ctx.restore();
  };
  const halftoneCircle = (g, cx, cy, rad, step = 16) => {
    for (let y = cy - rad; y < cy + rad; y += step) for (let x = cx - rad; x < cx + rad; x += step) {
      const dd = Math.hypot(x - cx, y - cy) / rad;
      if (dd > 1) continue;
      const lx = (x - cx + rad * 0.45) / rad, ly = (y - cy + rad * 0.45) / rad;
      const tone = Math.min(1, 0.25 + Math.hypot(lx, ly) * 0.75); // lit from top-left
      g.beginPath(); g.arc(x, y, step * 0.55 * tone, 0, 7); g.fill();
    }
  };
  const TR = -0.03, M = 60;
  const l1 = [R('And somehow,', '#000', fam.brico, { weight: 800 })];
  const l2 = [R('someone', '#000', fam.brico, { weight: 800 })];
  const l3 = [R('it.', '#000', fam.brico, { weight: 800 })];
  const s = fitRuns(l1, W - M * 2, TR);
  const lApp = [R('approved', '#000', fam.fraunces, { italic: true })];
  const sA = fitRuns(lApp, W * 0.66, -0.01);
  // Burgundy plate: the grotesque, the halftone spheres, the receipt.
  ink(PAL.burg, (g) => {
    drawRuns(g, l1, s, M, 210, TR);
    drawRuns(g, l2, s, M, 210 + s * 0.98, TR);
    halftoneCircle(g, 820, 1010, 170);
    halftoneCircle(g, 560, 1180, 95, 13);
    // Receipt strip, cut-paper: torn edge, mono lines.
    g.save(); g.translate(150, 760); g.rotate(-0.06);
    g.lineWidth = 3; g.strokeRect(0, 0, 300, 470);
    g.font = `500 22px "${fam.plex}"`;
    ['No. 000411', '09.10.2026', '------------------', '01   ████████', '02   ██████', '03   █████████', '04   ███████'].forEach((t, i) => g.fillText(t, 22, 50 + i * 36));
    g.restore();
  }, 0, 0);
  // Red-orange plate: the italic, "it.", the stamp — misregistered by a few px.
  ink(PAL.orange, (g) => {
    const mA = drawRuns(g, lApp, sA, M - 6, 210 + s * 2.05, -0.01);
    drawRuns(g, l3, s, M - 6 + mA.right + s * 0.18, 210 + s * 2.05, TR);
    halftoneCircle(g, 820, 1010, 170, 22);
    g.save(); g.translate(330, 1090); g.rotate(-0.2);
    g.lineWidth = 9; g.beginPath(); g.roundRect(-190, -62, 380, 124, 16); g.stroke();
    g.font = `800 74px "${fam.brico}"`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('APPROVED', 0, 4);
    g.restore();
  }, 5, -3);
  grain(ctx, 3, 0.16, 'multiply');
}

// ---------- 2. Swiss grid poster ----------
// Strict grid, hairline rules, huge flush-left grotesque, the machine as an
// ice-blue line drawing. Red-orange on warm grey; burgundy italic.
function swiss() {
  ctx.fillStyle = PAL.grey; ctx.fillRect(0, 0, W, H);
  const M = 54, cols = 6, gw = (W - M * 2) / cols;
  ctx.strokeStyle = 'rgba(91,21,38,0.28)'; ctx.lineWidth = 1.5;
  for (let i = 0; i <= cols; i++) { ctx.beginPath(); ctx.moveTo(M + i * gw, 0); ctx.lineTo(M + i * gw, H); ctx.stroke(); }
  for (const y of [470, 900]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  // Machine, as a drawing.
  ctx.save(); ctx.strokeStyle = '#8FB5C2'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  const bx = M + gw * 3, by = 520, bw = gw * 2.6, bh = 330;
  ctx.beginPath(); ctx.roundRect(bx, by + 120, bw, bh, 26); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bx + bw * 0.12, by); ctx.lineTo(bx + bw * 0.88, by); ctx.lineTo(bx + bw * 0.64, by + 120); ctx.lineTo(bx + bw * 0.36, by + 120); ctx.closePath(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bx, by + 330); ctx.lineTo(bx - 90, by + 380); ctx.lineTo(bx - 90, by + 392); ctx.stroke();
  ctx.fillStyle = PAL.orange; ctx.beginPath(); ctx.arc(bx + bw - 40, by + 160, 16, 0, 7); ctx.fill();
  ctx.restore();
  const TR = -0.045;
  const a = [R('That’s not', PAL.orange, fam.inter, { weight: 900 })];
  const b = [R('artificial', PAL.orange, fam.inter, { weight: 900 })];
  const c = [R('intelligence.', PAL.orange, fam.inter, { weight: 900 })];
  const s = fitRuns(c, W - M * 2, TR);
  drawRuns(ctx, a, s, M - 4, 150, TR);
  drawRuns(ctx, b, s, M - 4, 150 + s * 0.9, TR);
  drawRuns(ctx, c, s, M - 4, 150 + s * 1.8, TR);
  const d = [R('That’s a shortage', PAL.orange, fam.inter, { weight: 900 })];
  const d2 = [R('of the', PAL.orange, fam.inter, { weight: 900 })];
  const e = [R('regular', PAL.burg, fam.news, { italic: true, scale: 1.25 }), R(' kind.', PAL.orange, fam.inter, { weight: 900 })];
  const s2 = fitRuns(d, gw * 4 - 10, TR);
  drawRuns(ctx, d, s2, M, 1000, TR);
  drawRuns(ctx, d2, s2, M, 1000 + s2 * 0.95, TR);
  const s3 = fitRuns(e, W - M * 2, TR);
  drawRuns(ctx, e, s3, M - 4, 1270, TR);
  grain(ctx, 2, 0.06);
}

// ---------- 3. Bad-AI smear ----------
// Ice blue field, burgundy condensed type smeared into ghosts, out of focus,
// dithered; the serif italic half-melted.
function badai() {
  ctx.fillStyle = PAL.ice; ctx.fillRect(0, 0, W, H);
  const TR = 0;
  const a = [R('Six', PAL.burg, fam.anton)];
  const b = [R('fingers.', PAL.burg, fam.anton)];
  const s = fitRuns(b, W - 80, TR);
  const [c, g] = layer();
  drawRuns(g, a, s * 1.25, 40, 120 + s * 1.05, TR);
  drawRuns(g, b, s, 40, 120 + s * 2.05, TR);
  const it = [R('Dead eyes.', PAL.burg, fam.dmserif, { italic: true })];
  const si = fitRuns(it, W * 0.82, -0.01);
  drawRuns(g, it, si, 70, 1180, -0.01);
  // Smear: stacked horizontal ghosts with blur, like a bad diffusion pass.
  for (let i = 8; i >= 1; i--) {
    ctx.save(); ctx.globalAlpha = 0.08 + 0.02 * (8 - i); ctx.filter = `blur(${6 + i * 3}px)`;
    ctx.drawImage(c, i * 26, -i * 3); ctx.restore();
  }
  ctx.save(); ctx.filter = 'blur(3.5px)'; ctx.drawImage(c, 0, 0); ctx.restore();
  // Dither: ordered noise in the type edges.
  const id = ctx.getImageData(0, 0, W, H), d = id.data, r = rng(9);
  for (let i = 0; i < d.length; i += 4) { const k = (r() - 0.5) * 34; d[i] += k; d[i + 1] += k; d[i + 2] += k; }
  ctx.putImageData(id, 0, 0);
  // A sagging grey sphere shape bleeding into the type.
}

window.renderAt = (t) => [riso, swiss, badai][Math.round(t) - 1]();
window.__ready = (async () => { await fonts(); initGrain(); return true; })();
