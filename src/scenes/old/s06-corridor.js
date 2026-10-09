// 5–6 — The corridor. "AI made it fast. Nobody made it good."
// A long hallway, a door at the end. The door has slid open and a flood of grey
// spheres pours out toward the lens, sweeping the red-orange cube with it.
// The two sentences hang from the ceiling as two signs in opposite colours.
// Camera: low on the floor, facing the door.
import { W, H, C, sans, ital, measureRuns, drawRuns, fitRuns, rng, grain, vignette } from '../lib.js';
import { renderShot } from '../gl.js';
import { THREE, makeSet, mats, heroCube, sphere, screenPose } from '../sets/kit.js';

const T0 = 20;
const LEN = 1100, CW = 300, CH = 300, R = 10;
const DOOR_W = 130, DOOR_H = 240;
const FRONT = -210; // leading edge of the flood (z)

let set, cube, signs;

function corridor(scene) {
  const wall = mats.matte('#CFCBC4', 0.92);
  const floorM = new THREE.MeshStandardMaterial({ color: new THREE.Color('#9F9B95'), roughness: 0.62 });
  const ceil = mats.matte('#D9D6D0', 0.95);
  const add = (geo, mat, x, y, z, rx = 0, ry = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0);
    m.receiveShadow = true; m.castShadow = true;
    scene.add(m); return m;
  };
  add(new THREE.PlaneGeometry(CW, LEN + 400), floorM, 0, 0, -LEN / 2 + 200, -Math.PI / 2);
  add(new THREE.PlaneGeometry(CW, LEN + 400), ceil, 0, CH, -LEN / 2 + 200, Math.PI / 2);
  add(new THREE.PlaneGeometry(LEN + 400, CH), wall, -CW / 2, CH / 2, -LEN / 2 + 200, 0, Math.PI / 2);
  add(new THREE.PlaneGeometry(LEN + 400, CH), wall, CW / 2, CH / 2, -LEN / 2 + 200, 0, -Math.PI / 2);
  // Skirting lines on both walls for perspective rhythm.
  const skirt = mats.matte('#B9B4AC', 0.8);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(3, 10, LEN + 400), skirt, s * (CW / 2 - 1.5), 5, -LEN / 2 + 200);
  // End wall with the door opening.
  const endZ = -LEN;
  const sideW = (CW - DOOR_W) / 2;
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(sideW, CH, 12), wall, s * (DOOR_W / 2 + sideW / 2), CH / 2, endZ);
  add(new THREE.BoxGeometry(DOOR_W, CH - DOOR_H, 12), wall, 0, DOOR_H + (CH - DOOR_H) / 2, endZ);
  // Door panels, slid open into the wall: just their leading edges show.
  const panel = mats.matte('#E8E5DE', 0.5);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(14, DOOR_H, 6), panel, s * (DOOR_W / 2 + 2), DOOR_H / 2, endZ + 1);
  // Beyond the door: blown-out light.
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(900, 700), new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFFDF8'), toneMapped: false }));
  glow.position.set(0, 200, endZ - 260);
  scene.add(glow);
  // Ceiling light strips.
  const strip = new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFFFFF'), toneMapped: false });
  for (let z = -120; z > endZ + 60; z -= 220) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(10, 2, 120), strip);
    m.position.set(0, CH - 1, z);
    scene.add(m);
    const pl = new THREE.PointLight(0xfff8ee, 5000, 520, 1.6);
    pl.position.set(0, CH - 20, z);
    scene.add(pl);
  }
}

function flood(scene) {
  const r = rng(808);
  const endZ = -LEN;
  // Flood surface height and width along the corridor (z from door to lens).
  const height = (z) => {
    const u = (z - endZ) / (FRONT - endZ); // 0 at door, 1 at the wave front
    // Pile at the door, a long run, then a breaking crest at the front.
    return 24 + 110 * Math.pow(1 - u, 2) + 34 * Math.exp(-Math.pow((u - 0.92) / 0.07, 2));
  };
  const width = (z) => {
    const u = (z - endZ) / (FRONT - endZ);
    return Math.min(CW - 22, DOOR_W + (CW - DOOR_W) * Math.min(1, u * 2.4));
  };
  const lo = new THREE.SphereGeometry(R, 28, 20);
  const pos = [];
  const step = 20.5;
  let row = 0;
  for (let z = endZ + 14; z < FRONT; z += step * 0.87, row++) {
    const w = width(z), h = height(z);
    const off = (row % 2) * step * 0.5; // hex packing, not a grid
    for (let x = -w / 2 + R + off; x <= w / 2 - R; x += step) {
      for (let y = R; y < h; y += step * 0.82) {
        if (y < h - 44 && Math.abs(x) < w / 2 - 30) continue; // hidden interior
        if (r() < 0.2) continue;
        const top = y > h - 24;
        pos.push([x + (r() - 0.5) * 9, y + (r() - 0.5) * (top ? 14 : 5), z + (r() - 0.5) * 10]);
      }
    }
  }
  // The leading edge: loose spheres bouncing at the lens.
  // Front-runners rolling on the floor toward the lens, a few airborne off the crest.
  for (let i = 0; i < 16; i++) {
    const z = -45 - r() * (-FRONT - 60);
    const x = (r() < 0.5 ? -1 : 1) * (25 + r() * (CW / 2 - 40));
    pos.push([x, R, z]);
  }
  for (let i = 0; i < 10; i++) {
    const z = FRONT + 10 + r() * 40;
    pos.push([(r() - 0.5) * (CW - 40), 50 + r() * 28, z]);
  }
  // Spill: spheres tumbling out of the doorway mid-air.
  for (let i = 0; i < 26; i++) {
    const z = endZ + 10 + r() * 140;
    const x = (r() - 0.5) * (DOOR_W - 20);
    pos.push([x, 110 + r() * 110 - (z - endZ) * 0.6, z]);
  }
  const inst = new THREE.InstancedMesh(lo, mats.sphere(), pos.length);
  const m4 = new THREE.Matrix4();
  pos.forEach((p, i) => { m4.makeTranslation(p[0], p[1], p[2]); inst.setMatrixAt(i, m4); });
  inst.castShadow = inst.receiveShadow = true;
  scene.add(inst);
  // A few melted ones riding in the front of the flood, at full detail.
  for (let i = 0; i < 14; i++) {
    const z = FRONT - 10 - r() * 450;
    const m = sphere(R, { melt: 0.4 + r() * 0.5, seed: 500 + i });
    m.position.set((r() - 0.5) * (CW - 50), height(z) + 2, z);
    m.rotation.set(r() * 6, r() * 6, r() * 6);
    scene.add(m);
  }
  return height;
}

