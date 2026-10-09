// 4 — "And somehow, someone approved it."
// Top-down, sharp focus: the machine prints the receipt, which runs over its
// edge and onto the glossy floor. As "approved" prints, the red-orange stamp
// slams onto the screen itself; a small camera jolt; nearby spheres jump.
import { W, H, ease, prog, grain, vignette } from '../lib.js';
import * as THREE from 'three';
import { renderShot } from '../gl.js';
import { buildRoom, sphereMat, paintScreens, MACHINE } from '../room/room.js';
import { meltedGeometry } from '../sets/kit.js';
import { buildReceipt, printReceipt } from '../room/receipt.js';
import { drawStamp, stampJolt } from '../stamp.js';

const T0 = 11;
export const STAMP_AT = 12.75; // the moment "approved" appears on the receipt
let set, receipt, spheres;

function build() {
  const room = buildRoom();
  const cam = new THREE.PerspectiveCamera(16, W / H, 5, 5000);
  set = { scene: room.scene, cam, room };
  const top = MACHINE.legs + MACHINE.h;
  // Overhead shot from above the ceiling line: hide the fixtures.
  room.shell.fixtures.forEach((f) => { f.visible = false; });
  receipt = buildReceipt({
    width: 70,
    path: [[50, top + 7], [62, top + 9], [71, top + 6], [76.5, top - 3], [78, top - 40], [78, 40], [80, 8], [88, 1.2], [110, 0.7], [170, 0.6], [206, 1.2], [214, 4]],
  });
  receipt.position.z = MACHINE.z;
  room.scene.add(receipt);
  const geoFor = (m, s) => meltedGeometry(10, s, m);
  // Hand-placed around the receipt so they read in the overhead frame.
  const spots = [[104, -52], [150, -50], [205, -54], [126, 52], [178, 50], [228, 55], [90, 58], [240, -50]];
  spheres = spots.map(([x, dz], i) => {
    const melt = i % 3 === 1 ? 0.55 : 0;
    const o = new THREE.Mesh(melt ? geoFor(melt, 300 + i) : new THREE.SphereGeometry(10, 48, 32), sphereMat());
    o.position.set(x, 10, MACHINE.z + dz);
    o.rotation.y = i * 1.7;
    o.castShadow = o.receiveShadow = true;
    room.scene.add(o);
    return o;
  });
  spheres.forEach((o) => { o.userData.home = o.position.clone(); });
}

export default {
  start: 11,
  end: 15,
  draw(ctx, t, frame) {
    if (!set) build();
    const lt = t - T0;
    printReceipt(lt);
    paintScreens(set.room.shell, t);

    // Impact: spheres near the receipt hop, then fall back (simple ballistic hop).
    const k = t - STAMP_AT;
    spheres.forEach((o, i) => {
      const h = o.userData.home;
      const v0 = 110 + (i % 4) * 30;            // cm/s upward
      const tt = Math.max(0, k - (i % 3) * 0.02);
      const y = k > 0 ? Math.max(0, v0 * tt - 0.5 * 980 * tt * tt) : 0;
      o.position.y = h.y + y;
    });

    // Camera: straight down over the receipt, machine at the top of frame.
    // Slow push-in; a single small jolt on the stamp.
    const jolt = stampJolt(t, STAMP_AT);
    const p = ease.inOutCubic(lt / 4);
    const hgt = 560 - 30 * p - jolt * 12;
    const cx = 142 + 4 * p;
    set.cam.position.set(cx, hgt, MACHINE.z);
    set.cam.up.set(-1, 0, 0.05 - 0.03 * p); // a few degrees of roll, unwinding
    set.cam.lookAt(cx, 0, MACHINE.z);
    set.cam.updateMatrixWorld();

    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(renderShot(set, { focus: hgt, aperture: 0.000012, maxblur: 0.005 }), 0, 0, W, H);
    vignette(ctx, 0.22);
    grain(ctx, frame, 0.05);
    drawStamp(ctx, t, STAMP_AT, { x: 555, y: 760, width: 960, rot: -0.16 });
  },
};
