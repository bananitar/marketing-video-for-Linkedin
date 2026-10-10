// 6 — "AI made it fast. Nobody made it good."
// The door swings open and grey spheres roll out across the glossy floor toward
// a camera sitting low on the floor. Light from the corridor beyond throws long
// shadows at the lens. Orange type: Inter Tight Black + Newsreader Italic.
import { shotAt, W, H, C, grot, news, fitRuns, measureRuns, drawRuns, ease, prog, rng, grain, vignette } from '../lib.js';
import * as THREE from 'three';
import { renderShot } from '../gl.js';
import { buildRoom, sphereMat, paintScreens, ROOM, DOOR, P, MACHINE, A } from '../room/room.js';
import { meltedGeometry } from '../sets/kit.js';
import { cctvShot } from '../room/cctv.js';
import s05 from './s05.js';
import { BallSim, applyToInstances } from '../physics.js';

const T0 = 20;
export const OPEN_AT = 20.35;
let set, balls, flood, poster;
// Screen rect of the poster on the door at the start of line 6 (for the pull-back).
export const DOOR_RECT = [400, 300, 200, 250];
const PST = { w: 88, h: 110, y: 128 }; // poster on the door leaf (cm)

function build() {
  const room = buildRoom();
  const cam = new THREE.PerspectiveCamera(42, W / H, 5, 5000);
  set = { scene: room.scene, cam, room };

  // Light pouring through the doorway into the room.
  const spot = new THREE.SpotLight(0xfff4e6, 9e5, 1600, 0.62, 0.6, 2);
  spot.position.set(ROOM.x0 - 220, 150, DOOR.z - 20);
  spot.target.position.set(150, 0, 260);
  spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048);
  spot.shadow.radius = 6; spot.shadow.blurSamples = 16; spot.shadow.bias = -0.0004;
  room.scene.add(spot, spot.target);
  // Line 5's poster, printed on the door: the last frame of line 5 is its artwork.
  const pc = document.createElement('canvas'); pc.width = W; pc.height = H;
  s05.draw(pc.getContext('2d'), 19.99, 599);
  const ptex = new THREE.CanvasTexture(pc); ptex.colorSpace = THREE.SRGBColorSpace; ptex.anisotropy = 8;
  poster = new THREE.Mesh(new THREE.PlaneGeometry(PST.w, PST.h), new THREE.MeshStandardMaterial({ map: ptex, roughness: 0.6 }));
  poster.rotation.y = Math.PI / 2;
  poster.position.set(2.7, PST.y, DOOR.w / 2);
  room.shell.hinge.children[0].add(poster);
  // The corridor behind the door: deeper, with walls, so the leftover heap reads.
  room.shell.beyond.position.x = ROOM.x0 - 440;
  room.shell.beyond.scale.set(0.6, 0.6, 1);
  room.shell.outFloor.geometry = new THREE.PlaneGeometry(440, 240);
  room.shell.outFloor.position.set(ROOM.x0 - 220, 0.1, DOOR.z);
  const cw = new THREE.MeshStandardMaterial({ color: new THREE.Color('#E8DCCB'), roughness: 0.9 });
  for (const sz of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(440, 300), cw);
    w.position.set(ROOM.x0 - 220, 150, DOOR.z + sz * 118); w.rotation.y = sz > 0 ? Math.PI : 0;
    w.receiveShadow = true; room.scene.add(w);
  }
  const cc = new THREE.Mesh(new THREE.PlaneGeometry(440, 240), cw);
  cc.rotation.x = Math.PI / 2; cc.position.set(ROOM.x0 - 220, 300, DOOR.z); room.scene.add(cc);
  spot.position.set(ROOM.x0 - 400, 200, DOOR.z - 20);

  // The flood, simulated: ~800 spheres packed in the corridor behind the door,
  // pushed from behind. When the door opens they pour through, tumble over each
  // other, bounce and roll across the room.
  const r = rng(61);
  const sim = new BallSim({ R: 10, restitution: 0.32, friction: 0.04, rolling: 0.9, hz: 180 });
  const dz0 = DOOR.z - DOOR.w / 2, dz1 = DOOR.z + DOOR.w / 2, X0 = ROOM.x0, BACK = X0 - 420;
  const cz0 = DOOR.z - 115, cz1 = DOOR.z + 115; // the corridor is wider than the door
  const doorClosed = (t) => t < OPEN_AT + 0.08;
  sim.plane([0, 1, 0], 0);                                                     // floor
  sim.plane([-1, 0, 0], -ROOM.x1); sim.plane([0, 0, 1], ROOM.z0); sim.plane([0, 0, -1], -ROOM.z1);
  sim.plane([1, 0, 0], X0, (p) => p.x >= X0 && (p.z < dz0 || p.z > dz1 || p.y > DOOR.h)); // left wall around the doorway (room side)
  sim.plane([-1, 0, 0], -X0, (p) => p.x < X0 && (p.z < dz0 || p.z > dz1 || p.y > DOOR.h)); // same wall, corridor side
  sim.plane([-1, 0, 0], -X0, (p, t) => doorClosed(t) && p.x < X0 + 5);         // the closed door
  sim.plane([0, 0, 1], cz0, (p) => p.x < X0 - 10); sim.plane([0, 0, -1], -cz1, (p) => p.x < X0 - 10); // corridor sides
  sim.plane([0, -1, 0], -(DOOR.h - 2), (p) => p.x < X0);                       // corridor ceiling
  sim.plane([1, 0, 0], BACK);                                                  // corridor end
  sim.box([MACHINE.x - 75, 0, MACHINE.z - 60], [MACHINE.x + 75, 190, MACHINE.z + 60]);
  sim.box([A.tray.x - 38, 0, A.tray.z - 29], [A.tray.x + 38, 12, A.tray.z + 29]);
  // Pressure from behind once the door is open: the corridor empties forwards.
  // A push from behind that fades out: the front of the pile bursts through,
  // the rest slumps and stays behind in the corridor.
  sim.forces.push((i, p, v, t, dt) => { if (doorClosed(t) || p.x > X0 + 40) return; const f = Math.max(0, 1 - (t - OPEN_AT) / 1.4); v.x += 1600 * f * dt; v.z += (DOOR.z - p.z) * 3 * f * dt; });
  // Packed corridor.
  // A natural heap: deepest near the door, sloping down toward the corridor end.
  for (let x = BACK + 11, ix = 0; x < X0 - 11; x += 19.5, ix++) {
    const hMax = 60 + 120 * ((x - BACK) / (X0 - BACK));
    for (let y = 11, iy = 0; y < hMax; y += 18.5, iy++)
      for (let z = cz0 + 11 + ((ix + iy) % 2) * 6; z < cz1 - 11; z += 20.5)
        sim.add(x + (r() - 0.5) * 2, y, z + (r() - 0.5) * 2);
  }
  // More keeps arriving from the back for a while.
  const track = sim.record(OPEN_AT - 0.5, 24.05);
  const total = track.total();
  // Every 60th sphere is a melted one (its own mesh, same simulated motion).
  const meltedIdx = [];
  for (let i = 7; i < total; i += 60) meltedIdx.push(i);
  const geo = new THREE.SphereGeometry(10, 32, 22);
  const inst = new THREE.InstancedMesh(geo, sphereMat(), total);
  inst.castShadow = inst.receiveShadow = true;
  inst.frustumCulled = false;
  room.scene.add(inst);
  const melted = meltedIdx.map((idx, k) => {
    const m = new THREE.Mesh(meltedGeometry(10, 700 + k, 0.45 + r() * 0.45), sphereMat());
    m.castShadow = m.receiveShadow = true;
    room.scene.add(m);
    return { m, idx };
  });
  balls = inst;
  flood = { track, melted };
}

