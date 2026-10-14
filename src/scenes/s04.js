// 4 — "And somehow, someone approved it."
// "Break glass" product shot: an emergency box on a glossy burgundy tile wall,
// the approved receipt hanging inside behind glass. The line is printed on the
// box frame. As "approved" lands, the red-orange stamp slams onto the screen.
// Fonts: Anton on the box, Space Mono on the receipt.
import { TX, shotAt, W, H, ease, prog, grain, vignette } from '../lib.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { renderShot, envMap } from '../gl.js';
import { P } from '../room/room.js';
import { buildReceipt, printReceipt } from '../room/receipt.js';
import { drawStamp, stampJolt } from '../stamp.js';

const T0 = 11;
export const STAMP_AT = 12.75;
const BOX = { w: 100, h: 150, d: 16, iw: 62, ih: 82, iy: -2 }; // cm
const BOXC = '#E8C25E'; // emergency yellow, warmed toward cream
let set, fontsReady;

function frameTexture() {
  const S = 10; // px per cm
  const c = document.createElement('canvas'); c.width = BOX.w * S; c.height = BOX.h * S;
  const g = c.getContext('2d');
  g.fillStyle = BOXC; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = P.orange; g.textAlign = 'center'; g.textBaseline = 'middle';
  const fit = (txt, maxW, maxH) => { let fs = maxH; g.font = `400 ${fs}px "Anton"`; const w = g.measureText(txt).width; if (w > maxW) fs *= maxW / w; return `400 ${fs}px "Anton"`; };
  const top = (BOX.h / 2 - BOX.ih / 2 + BOX.iy) * S; // band above the window
  g.font = fit('AND SOMEHOW,', c.width * 0.84, top * 0.5);
  g.fillText('AND SOMEHOW,', c.width / 2, top * 0.52);
  const bot0 = top + BOX.ih * S, bot = c.height - bot0;
  g.font = fit('SOMEONE', c.width * 0.84, bot * 0.36);
  g.fillText('SOMEONE', c.width / 2, bot0 + bot * 0.3);
  g.font = fit('APPROVED IT.', c.width * 0.84, bot * 0.36);
  g.fillText('APPROVED IT.', c.width / 2, bot0 + bot * 0.68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  return t;
}

function build() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(P.burgundy);
  scene.environment = envMap; scene.environmentIntensity = 0.45;
  const key = new THREE.DirectionalLight(0xfff3e8, 1.35);
  key.position.set(-220, 260, 300); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -200, right: 200, top: 200, bottom: -200, near: 50, far: 1200 });
  key.shadow.radius = 10; key.shadow.blurSamples = 20; key.shadow.bias = -0.0004;
  scene.add(key, key.target);
  scene.add(new THREE.HemisphereLight(0xffeee8, 0x3a0c18, 0.5));

  // Glossy tile wall.
  const tile = new RoundedBoxGeometry(29, 29, 4, 3, 1.2);
  const tm = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#6a1a2e'), roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 });
  const n = 16, inst = new THREE.InstancedMesh(tile, tm, n * n), m4 = new THREE.Matrix4();
  let k = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { m4.makeTranslation((i - n / 2) * 30 + 15, (j - n / 2) * 30 + 15, -2); inst.setMatrixAt(k++, m4); }
  inst.receiveShadow = true; scene.add(inst);
  const grout = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: '#2c0a14', roughness: 0.9 }));
  grout.position.z = -4; scene.add(grout);

  // The box: front frame with the window cut out, sides, back, inner recess.
  const group = new THREE.Group(); group.position.z = BOX.d / 2;
  const frameM = new THREE.MeshPhysicalMaterial({ map: frameTexture(), roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  const shape = new THREE.Shape();
  shape.moveTo(-BOX.w / 2, -BOX.h / 2); shape.lineTo(BOX.w / 2, -BOX.h / 2); shape.lineTo(BOX.w / 2, BOX.h / 2); shape.lineTo(-BOX.w / 2, BOX.h / 2);
  const hole = new THREE.Path();
  hole.moveTo(-BOX.iw / 2, BOX.iy - BOX.ih / 2); hole.lineTo(-BOX.iw / 2, BOX.iy + BOX.ih / 2); hole.lineTo(BOX.iw / 2, BOX.iy + BOX.ih / 2); hole.lineTo(BOX.iw / 2, BOX.iy - BOX.ih / 2);
  shape.holes.push(hole);
  const fg = new THREE.ExtrudeGeometry(shape, { depth: 4, bevelEnabled: true, bevelSize: 1.2, bevelThickness: 1.2, bevelSegments: 4 });
  // Planar UVs over the front so the printed text maps to the frame.
  const pos = fg.attributes.position, uv = fg.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / BOX.w + 0.5, pos.getY(i) / BOX.h + 0.5);
  const front = new THREE.Mesh(fg, frameM); front.position.z = BOX.d / 2 - 4; front.castShadow = front.receiveShadow = true;
  group.add(front);
  const sideM = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(BOXC), roughness: 0.45, clearcoat: 0.5 });
  // Hollow body: back plate + four outer walls, so the recess is open.
  const D = BOX.d - 4;
  const plate = (w, h, d, x, y, z) => { const b = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) / 2.2), sideM); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; group.add(b); };
  plate(BOX.w, BOX.h, 2, 0, 0, -BOX.d / 2 + 1);
  plate(4, BOX.h, D, -BOX.w / 2 + 2, 0, -2); plate(4, BOX.h, D, BOX.w / 2 - 2, 0, -2);
  plate(BOX.w, 4, D, 0, BOX.h / 2 - 2, -2); plate(BOX.w, 4, D, 0, -BOX.h / 2 + 2, -2);
  // Recess, darker inside so the receipt glows.
  const rec = new THREE.Mesh(new THREE.BoxGeometry(BOX.iw, BOX.ih, BOX.d - 4), new THREE.MeshStandardMaterial({ color: '#c9a64a', roughness: 0.8, side: THREE.BackSide }));
  rec.position.set(0, BOX.iy, BOX.d / 2 - 4 - (BOX.d - 4) / 2 + 0.01); rec.receiveShadow = true; group.add(rec);
  // Hinge on the right edge.
  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 22, 24), sideM);
  hinge.position.set(BOX.w / 2 + 1.5, 0, BOX.d / 2 - 3); hinge.castShadow = true; group.add(hinge);
  // Glass.
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(BOX.iw + 2, BOX.ih + 2), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.03, transparent: true, opacity: 0.14, clearcoat: 1, envMapIntensity: 2.2, depthWrite: false }));
  glass.position.set(0, BOX.iy, BOX.d / 2 - 2.5); group.add(glass);

  // The receipt, clipped at the top, hanging inside with a slight curl.
  const len = 80;
  const rcp = buildReceipt({ width: 48, floorY: 1e9, path: [[0, 0], [-0.4, -len * 0.5], [-2.2, -len * 0.9], [-4.5, -len]] });
  rcp.rotation.y = -Math.PI / 2;
  rcp.position.set(0, BOX.iy + BOX.ih / 2 - 4, -BOX.d / 2 + 4);
  rcp.castShadow = true;
  group.add(rcp);
  printReceipt(3); // fully printed
  const clip = new THREE.Mesh(new RoundedBoxGeometry(16, 4, 3, 2, 1), new THREE.MeshStandardMaterial({ color: '#cfcfcf', metalness: 1, roughness: 0.25 }));
  clip.position.set(0, BOX.iy + BOX.ih / 2 - 3.5, -BOX.d / 2 + 7.5); group.add(clip);
  scene.add(group);

  const cam = new THREE.PerspectiveCamera(30, W / H, 5, 5000);
  set = { scene, cam, rcp };
}