function sign(cam, text, slab, ink, x, y, w, h, dist) {
  // A thick slab hung on two cables; its face carries the type.
  const pose = screenPose(cam, x, y, w, h, dist);
  const g = new THREE.Group();
  g.position.copy(pose.position);
  g.quaternion.copy(pose.quaternion);
  const body = new THREE.Mesh(new THREE.BoxGeometry(pose.w, pose.h, 5), mats.matte(slab, 0.6));
  body.position.z = -2.6;
  body.castShadow = body.receiveShadow = true;
  const c = document.createElement('canvas');
  const res = 2;
  c.width = w * res; c.height = h * res;
  const cg = c.getContext('2d');
  cg.scale(res, res);
  cg.fillStyle = slab; cg.fillRect(0, 0, w, h);
  const TR = -0.03;
  const size = Math.min(fitRuns(text, w - 64, TR), h * 0.62);
  const m = measureRuns(text, size, TR);
  drawRuns(cg, text, size, (w - m.width) / 2 - m.left, h / 2 + (m.asc - m.desc) / 2, TR);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(pose.w, pose.h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
  face.position.z = 0.05;
  g.add(body, face);
  set.scene.add(g);
  // Cables up to the ceiling.
  g.updateMatrixWorld();
  for (const sx of [-0.4, 0.4]) {
    const top = new THREE.Vector3(sx * pose.w, pose.h / 2, -2.5).applyMatrix4(g.matrixWorld);
    const len = CH - top.y;
    if (len <= 0) continue;
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, len, 8), mats.metal('#888', 0.4));
    cable.position.set(top.x, top.y + len / 2, top.z);
    set.scene.add(cable);
  }
  return g;
}

function build() {
  set = makeSet({ bg: '#D9D6D0', fov: 50, keyI: 0, hemiI: 0.32 });
  const { scene, cam } = set;
  scene.fog = new THREE.Fog(new THREE.Color('#EDEAE3'), 700, 3000);
  corridor(scene);
  flood(scene);

  // Light pouring through the door toward the lens: long shadows at us.
  const spot = new THREE.SpotLight(0xfffaf0, 1.2e6, 2400, 0.5, 0.7, 2);
  spot.position.set(0, 210, -LEN - 120);
  spot.target.position.set(0, 0, 0);
  spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048);
  spot.shadow.radius = 6;
  spot.shadow.blurSamples = 16;
  spot.shadow.bias = -0.0004;
  scene.add(spot, spot.target);

  // The cube, caught up in the front of the flood.
  cube = heroCube(22);
  cube.position.set(-38, 74, -262);
  cube.rotation.set(0.6, 0.8, 0.25);
  cube.rotation.set(0.5, 0.7, 0.3);
  scene.add(cube);

  // Camera: low on the floor, looking down the corridor at the door.
  cam.position.set(14, 44, 0);
  cam.lookAt(0, 118, -LEN);
  cam.rotateZ(0.02);
  cam.updateMatrixWorld();

  signs = [
    sign(cam, [sans('AI made it ', C.white), ital('fast.', C.white, { scale: 1.3, tracking: -0.01 })], C.black, C.white, 44, 64, 992, 190, 240),
    sign(cam, [sans('Nobody made it ', C.black), ital('good.', C.black, { scale: 1.3, tracking: -0.01 })], C.white, C.black, 150, 300, 780, 140, 300),
  ];
}

export default {
  start: 20,
  end: 24,
  draw(ctx, t, frame) {
    if (!set) build();
    const focus = 250;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(renderShot(set, { focus, aperture: 0.000045, maxblur: 0.012 }), 0, 0, W, H);
    vignette(ctx, 0.3);
    grain(ctx, frame, 0.06);
  },
};
