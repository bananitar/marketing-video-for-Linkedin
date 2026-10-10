// 2 — "Everyone's saying it. And they're right."
// Hard cut to CAM01, high corner, locked off: the room in full colour, the
// machine dropping grey spheres onto the glossy floor.
import { F, font, rng, shotAt, W, H, C, sans, ital, fitRuns, measureRuns, drawRuns, ease, prog } from '../lib.js';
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

    // ---- Interface layer: the feed is being read by a vision model.
    // Detection boxes on the spheres (projected through the same wide lens).
    const smp = track.at(t), cam = set.cam, v = new THREE.Vector3();
    const k = 0.14, fit = 1 + k * 1.02, norm = Math.hypot(W / 2, H / 2);
    const toFeed = (p) => {
      v.copy(p).project(cam);
      let x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H;
      // invert the barrel: find dst so that src(dst) == (x, y)
      let dx = (x - W / 2) / norm, dy = (y - H / 2) / norm;
      for (let it = 0; it < 6; it++) { const r2 = dx * dx + dy * dy, f = (1 + k * r2) / fit; dx = ((x - W / 2) / norm) / f; dy = ((y - H / 2) / norm) / f; }
      return [W / 2 + dx * norm, H / 2 + dy * norm, v.z];
    };
    const cands = smp.B.p.map((p, i) => [i, ...toFeed(p)]).filter(([, x, y, z]) => z < 1 && x > 90 && x < W - 90 && y > 470 && y < H - 300);
    cands.sort((a2, b2) => (a2[0] * 7919 % 13) - (b2[0] * 7919 % 13));
    const picked = [];
    for (const c of cands) if (picked.every((q) => Math.hypot(q[1] - c[1], q[2] - c[2]) > 110)) picked.push(c);
    const labels = ['sphere 0.99', 'sphere 0.98', 'sphere 0.97', 'ad_output 0.96', 'sphere 0.41 ?'];
    ctx.save();
    ctx.font = font(F.mono, 17, { weight: 700 }); ctx.textBaseline = 'bottom';
    picked.slice(0, 5).forEach(([i, x, y], n) => {
      const sz = 46, col = n === 4 ? C.orange : 'rgba(243,239,231,0.92)';
      ctx.strokeStyle = col; ctx.lineWidth = 2.5;
      const br = (cx, cy, sx, sy) => { ctx.beginPath(); ctx.moveTo(cx, cy + sy * 12); ctx.lineTo(cx, cy); ctx.lineTo(cx + sx * 12, cy); ctx.stroke(); };
      br(x - sz / 2, y - sz / 2, 1, 1); br(x + sz / 2, y - sz / 2, -1, 1); br(x - sz / 2, y + sz / 2, 1, -1); br(x + sz / 2, y + sz / 2, -1, -1);
      const lab = labels[n], lw = ctx.measureText(lab).width + 12;
      ctx.fillStyle = col; ctx.fillRect(x - sz / 2, y - sz / 2 - 24, lw, 22);
      ctx.fillStyle = n === 4 ? '#fff' : '#2a0a12'; ctx.fillText(lab, x - sz / 2 + 6, y - sz / 2 - 3);
    });
    ctx.restore();

    // Incident tag under the camera label.
    const M = 48;
    ctx.save();
    ctx.font = font(F.mono, 19, { weight: 700 }); ctx.textBaseline = 'top';
    const tag = 'INCIDENT 0034 / PUBLIC OPINION';
    const tw = ctx.measureText(tag).width;
    ctx.fillStyle = C.orange; ctx.fillRect(M - 8, 96, tw + 16, 30);
    ctx.fillStyle = '#fff'; ctx.fillText(tag, M, 101);
    ctx.restore();

    // Headline on a tight grid, revealed word by word with a mask wipe.
    const TR = -0.04;
    const head = [[sans('Everyone’s', C.white)], [sans('saying it.', C.white)]];
    const hs = fitRuns(head[0], W - M * 2 - 40, TR);
    let y = 150;
    head.forEach((runs, i) => {
      const m = measureRuns(runs, hs, TR), at = 0.05 + i * 0.16;
      const e = ease.outExpo(prog(lt, at, at + 0.45));
      if (e > 0) {
        ctx.save();
        ctx.beginPath(); ctx.rect(M - 10, y - 6, (m.width + 30) * e, m.asc + m.desc + 16); ctx.clip();
        ctx.shadowColor = 'rgba(30,4,12,0.4)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 4;
        drawRuns(ctx, runs, hs, M - m.left, y + m.asc, TR);
        ctx.restore();
      }
      y += m.asc + m.desc + 4;
    });
    // Hairline rule + timecode under the headline.
    const er = ease.outExpo(prog(lt, 0.3, 0.9));
    ctx.save(); ctx.strokeStyle = 'rgba(243,239,231,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(M, y + 18); ctx.lineTo(M + (W - 2 * M) * er, y + 18); ctx.stroke();
    ctx.font = font(F.mono, 18); ctx.fillStyle = 'rgba(243,239,231,0.9)'; ctx.textBaseline = 'top';
    if (er > 0.5) { ctx.fillText('CONSENSUS DETECTED', M, y + 28); ctx.textAlign = 'right'; ctx.fillText('CONFIDENCE 100%', W - M, y + 28); }
    ctx.restore();

    // "And they're right." — italic on a cream highlighter block, slightly off-axis.
    const at3 = 1.45, e3 = ease.outExpo(prog(lt, at3, at3 + 0.5));
    if (e3 > 0) {
      const runs = [sans('And ', C.white), ital('they’re right.', P.burgundy, { scale: 1.3, tracking: -0.01 })];
      const sz = fitRuns(runs, W - M * 2 - 30, TR), m = measureRuns(runs, sz, TR);
      const by = H - 170, andW = measureRuns([runs[0]], sz, TR).advance;
      ctx.save();
      ctx.translate(M, by); ctx.rotate(-0.025);
      ctx.fillStyle = '#F3EFE7';
      ctx.shadowColor = 'rgba(30,4,12,0.35)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 6;
      ctx.fillRect(andW - 12, -m.asc * 0.95, (m.advance - andW + 30) * e3, m.asc * 0.95 + m.desc + 14);
      ctx.shadowColor = 'transparent';
      ctx.beginPath(); ctx.rect(-20, -m.asc - 20, (m.advance + 60) * e3, m.asc + m.desc + 50); ctx.clip();
      drawRuns(ctx, runs, sz, -m.left, 0, TR);
      ctx.restore();
    }
  },
};
