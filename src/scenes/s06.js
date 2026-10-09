// 6 — "AI made it fast. Nobody made it good."
// The door swings open and grey spheres roll out across the glossy floor toward
// a camera sitting low on the floor. Light from the corridor beyond throws long
// shadows at the lens. Orange type: Inter Tight Black + Newsreader Italic.
import { shotAt, W, H, C, grot, news, fitRuns, measureRuns, drawRuns, ease, prog, rng, grain, vignette } from '../lib.js';
import * as THREE from 'three';
import { renderShot } from '../gl.js';
import { buildRoom, sphereMat, paintScreens, ROOM, DOOR, P } from '../room/room.js';
import { meltedGeometry } from '../sets/kit.js';
import { cctvShot } from '../room/cctv.js';

const T0 = 20;
export const OPEN_AT = 20.35;
let set, balls, flood;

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

  // The stream: from the doorway toward the lens, widening, thinning out.
  const r = rng(61);
  const from = new THREE.Vector2(ROOM.x0 + 14, DOOR.z), to = new THREE.Vector2(70, 225);
  const dir = to.clone().sub(from).normalize(), side = new THREE.Vector2(-dir.y, dir.x);
  const len = to.distanceTo(from);
  const pts = [];
  const ok = (x, z, y) => pts.every(([a, b, c]) => Math.hypot(a - x, b - z, c - y) > 20.4);
  // Spread across the floor: dense near the door, thinning into loose stragglers.
  for (let i = 0; i < 9000 && pts.length < 190; i++) {
    const u = Math.pow(r(), 1.6) * 1.18;
    if (u > 0.85 && r() < 0.7) continue;               // a ragged leading edge
    const width = 80 + 300 * Math.min(1, u);
    const p = from.clone().addScaledVector(dir, u * len).addScaledVector(side, (r() - 0.5) * width);
    if (p.x < ROOM.x0 + 11 || p.y > ROOM.z1 - 11) continue;
    const gap = u < 0.3 ? 20.5 : 26 + 14 * u;           // rolling apart as they spread
    if (pts.every(([x, z, y]) => y > 12 || Math.hypot(x - p.x, z - p.y) > gap)) pts.push([p.x, p.y, 10]);
  }
  // The pile in and beyond the doorway: layers stacked, highest outside.
  for (let d = -150; d < 46; d += 17.5) {
    const layers = Math.max(1, Math.round(4.2 * (1 - (d + 150) / 196)));
    for (let L = 0; L < layers; L++) {
      const half = (DOOR.w - 22) / 2 - L * 6;
      for (let z = -half; z <= half; z += 19.5) {
        if (r() < 0.12) continue;
        pts.push([ROOM.x0 + d + (L % 2) * 8.7, DOOR.z + z + (L % 2) * 9.7, 10 + L * 16.5]);
      }
    }
  }
  // The doorway is packed to the lintel and the mass bursts out through the air
  // toward the lens: the cherry-flood reference.
  for (let d = -40; d < 10; d += 17) for (let y = 10; y < DOOR.h - 8; y += 17) for (let z = -DOOR.w / 2 + 12; z <= DOOR.w / 2 - 12; z += 18.5)
    if (r() > 0.18) pts.push([ROOM.x0 + d + (r() - 0.5) * 6, DOOR.z + z + (r() - 0.5) * 5, y + (r() - 0.5) * 5]);
  const camP = new THREE.Vector3(235, 45, 320);
  for (let i = 0; i < 110; i++) {
    const u = Math.pow(r(), 1.7);                       // 0 at the door .. 1 at the lens
    const spread = 50 + 160 * u;
    const base = new THREE.Vector3(ROOM.x0 + 20, 110 - 40 * u, DOOR.z).lerp(camP, u * 0.88);
    const x = base.x + (r() - 0.5) * spread, z = base.z + (r() - 0.5) * spread;
    const y = Math.max(12, base.y + (r() - 0.5) * (90 + 120 * u) + 60 * Math.sin(u * Math.PI));
    if (Math.hypot(x - camP.x, z - camP.z, y - camP.y) < 120) continue;
    if (u < 0.3 && Math.abs(z - DOOR.z) < 30 && y > 60 && r() < 0.6) continue; // keep the doorway readable
    pts.push([x, z, y]);
  }
  // Two tumbling over the top of the pile.
  pts.push([ROOM.x0 + 22, DOOR.z - 18, 74], [ROOM.x0 + 64, DOOR.z + 26, 38]);

  const geo = new THREE.SphereGeometry(10, 40, 28);
  const inst = new THREE.InstancedMesh(geo, sphereMat(), pts.length);
  const m4 = new THREE.Matrix4();
  pts.forEach((p, i) => { m4.makeTranslation(p[0], p[2], p[1]); inst.setMatrixAt(i, m4); });
  inst.castShadow = inst.receiveShadow = true;
  room.scene.add(inst);
  const melted = [];
  // Melted ones in the mix.
  for (let i = 0; i < 12; i++) {
    const u = 0.15 + r() * 0.8;
    const p = from.clone().addScaledVector(dir, u * len).addScaledVector(side, (r() - 0.5) * (70 + 300 * u));
    const m = new THREE.Mesh(meltedGeometry(10, 700 + i, 0.45 + r() * 0.45), sphereMat());
    m.position.set(p.x, 10, p.y);
    m.rotation.y = r() * 6;
    m.castShadow = m.receiveShadow = true;
    room.scene.add(m);
    melted.push(m);
  }
  balls = inst;
  flood = { pts, melted, homes: melted.map((m) => m.position.clone()) };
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

    // The flood: everything outside the corridor bursts out of the doorway on an
    // arc after the door opens; nearer the door leaves first.
    const src = new THREE.Vector3(ROOM.x0 - 10, 90, DOOR.z);
    const since = t - OPEN_AT - 0.12;
    const m4 = new THREE.Matrix4(), v = new THREE.Vector3();
    const place = (fx, fy, fz, i) => {
      if (fx < ROOM.x0 + 4) return v.set(fx, fy, fz);           // still in the corridor
      const d = Math.hypot(fx - src.x, fz - src.z);
      const delay = d / 900 + ((i * 37) % 11) * 0.012, dur = 0.35 + d / 1400;
      const e = Math.max(0, Math.min(1, (since - delay) / dur));
      if (e <= 0) return null;
      const ee = 1 - (1 - e) * (1 - e);
      v.set(src.x + (fx - src.x) * ee, src.y + (fy - src.y) * ee + 70 * Math.sin(Math.PI * e) * (1 - fy / 300), src.z + (fz - src.z) * ee);
      // a small bounce on landing
      if (e >= 1 && fy < 14) v.y += Math.abs(Math.sin((since - delay - dur) * 14)) * 8 * Math.exp(-(since - delay - dur) * 6);
      return v;
    };
    flood.pts.forEach((pt, i) => {
      const q = place(pt[0], pt[2], pt[1], i);
      if (!q) m4.makeScale(0, 0, 0); else m4.makeTranslation(q.x, q.y, q.z);
      balls.setMatrixAt(i, m4);
    });
    balls.instanceMatrix.needsUpdate = true;
    flood.melted.forEach((m, i) => { const h = flood.homes[i]; const q = place(h.x, h.y, h.z, i + 500); m.visible = !!q; if (q) m.position.copy(q); });

    // Cuts: floor cam at the door -> CAM02 security corner -> low tracking shot.
    const cam = set.cam;
    const sh = shotAt(t, [20, 21.5, 22.8], 24), q = sh.q;
    ctx.imageSmoothingQuality = 'high';
    if (sh.i === 1) {
      cam.position.set(330, 312, 320); cam.lookAt(-330, 30, 40); cam.updateMatrixWorld();
      cctvShot(ctx, set, { label: 'CAM02', t, frame });
    } else {
      if (sh.i === 0) { cam.position.set(250 - 40 * q, 40, 335 - 30 * q); cam.lookAt(ROOM.x0, 62 - 6 * q, DOOR.z + 6); }
      else { cam.position.set(210 - 150 * q, 22, 285); cam.lookAt(-230, 34, 70 + 40 * q); }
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