export default {
  start: 11,
  end: 15,
  async prepare() {
    if (fontsReady) return;
    document.fonts.add(await new FontFace('Anton', 'url(/assets/fonts/anton-latin-400-normal.woff2)').load());
    fontsReady = true;
  },
  draw(ctx, t, frame) {
    if (!set) build();
    const lt = t - T0, p = lt / 4;
    const jolt = stampJolt(t, STAMP_AT);
    const cam = set.cam;
    const sh = shotAt(t, [11, 12.2, 13.6], 15), q = sh.q;
    if (sh.i === 0) { cam.position.set(46 - 30 * q, 14 - 6 * q, 470 - 60 * q); cam.lookAt(0, -2, 0); }
    else if (sh.i === 1) { cam.position.set(120 - 40 * q, 30 - 8 * q, 345 - 25 * q - jolt * 8); cam.lookAt(0, 0, 0); }
    else { cam.position.set(-150 + 40 * q, -95 + 10 * q, 250 - 20 * q); cam.lookAt(0, 6, 0); }
    cam.updateMatrixWorld();
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(renderShot(set, { focus: cam.position.length() - 4, aperture: 0.000012, maxblur: 0.006 }), 0, 0, W, H);
    vignette(ctx, 0.3);
    grain(ctx, frame, 0.05);
    drawStamp(ctx, t, STAMP_AT, { x: 560, y: 700, width: 900, rot: -0.17 });
    TX.marks.stamp = { cx: 560, cy: 700, w: 900 * 0.97, h: 306 * 0.94, r: 30, rot: -0.17, color: [228, 71, 42], outline: true };
    { // receipt's rect on screen
      const bb = new THREE.Box3().setFromObject(set.rcp), cs = [];
      for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) cs.push(new THREE.Vector3(x, y, z).project(cam));
      const xs = cs.map((v) => (v.x + 1) / 2 * W), ys = cs.map((v) => (1 - v.y) / 2 * H);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      TX.marks.receipt = { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, r: 4, rot: 0, color: [246, 243, 236] };
    }
  },
};
