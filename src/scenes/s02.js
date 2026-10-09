// 2 — "Everyone's saying it. And they're right."
// Hard cut to CAM01, high corner, locked off: the room in full colour, the
// machine dropping grey spheres onto the glossy floor.
import { shotAt, W, H, C, sans, ital, fitRuns, measureRuns, drawRuns, ease, prog } from '../lib.js';
import * as THREE from 'three';
import { buildRoom, scatterSpheres, sphereMat, paintScreens, A, P } from '../room/room.js';
import { meltedGeometry } from '../sets/kit.js';
import { cctvShot } from '../room/cctv.js';

const T0 = 3;
let set, falling;

function build() {
  const room = buildRoom();
  const cam = new THREE.PerspectiveCamera(74, W / H, 5, 5000);
  cam.position.set(360, 315, 322);
  cam.lookAt(-30, 118, -40);
  set = { scene: room.scene, cam, room };
  scatterSpheres(room.scene, 16, 7, { area: [[-200, 220], [70, 290]], melted: 0.2, geoFor: (m, s) => meltedGeometry(10, s, m) });
  // One sphere leaving the chute lip, one bouncing on the floor.
  falling = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), sphereMat());
  falling.castShadow = true;
  room.scene.add(falling);
  const bounce = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), sphereMat());
  bounce.position.set(30, 34, 190);
  bounce.castShadow = true;
  room.scene.add(bounce);
}

export default {
  start: 3,
  end: 6,
  draw(ctx, t, frame) {
    if (!set) build();
    const lt = t - T0;
    // Sphere rolling off the chute and dropping (simple ballistic arc).
    const k = (lt % 1.1);
    falling.position.set(A.chuteLip.x - 6, Math.max(10, A.chuteLip.y + 4 - 0.5 * 980 * k * k * 0.25), A.chuteLip.z + 60 * k);
    paintScreens(set.room.shell, t);
    const sh = shotAt(t, [3, 4.4], 6);
    if (sh.i === 0) { set.cam.position.set(360, 315, 322); set.cam.lookAt(-30, 118, -40); }
    else { set.cam.position.set(-345, 70, 310); set.cam.lookAt(20, 120, -60); }
    set.cam.updateMatrixWorld();
    cctvShot(ctx, set, { label: sh.i === 0 ? 'CAM01' : 'CAM03', t, frame });

    // Type, floated in front of the feed.
    const TR = -0.035, M = 48;
    const l1 = [sans('Everyone’s', C.white)];
    const l2 = [sans('saying it.', C.white)];
    const l3 = [sans('And ', C.white), ital('they’re right.', C.white, { scale: 1.28, tracking: -0.01 })];
    const s1 = fitRuns(l1, W - M * 2, TR);
    const s3 = fitRuns(l3, W - M * 2, TR);
    const m1 = measureRuns(l1, s1, TR), m2 = measureRuns(l2, s1, TR), m3 = measureRuns(l3, s3, TR);
    const rows = [
      { runs: l1, s: s1, m: m1, y: 120, at: 0.05 },
      { runs: l2, s: s1, m: m2, y: 120 + m1.asc + m1.desc + 8, at: 0.18 },
      { runs: l3, s: s3, m: m3, y: H - 150 - m3.asc - m3.desc, at: 1.45 },
    ];
    for (const r of rows) {
      const e = ease.outExpo(prog(lt, r.at, r.at + 0.4));
      if (e <= 0) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, r.y - 10, W, r.m.asc + r.m.desc + 30);
      ctx.clip();
      ctx.shadowColor = 'rgba(40,6,16,0.45)';
      ctx.shadowBlur = 30;
      ctx.shadowOffsetY = 6;
      drawRuns(ctx, r.runs, r.s, M - r.m.left, r.y + r.m.asc + (1 - e) * (r.m.asc + r.m.desc + 20), TR);
      ctx.restore();
    }
  },
};
