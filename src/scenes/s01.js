// 1 — "Your AI ads suck."
// Black and silence, then a cut to a wall of bad AI ads drifting toward the lens.
// Three hits slam the type over them ("Your" / "AI ads" / "suck."), each landing
// oversized and snapping to size in 2–3 frames with a shake and a one-frame
// flash; the posters drop into deep blur and shadow behind. The red-orange full
// stop lands as its own small hit. Then the whole frame holds dead still.
import { W, H, C, sans, fitRuns, measureRuns, grain, vignette } from '../lib.js';
import { THREE, makeShot, renderShot, render } from '../gl.js';
import { runsPlane, placeInk } from '../type3d.js';
import { drawPoster, loadPosterFonts, PW, PH, POSTER_COUNT } from '../posters.js';

const MARGIN = 40, GAP = 26, TRACK = -0.035;
export const DOT_POS = { x: 900, y: 900 }; // frame px of the full stop (for the transition)
export const CUT = 0.4, HITS = [0.9, 1.25, 1.95], DOT = 2.15;
const FR = 1 / 30;

// Poster slots: frame-px centre, depth (negative = further), tilt, scale.
const SLOTS = [
  [600, 660, -2200, 0.0, 1.05], [160, 260, -1500, -0.10, 0.85], [560, 160, -1800, 0.06, 0.85],
  [960, 300, -900, 0.12, 0.78], [880, 760, -1300, -0.08, 0.82], [120, 820, -1000, 0.09, 0.80],
  [380, 1180, -1600, -0.05, 0.85], [920, 1220, -700, -0.12, 0.72], [300, 560, -500, 0.05, 0.68],
  [700, 1050, -350, 0.07, 0.62], [60, 1260, -600, -0.06, 0.7], [1060, 40, -1100, 0.1, 0.8],
];

let shot, posters, rows, dot;

function build() {
  shot = makeShot({ bg: '#000', shadow: 0, fov: 30 });
  shot.back.visible = false; shot.catcher.visible = false; // posters live behind z=0
  // Posters.
  posters = SLOTS.map(([x, y, z, rot, s], i) => {
    const tex = new THREE.CanvasTexture(drawPoster(i % POSTER_COUNT));
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    const k = (shot.homeZ - z) / shot.homeZ; // keep the slot's frame position at any depth
    m.position.set((x - W / 2) * k, (H / 2 - y) * k, z);
    m.rotation.set(0, rot * 2, rot);
    m.scale.setScalar(s * k);
    m.userData.z0 = z;
    shot.scene.add(m);
    return m;
  });
  // Type: three word groups, the full stop separate.
  const lines = [[sans('Your', C.white)], [sans('AI ads', C.white)], [sans('suck', C.white), sans('.', C.orange)]];
  const sized = lines.map((runs) => { const size = fitRuns(runs, W - MARGIN * 2, TRACK); const m = measureRuns(runs, size, TRACK); return { runs, size, m, h: m.asc + m.desc }; });
  const total = sized.reduce((a, r) => a + r.h, 0) + GAP * 2;
  let y = (H - total) / 2;
  rows = sized.map((r, i) => {
    // Line 3 is drawn without its full stop; the dot gets its own plane.
    const runs = i === 2 ? [r.runs[0]] : r.runs;
    const mesh = runsPlane(runs, r.size, TRACK, { shadow: false });
    placeInk(mesh, MARGIN, y, 200);
    const k = (shot.homeZ - 200) / shot.homeZ;
    mesh.position.x *= k; mesh.position.y *= k;
    mesh.userData.k = k;
    if (i === 2) {
      const dm = measureRuns([r.runs[0]], r.size, TRACK), pm = measureRuns([r.runs[1]], r.size, TRACK);
      dot = runsPlane([r.runs[1]], r.size, TRACK, { shadow: false });
      const penX = MARGIN - dm.left + dm.advance, base = y + dm.asc;
      placeInk(dot, penX + pm.left, base - pm.asc, 210);
      DOT_POS.x = penX + pm.left + pm.width / 2; DOT_POS.y = base - pm.asc / 2;
      const kd = (shot.homeZ - 210) / shot.homeZ;
      dot.position.x *= kd; dot.position.y *= kd; dot.userData.k = kd;
      shot.scene.add(dot);
    }
    y += r.h + GAP;
    shot.scene.add(mesh);
    return mesh;
  });
}

