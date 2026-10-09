// 3–4 — The factory. "And somehow, someone approved it."
// A conveyor of grey spheres on light grey; some have melted out of shape.
// A gantry stamp approves every row anyway. The red-orange cube rides among them.
// Camera: top-down over the stamp (the tracking side-on move comes before it).
import { W, H, C, sans, ital, fitRuns, measureRuns, rng, grain, vignette, prog, ease } from '../lib.js';
import { renderShot } from '../gl.js';
import { THREE, makeSet, aimShadowAt, mats, heroCube, roundedBox, sphere, approvedDecal, pinToScreen } from '../sets/kit.js';
import { runsPlane } from '../type3d.js';

const T0 = 11;
export const STAMP_AT = 12.9;

const BELT_Y = 80, BELT_W = 78, R = 10, PITCH = 24;
const LANES = [-24, 0, 24];

let set, head, rows, cube, typeRows;

function beltTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#2C2B2A'; g.fillRect(0, 0, 256, 256);
  const r = rng(4);
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.035})`; g.fillRect(r() * 256, r() * 256, 1, 1); }
  g.fillStyle = 'rgba(0,0,0,0.55)';
  for (let x = 0; x < 256; x += 32) g.fillRect(x, 0, 2, 256); // slat seams
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1400 / 64, 1);
  return t;
}

function build() {
  set = makeSet({ bg: '#D5D3CE', fov: 32, key: [-0.55, 1, 0.35], keyI: 1.55, soft: 10, shadowBox: 520 });
  const { scene } = set;

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), mats.matte('#D5D3CE', 0.95));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Belt, rails, rollers, legs.
  const belt = new THREE.Mesh(new THREE.BoxGeometry(1400, 6, BELT_W),
    new THREE.MeshStandardMaterial({ map: beltTexture(), roughness: 0.8 }));
  belt.position.y = BELT_Y - 3;
  belt.receiveShadow = belt.castShadow = true;
  scene.add(belt);
  const paint = mats.matte('#ECE9E2', 0.45);
  for (const z of [-1, 1]) {
    const rail = roundedBox(1400, 12, 7, 2, paint);
    rail.position.set(0, BELT_Y - 1, z * (BELT_W / 2 + 4));
    scene.add(rail);
    for (let x = -650; x <= 650; x += 216) {
      const leg = roundedBox(7, BELT_Y - 6, 7, 1.5, paint);
      leg.position.set(x, (BELT_Y - 6) / 2, z * (BELT_W / 2 - 2));
      scene.add(leg);
    }
  }

  // Gantry stamp at x = 0.
  const dark = mats.matte('#1D1C1B', 0.5);
  for (const z of [-1, 1]) {
    const post = roundedBox(11, 196, 11, 2.5, paint);
    post.position.set(0, 98, z * 64);
    scene.add(post);
  }
  const beam = roundedBox(16, 16, 140, 3, paint);
  beam.position.set(0, 196, 0);
  scene.add(beam);
  const housing = roundedBox(36, 26, 92, 5, dark);
  housing.position.set(0, 176, 0);
  scene.add(housing);
  head = new THREE.Group();
  const plate = roundedBox(34, 14, 86, 4, dark);
  const ink = roundedBox(32, 2.5, 84, 1, mats.matte(C.orange, 0.7));
  ink.position.y = -8;
  const rodMat = mats.metal('#d8d8d8', 0.18);
  for (const z of [-26, 26]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 90, 32), rodMat);
    rod.position.set(0, 45, z);
    rod.castShadow = true;
    head.add(rod);
  }
  head.add(plate, ink);
  scene.add(head);

  // Rows of spheres: some melted. Downstream rows (x > 0) carry the mark.
  const r = rng(31);
  rows = [];
  for (let i = -26; i <= 26; i++) {
    const x = i * PITCH;
    const row = [];
    LANES.forEach((z, li) => {
      if (r() < 0.06) return; // the odd gap
      const melt = r() < 0.3 ? 0.35 + r() * 0.6 : 0;
      const isCube = i === -3 && li === 1;
      let m;
      if (isCube) {
        m = heroCube(19);
        m.position.set(x, BELT_Y + 9.5, z);
        m.rotation.y = 0.12;
        cube = m;
      } else {
        m = sphere(R, { melt, seed: 100 + i * 7 + li });
        m.position.set(x + (r() - 0.5) * 2, BELT_Y + R, z + (r() - 0.5) * 2);
        m.rotation.y = r() * Math.PI * 2;
      }
      scene.add(m);
      if (i > 0) {
        // Already approved: the mark rides on the object (ignore its spin).
        const d = approvedDecal(m, isCube ? 30 : 19, -m.rotation.y + (r() - 0.5) * 0.5);
        m.add(d);
      }
      row.push(m);
    });
    rows.push({ i, x, row });
  }
  // The row under the stamp right now: squashed.
  const under = rows.find((rw) => rw.i === 0);
  for (const m of under.row) m.userData.under = true;

  // Type: pinned to the frame, hovering above the floor.
  const TR = -0.035;
  const lines = [
    [sans('And somehow,', C.black)],
    [sans('someone', C.black)],
    [ital('approved', C.black, { scale: 1.3, tracking: -0.01 }), sans(' it.', C.black)],
  ];
  const size = fitRuns(lines[0], W * 0.66, TR);
  typeRows = lines.map((runs) => ({ mesh: runsPlane(runs, size, TR), m: measureRuns(runs, size, TR) }));
  typeRows.forEach((t) => scene.add(t.mesh));
}

export default {
  start: 11,
  end: 15,
  draw(ctx, t, frame) {
    if (!set) build();
    const { scene, cam, sun } = set;
    const lt = t - T0;

    // Stamp cycle: down hard at STAMP_AT, squash the row, back up.
    const k = t - STAMP_AT;
    const down = k < 0 ? ease.inExpo(prog(k, -0.18, 0)) : 1 - ease.outCubic(prog(k, 0.12, 0.45));
    const squash = k >= 0 ? Math.exp(-k * 10) : 0;
    const topOfRow = BELT_Y + 2 * R * (1 - 0.22 * squash);
    // Rubber face meets the sphere tops at full stroke.
    const strokeY = (topOfRow + 9.3) + (1 - down) * 70;
    head.position.y = strokeY;
    for (const rw of rows) for (const m of rw.row) {
      if (!m.userData.under) continue;
      m.scale.set(1 + 0.12 * squash, 1 - 0.22 * squash, 1 + 0.12 * squash);
      m.position.y = BELT_Y + R * (1 - 0.22 * squash);
    }

    // Camera: top-down over the stamp, rolled so the belt runs on a diagonal,
    // drifting along the belt direction.
    const drift = (lt - 2) * 6;
    cam.position.set(-210 + drift, 500, 440);
    cam.up.set(0, 1, 0);
    cam.lookAt(-20 + drift, BELT_Y + 40, -30);
    cam.rotateZ(-0.36); // the belt runs on a diagonal
    cam.updateMatrixWorld();
    aimShadowAt(sun, new THREE.Vector3(0, BELT_Y, 0));

    // Type layout (frame px), pinned ~170 cm above the belt.
    const left = 46;
    let y = 64;
    const gap = 6;
    typeRows.forEach((tr) => {
      pinToScreen(tr.mesh, cam, left - 24, y - 24, 260);
      y += tr.m.asc + tr.m.desc + gap;
    });

    const focus = cam.position.distanceTo(new THREE.Vector3(0, BELT_Y, 0));
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(renderShot(set, { focus, aperture: 0.00003, maxblur: 0.006 }), 0, 0, W, H);
    vignette(ctx, 0.2);
    grain(ctx, frame, 0.06);
  },
};
