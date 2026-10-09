// 7 — "The machine has no taste. It was hoping you'd bring some."
// Shot: a side angle drifting past the set. Flat black type is lifted just off
// the off-white backdrop (soft shadows); the inflated pink "taste." sits on top
// and wobbles like jelly when each letter lands.
import { W, H, C, sans, ital, fitRuns, measureRuns, ease, prog, grain, vignette } from '../lib.js';
import { THREE, makeShot, renderShot, px, puffyGlyph, glossyPink } from '../gl.js';
import { runsPlane, placeInk } from '../type3d.js';

const T0 = 24;
const MARGIN = 40;
const TRACK = -0.04;
const PUFF_AT = 25.0;     // "taste." inflates
const SECOND_AT = 26.55;  // second sentence lands
const TYPE_Z = 22;        // type floats this far off the backdrop

let shot, L, rows, letters, word;

function layout() {
  const fit = (runs, w = W - MARGIN * 2, tr = TRACK) => {
    const size = fitRuns(runs, w, tr);
    return { runs, size, m: measureRuns(runs, size, tr), tr };
  };
  const a = fit([sans('The machine', C.black)]);
  const b = fit([sans('has no', C.black)]);
  const c = fit([sans('It was hoping', C.black)]);
  const d = fit([sans('you’d bring ', C.black), ital('some.', C.black, { scale: 1.3, tracking: -0.01 })]);
  a.top = 70;
  b.top = a.top + a.m.asc + a.m.desc + 16;
  d.top = H - 80 - d.m.desc - d.m.asc;
  c.top = d.top - 22 - c.m.desc - c.m.asc;
  L = { a, b, c, d };
}

function build() {
  shot = makeShot({ bg: C.white, shadow: 0.2, lightDir: [-0.6, 0.65, 1], soft: 12 });
  layout();
  rows = {};
  for (const [k, r] of Object.entries(L)) {
    const mesh = runsPlane(r.runs, r.size, r.tr);
    placeInk(mesh, MARGIN, r.top, TYPE_Z);
    mesh.userData.home = mesh.position.clone();
    shot.scene.add(mesh);
    rows[k] = mesh;
  }

  // Inflated "taste." — same build as the approved style frame.
  const size = 380;
  word = new THREE.Group();
  const mat = glossyPink();
  mat.shadowSide = THREE.DoubleSide;
  const jit = [
    { y: 26, rz: 0.12, ry: -0.18 },
    { y: -22, rz: -0.08, ry: 0.12 },
    { y: 14, rz: 0.10, ry: -0.08 },
    { y: -26, rz: -0.14, ry: 0.15 },
    { y: 6, rz: 0.06, ry: -0.12 },
    { y: -10, rz: 0, ry: 0 },
  ];
  let x = 0;
  letters = [];
  for (let i = 0; i < 6; i++) {
    const { geo, advance } = puffyGlyph('taste.'[i], size, { swell: 0.022, depth: 0.75, step: 1 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    const pivot = new THREE.Group();
    pivot.add(mesh);
    pivot.position.set(x, jit[i].y, i * 6);
    pivot.userData = { ...jit[i], i };
    word.add(pivot);
    letters.push(pivot);
    x += advance * 0.95;
  }
  const fitS = Math.min(1, (W - 110) / x);
  word.scale.setScalar(fitS);
  const b = L.b;
  const [cx, cy] = px(W / 2, b.top + b.m.asc + 330 - b.m.asc * 0 );
  word.position.set(cx - (x * fitS) / 2 + 6, cy - 0, 150);
  word.rotation.set(-0.12, 0.08, -0.05);
  shot.scene.add(word);
}

export default {
  start: 24,
  end: 29,
  draw(ctx, t, frame) {
    if (!shot) build();
    const lt = t - T0;
    const p = lt / 5;

    // First sentence: each line slides up into place, staggered.
    [['a', 0], ['b', 0.12]].forEach(([k, d]) => {
      const m = rows[k], e = ease.outExpo(prog(lt, d, d + 0.5));
      m.visible = e > 0;
      m.position.y = m.userData.home.y - (1 - e) * 220;
      m.material.opacity = 1;
      m.scale.y = 0.6 + 0.4 * e;
    });
    // Second sentence: slides in from the left, second line a beat later.
    [['c', SECOND_AT - T0], ['d', SECOND_AT - T0 + 0.14]].forEach(([k, d]) => {
      const m = rows[k], e = ease.outExpo(prog(lt, d, d + 0.45));
      m.visible = e > 0;
      m.position.x = m.userData.home.x - (1 - e) * 1300;
    });

    // Inflate, then jelly: damped squash-and-stretch as each letter lands.
    for (const pv of letters) {
      const { i, rz, ry } = pv.userData;
      const t0 = PUFF_AT + i * 0.07;
      const k = t - t0;
      if (k <= 0) { pv.visible = false; continue; }
      pv.visible = true;
      const grow = ease.outBack(prog(k, 0, 0.28), 2.2);
      const jelly = Math.exp(-k * 5.5) * Math.sin(k * 26);
      const sy = grow * (1 + 0.16 * jelly);
      const sx = grow * (1 - 0.1 * jelly);
      pv.scale.set(Math.max(1e-4, sx), Math.max(1e-4, sy), Math.max(1e-4, grow * (1 - 0.08 * jelly)));
      const idle = Math.sin(k * 2.2 + i * 1.3) * 0.025;
      pv.rotation.set(0, ry + idle, rz + idle * 0.5);
    }

    // Camera: side angle, drifting past from right to left, slightly low.
    shot.aim([0, -40, 60], {
      dist: shot.homeZ * (1.14 - 0.05 * ease.inOutCubic(p)),
      yaw: 21 - 9 * ease.inOutCubic(p),
      pitch: -7 + 3 * p,
      roll: 1.5 - p,
    });
    const focus = shot.cam.position.distanceTo(word.getWorldPosition(new THREE.Vector3()).setX(0));
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(renderShot(shot, { focus, aperture: 0.000012, maxblur: 0.01 }), 0, 0, W, H);
    vignette(ctx, 0.16);
    grain(ctx, frame, 0.07, 'soft-light');
  },
};
