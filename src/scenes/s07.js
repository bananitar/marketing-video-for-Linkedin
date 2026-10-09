// 7 — The studio. "The machine has no taste. It was hoping you'd bring some."
// The flood has drained. The cube rests on the plinth beside the inflated pink
// "taste." Black type hangs in the air as two layers, one behind the plinth
// (shadow on the cyc), one in front of it.
// Camera: slow product-shot orbit.
import { W, H, C, sans, ital, fitRuns, measureRuns, ease, prog, grain, vignette } from '../lib.js';
import { renderShot } from '../gl.js';
import { THREE, aimShadowAt, pinToScreen } from '../sets/kit.js';
import { buildStudio, PLINTH } from '../sets/studio.js';
import { runsPlane } from '../type3d.js';

const T0 = 24;
const MARGIN = 44, TR = -0.04;
export const PUFF_AT = 25.0;
const SECOND_AT = 26.55;

let st, type;

function build() {
  st = buildStudio();
  st.stand.visible = false; // out of the product shot
  const fit = (runs, w = W - MARGIN * 2) => {
    const size = fitRuns(runs, w, TR);
    return { runs, size, m: measureRuns(runs, size, TR) };
  };
  const a = fit([sans('The machine', C.black)]);
  const b = fit([sans('has no', C.black)]);
  const c = fit([sans('It was hoping', C.black)], W * 0.74);
  const d = fit([sans('you’d bring ', C.black), ital('some.', C.black, { scale: 1.3, tracking: -0.01 })], W * 0.74);
  a.top = 64; b.top = a.top + a.m.asc + a.m.desc + 14;
  d.top = H - 72 - d.m.desc - d.m.asc; c.top = d.top - 18 - c.m.desc - c.m.asc;
  a.dist = b.dist = 800;  // behind the plinth: shadows land on the cyc
  c.dist = d.dist = 520;  // in front of the plinth
  type = [a, b, c, d];
  for (const r of type) { r.mesh = runsPlane(r.runs, r.size, TR); st.scene.add(r.mesh); }
}

export default {
  start: 24,
  end: 29,
  draw(ctx, t, frame) {
    if (!st) build();
    const { cam, sun, scene, letters } = st;
    const lt = t - T0, p = lt / 5;

    // Slow orbit around the plinth, eye just above its top.
    const yaw = THREE.MathUtils.degToRad(24 - 12 * ease.inOutCubic(p));
    const dist = 720 - 30 * p;
    const target = new THREE.Vector3(0, PLINTH.h + 10, 0);
    cam.position.set(Math.sin(yaw) * dist, PLINTH.h + 190, Math.cos(yaw) * dist);
    cam.lookAt(target.x, target.y - 30, target.z);
    cam.updateMatrixWorld();
    aimShadowAt(sun, target);

    // Letters inflate one by one, then wobble like jelly as they land.
    for (const pv of letters) {
      const { i, rz, ry } = pv.userData;
      const k = t - (PUFF_AT + i * 0.07);
      if (k <= 0) { pv.visible = false; continue; }
      pv.visible = true;
      const grow = ease.outBack(prog(k, 0, 0.28), 2.2);
      const jelly = Math.exp(-k * 5.5) * Math.sin(k * 26);
      pv.scale.set(Math.max(1e-4, grow * (1 - 0.1 * jelly)), Math.max(1e-4, grow * (1 + 0.16 * jelly)), Math.max(1e-4, grow * (1 - 0.08 * jelly)));
      pv.rotation.set(0, ry, rz);
    }

    // Type layers, pinned to the frame; each line masks up into place.
    type.forEach((r, i) => {
      const t0 = i < 2 ? i * 0.12 : SECOND_AT - T0 + (i - 2) * 0.14;
      const e = ease.outExpo(prog(lt, t0, t0 + 0.5));
      r.mesh.visible = e > 0;
      pinToScreen(r.mesh, cam, MARGIN - 24 - r.m.left * 0, r.top - 24 + (1 - e) * 60, r.dist);
    });

    const focus = cam.position.distanceTo(target);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(renderShot(st, { focus, aperture: 0.000012, maxblur: 0.008 }), 0, 0, W, H);
    vignette(ctx, 0.14);
    grain(ctx, frame, 0.06, 'soft-light');
  },
};
