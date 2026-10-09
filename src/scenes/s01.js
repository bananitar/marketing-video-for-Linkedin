// 1 — "Your AI ads suck."  Black and silence, then a hard cut to full-bleed type.
// Shot: straight-on, slow push-in. Lines sit on slightly different depths so the
// push-in separates them.
import { W, H, C, sans, fitRuns, measureRuns, grain, vignette, ease } from '../lib.js';
import { THREE, makeShot, renderShot } from '../gl.js';
import { runsPlane, placeInk } from '../type3d.js';

const MARGIN = 40, GAP = 26, TRACK = -0.035;
const CUT = 0.5;

const lines = [
  [sans('Your', C.white)],
  [sans('AI ads', C.white)],
  [sans('suck', C.white), sans('.', C.orange)],
];

let shot, group, planes;
function build() {
  shot = makeShot({ bg: C.black, shadow: 0 });
  group = new THREE.Group();
  shot.scene.add(group);
  const rows = lines.map((runs) => {
    const size = fitRuns(runs, W - MARGIN * 2, TRACK);
    const m = measureRuns(runs, size, TRACK);
    return { runs, size, m, h: m.asc + m.desc };
  });
  const total = rows.reduce((s, r) => s + r.h, 0) + GAP * (rows.length - 1);
  let y = (H - total) / 2;
  planes = rows.map((r, i) => {
    const mesh = runsPlane(r.runs, r.size, TRACK, { shadow: false });
    const z = 40 + i * 30; // depth layering, clear of the backdrop
    placeInk(mesh, MARGIN, y, z);
    // Compensate perspective so the static layout still fills the frame.
    const k = (shot.homeZ - z) / shot.homeZ;
    mesh.scale.setScalar(k);
    mesh.position.x *= k; mesh.position.y *= k;
    y += r.h + GAP;
    group.add(mesh);
    return mesh;
  });
}

export default {
  start: 0,
  end: 3,
  draw(ctx, t, frame) {
    if (!shot) build();
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    if (t < CUT) return;
    const k = t - CUT;
    // The hit lands a touch oversized and snaps home in a few frames.
    group.scale.setScalar(1 + 0.07 * Math.exp(-k * 22));
    // Camera: straight-on, slow push-in with a hair of drift.
    const p = k / (3 - CUT);
    shot.aim([0, 0, 0], { dist: shot.homeZ * (1.0 - 0.045 * ease.outCubic(p)), yaw: -0.6 + 1.2 * p, pitch: 0.3 - 0.6 * p });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(renderShot(shot, { focus: shot.homeZ, aperture: 0.000012, maxblur: 0.012 }), 0, 0, W, H);
    vignette(ctx, 0.4);
    grain(ctx, frame, 0.09);
  },
};