export default {
  start: 20,
  end: 24,
  draw(ctx, t, frame) {
    if (!set) build();
    const lt = t - T0, p = lt / 4;
    paintScreens(set.room.shell, t);
    // Door swings open hard, overshoots a touch, settles.
    const k = prog(t, OPEN_AT, OPEN_AT + 0.55);
    set.room.shell.hinge.rotation.y = 1.45 * ease.outBack(k, 1.4);

    // The flood: sample the precomputed simulation.
    const smp = flood.track.at(t);
    applyToInstances(balls, smp);
    const m4 = new THREE.Matrix4(), hidden = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const { m, idx } of flood.melted) {
      balls.setMatrixAt(idx, hidden);
      const ok = idx < smp.A.p.length;
      m.visible = ok;
      if (ok) { m.position.lerpVectors(smp.A.p[idx], smp.B.p[idx], smp.u); m.quaternion.slerpQuaternions(smp.A.q[idx], smp.B.q[idx], smp.u); }
    }
    balls.instanceMatrix.needsUpdate = true;

    // Cuts: floor cam at the door -> CAM02 security corner -> low tracking shot.
    const cam = set.cam;
    const sh = shotAt(t, [20, 21.5, 22.8], 24), q = sh.q;
    ctx.imageSmoothingQuality = 'high';
    if (sh.i === 1) {
      cam.position.set(330, 312, 320); cam.lookAt(-330, 30, 40); cam.updateMatrixWorld();
      cctvShot(ctx, set, { label: 'CAM02', t, frame });
    } else {
      if (sh.i === 0) {
        cam.position.set(250 - 40 * q, 40, 335 - 30 * q); cam.lookAt(ROOM.x0, 62 - 6 * q, DOOR.z + 6); cam.updateMatrixWorld();
        // where the poster sits on screen (for the pull-back transition)
        poster.updateMatrixWorld(true);
        const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector3(a * PST.w / 2, b * PST.h / 2, 0).applyMatrix4(poster.matrixWorld).project(cam));
        const xs = pts.map((v) => (v.x + 1) / 2 * W), ys = pts.map((v) => (1 - v.y) / 2 * H);
        DOOR_RECT[0] = Math.min(...xs); DOOR_RECT[1] = Math.min(...ys); DOOR_RECT[2] = Math.max(...xs) - DOOR_RECT[0]; DOOR_RECT[3] = Math.max(...ys) - DOOR_RECT[1];
      }
      else { cam.position.set(230 - 120 * q, 95, 315); cam.lookAt(-230, 20, 60 + 40 * q); }
      cam.updateMatrixWorld();
      const focus = cam.position.distanceTo(new THREE.Vector3(-150, 10, 190));
      ctx.drawImage(renderShot(set, { focus, aperture: 0.000028, maxblur: 0.012 }), 0, 0, W, H);
      vignette(ctx, 0.28);
      grain(ctx, frame, 0.05);
    }

    // Orange type: first sentence slams in, the second arrives a beat late.
    const TR = -0.018, M = 46, O = C.orange;
    const a = [grot('AI made it ', O), news('fast.', O, { scale: 1.22, tracking: -0.01 })];
    const b = [grot('Nobody made', O)];
    const c = [grot('it ', O), news('good.', O, { scale: 1.22, tracking: -0.01 })];
    const sa = fitRuns(a, W - M * 2, TR), sb = fitRuns(b, W - M * 2, TR);
    const rows = [{ runs: a, s: sa, at: 0.1 }, { runs: b, s: sb, at: 1.2 }, { runs: c, s: sb, at: 1.32 }];
    rows.forEach((r) => { r.m = measureRuns(r.runs, r.s, TR); });
    rows[0].y = 64;
    rows[2].y = H - 70 - rows[2].m.asc - rows[2].m.desc;
    rows[1].y = rows[2].y - 6 - rows[1].m.asc - rows[1].m.desc;
    for (const r of rows) {
      const e = ease.outExpo(prog(lt, r.at, r.at + 0.3));
      if (e <= 0) continue;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, r.y - 10, W, r.m.asc + r.m.desc + 30); ctx.clip();
      ctx.shadowColor = 'rgba(40,6,16,0.4)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 5;
      drawRuns(ctx, r.runs, r.s, M - r.m.left, r.y + r.m.asc + (1 - e) * (r.m.asc + r.m.desc + 20), TR);
      ctx.restore();
    }
  },
};