// Scale for a word group that lands at `at`: oversized, snaps home in 3 frames
// (linear, no ease-in). `over` adds an overshoot below 1 and a settle.
function slam(t, at, from = 1.7, over = 0) {
  const k = t - at;
  if (k < 0) return 0;
  if (k < 3 * FR) return from + (1 - from) * (k / (3 * FR));
  if (!over) return 1;
  const s = k - 3 * FR;
  return 1 - over * Math.exp(-s * 14) * Math.cos(s * 32);
}

export default {
  start: 0,
  end: 3,
  async prepare() { await loadPosterFonts(); },
  draw(ctx, t, frame) {
    if (!shot) build();
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    if (t < CUT) return;

    const hit = t >= HITS[0];
    const settled = Math.min(t, DOT + 0.25); // everything freezes for the hold
    // Posters drift toward the lens until the first hit, then freeze in place.
    const drift = Math.min(t, HITS[0]) - CUT;
    posters.forEach((m, i) => {
      m.position.z = m.userData.z0 + drift * (120 + i * 12);
    });
    // Each hit shoves the wall back a little further into the dark.
    const shove = HITS.reduce((a, h) => a + (settled >= h ? 1 - Math.exp(-(settled - h) * 30) : 0), 0);
    posters.forEach((m) => { m.position.z -= shove * 60; });

    // Word groups.
    const sc = [slam(t, HITS[0]), slam(t, HITS[1]), slam(t, HITS[2], 2.0, 0.035)];
    rows.forEach((m, i) => { m.visible = sc[i] > 0; m.scale.setScalar(m.userData.k * Math.max(sc[i], 1e-4)); });
    const ds = slam(t, DOT, 2.4);
    dot.visible = ds > 0 && t < 2.75; // after 2.75 the full stop falls out (see transitions) dot.scale.setScalar(dot.userData.k * Math.max(ds, 1e-4));

    // Shake: small on hits 1–2, stronger on 3, a tick on the dot. Dead still after.
    const shakeAmt = [[HITS[0], 9], [HITS[1], 11], [HITS[2], 22], [DOT, 5]]
      .reduce((a, [h, amp]) => a + (t >= h ? amp * Math.exp(-(t - h) * 28) : 0), 0);
    const sx = Math.sin(t * 173) * shakeAmt, sy = Math.cos(t * 131) * shakeAmt;

    // Pass 1: the poster wall. After the first hit it drops far out of focus
    // and into shadow, as one layer.
    const typeOn = [...rows, dot].map((m) => m.visible);
    [...rows, dot].forEach((m) => { m.visible = false; });
    posters.forEach((m) => { m.visible = true; m.material.color.setScalar(1); });
    shot.scene.background = new THREE.Color('#000');
    const wall = renderShot(shot, { aperture: 0 });
    ctx.save();
    ctx.translate(sx * 0.5, sy * 0.5);
    ctx.imageSmoothingQuality = 'high';
    if (hit) ctx.filter = `blur(${6 + shove * 2.5}px) brightness(0.42) saturate(0.9)`;
    ctx.drawImage(wall, -30, -38, W + 60, H + 76);
    ctx.restore();
    // Pass 2: the type, sharp, over everything.
    if (hit) {
      posters.forEach((m) => { m.visible = false; });
      [...rows, dot].forEach((m, i) => { m.visible = typeOn[i]; });
      shot.scene.background = null;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 12;
      ctx.drawImage(render(shot.scene, shot.cam), 0, 0, W, H);
      ctx.restore();
      posters.forEach((m) => { m.visible = true; });
    }
    vignette(ctx, hit ? 0.55 : 0.3);
    grain(ctx, frame, 0.09);

    // One-frame white flash on each word hit.
    if (HITS.some((h) => t >= h && t < h + FR)) { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(0, 0, W, H); }
  },
};
