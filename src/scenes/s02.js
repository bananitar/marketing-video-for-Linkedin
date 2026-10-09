// 2 — "Everyone's saying it. And they're right."
// Hard cut to CAM01, high corner, locked off: the room in full colour, the
// machine dropping grey spheres onto the glossy floor.
import { rng, shotAt, W, H, C, sans, ital, fitRuns, measureRuns, drawRuns, ease, prog } from '../lib.js';
import * as THREE from 'three';
import { buildRoom, sphereMat, paintScreens, A, P, ROOM, MACHINE } from '../room/room.js';
import { BallSim, applyToInstances } from '../physics.js';
import { meltedGeometry } from '../sets/kit.js';
import { cctvShot } from '../room/cctv.js';

const T0 = 3;
let set, balls, track;

function build() {
  const room = buildRoom();
  const cam = new THREE.PerspectiveCamera(74, W / H, 5, 5000);
  cam.position.set(360, 315, 322);
  cam.lookAt(-30, 118, -40);
  set = { scene: room.scene, cam, room };
  // The machine at work, simulated: a sphere drops out of the mouth every half
  // second, rolls down the chute into the overflowing tray, and spills onto the floor.
  const sim = new BallSim({ R: 10, restitution: 0.38, friction: 0.02, rolling: 0.5, hz: 240 });
  const ca = Math.atan2(70 - 34, 92), cn = [0, Math.cos(ca), Math.sin(ca)];
  const inChute = (p) => Math.abs(p.x) < 23 && p.z > -16 && p.z < 86;
  sim.plane(cn, cn[1] * 53.25 + cn[2] * 36, (p) => inChute(p) && p.y > 25);
  sim.plane([-1, 0, 0], -11.5, (p) => inChute(p) && p.y > 25); sim.plane([1, 0, 0], -11.5, (p) => inChute(p) && p.y > 25);
  sim.plane([0, 1, 0], 0);
  sim.plane([-1, 0, 0], -ROOM.x1); sim.plane([1, 0, 0], ROOM.x0); sim.plane([0, 0, 1], ROOM.z0); sim.plane([0, 0, -1], -ROOM.z1);
  sim.box([-75, 14, MACHINE.z - 60], [75, 190, MACHINE.z + 60]);
  const tz = A.tray.z;
  sim.plane([0, 1, 0], 3, (p) => Math.abs(p.x) < 36.5 && Math.abs(p.z - tz) < 27.5);
  sim.box([-38, 0, tz - 29], [-35, 12, tz + 29]); sim.box([35, 0, tz - 29], [38, 12, tz + 29]);
  sim.box([-38, 0, tz - 29], [38, 12, tz - 26]); sim.box([-38, 0, tz + 26], [38, 12, tz + 29]);
  const r = rng(17);
  // Old output already lying around the room.
  for (let i = 0; i < 18; i++) {
    const x = -230 + r() * 470, z = 150 + r() * 150;
    if (Math.abs(x) < 70 && z < 200) continue;
    sim.add(x, 10, z);
  }
  for (let k = 0; k < 26; k++) sim.add((r() - 0.5) * 6, 84, -4, (r() - 0.5) * 10, -30, 70, -7 + k * 0.5);
  track = sim.record(-7, 6.05);
  const total = track.total();
  balls = new THREE.InstancedMesh(new THREE.SphereGeometry(10, 40, 28), sphereMat(), total);
  balls.castShadow = balls.receiveShadow = true;
  balls.frustumCulled = false;
  room.scene.add(balls);
  // A few melted ones off to the sides (they don't move).
  [[-250, 120], [210, 300], [-120, 300]].forEach(([x, z], i) => {
    const m = new THREE.Mesh(meltedGeometry(10, 40 + i, 0.6), sphereMat());
    m.position.set(x, 10, z); m.castShadow = m.receiveShadow = true;
    room.scene.add(m);
  });
}

export default {
  start: 3,
  end: 6,
  draw(ctx, t, frame) {
    if (!set) build();
    const lt = t - T0;
    applyToInstances(balls, track.at(t));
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
