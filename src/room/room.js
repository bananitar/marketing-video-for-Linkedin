// The room: one colour-blocked space watched by security cameras.
// Dusty pink walls, glossy burgundy floor (real planar reflections), strip lights,
// a door, vents, cables, a control panel — and in the middle, the ad machine:
// pale ice blue with red-orange details, hopper on top, chute, empty tray.
// Y-up, 1 unit = 1 cm. Floor at y = 0. Machine front faces +z.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, F, font } from '../lib.js';
import { envMap } from '../gl.js';

export const P = {
  pink: '#CFA2A0',      // dusty pink walls
  pinkDeep: '#BC8786',  // second wall tone (colour-blocking)
  burgundy: '#5B1526',
  orange: '#E4472A',
  ice: '#CFE2E9',
  iceDeep: '#A9C7D2',
  cream: '#F1E8DA',
  sphere: '#8F8D89',
};

export const ROOM = { x0: -380, x1: 380, z0: -320, z1: 330, h: 330 };
export const DOOR = { z: 110, w: 104, h: 216 }; // opening in the left wall
export const MACHINE = { x: 0, z: -70, w: 150, h: 170, d: 120, legs: 14 };
// Useful anchors (world space).
export const A = {
  chuteLip: new THREE.Vector3(0, 34, MACHINE.z + MACHINE.d / 2 + 92),
  tray: new THREE.Vector3(0, 0, MACHINE.z + MACHINE.d / 2 + 122),
  hopperTop: new THREE.Vector3(0, MACHINE.legs + MACHINE.h + 58, MACHINE.z),
  slot: new THREE.Vector3(42, MACHINE.legs + MACHINE.h, MACHINE.z),
};

const mat = {
  matte: (c, r = 0.9) => new THREE.MeshStandardMaterial({ color: new THREE.Color(c), roughness: r }),
  gloss: (c, r = 0.25) => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(c), roughness: r, clearcoat: 1, clearcoatRoughness: 0.08 }),
  plastic: (c, r = 0.45) => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(c), roughness: r, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
  emissive: (c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c), toneMapped: false }),
};
export { mat };

function mesh(geo, m, x = 0, y = 0, z = 0, parent) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  parent?.add(o);
  return o;
}
const rbox = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 4, r);

// ---------------------------------------------------------------------------
function buildShell(scene) {
  const { x0, x1, z0, z1, h } = ROOM;
  const W = x1 - x0, D = z1 - z0;

  // Floor: a mirror under a semi-transparent glossy burgundy lacquer.
  const mirror = new Reflector(new THREE.PlaneGeometry(W, D), {
    textureWidth: 1024, textureHeight: 1024, color: 0x3e3e3e, clipBias: 0.003,
  });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
  scene.add(mirror);
  const lacquer = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(P.burgundy), roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05,
    transparent: true, opacity: 0.86,
  }));
  lacquer.rotation.x = -Math.PI / 2;
  lacquer.position.set((x0 + x1) / 2, 0.25, (z0 + z1) / 2);
  lacquer.receiveShadow = true;
  scene.add(lacquer);

  // Walls, colour-blocked: back + right dusty pink, left a deeper rose; cream skirting.
  const wall = (w, hh, x, y, z, ry, c) => {
    const m = mesh(new THREE.PlaneGeometry(w, hh), mat.matte(c, 0.95), x, y, z, scene);
    m.rotation.y = ry; m.castShadow = false;
    return m;
  };
  wall(W, h, (x0 + x1) / 2, h / 2, z0, 0, P.pink);
  // Left wall, built around a real door opening.
  const dz0 = DOOR.z - DOOR.w / 2, dz1 = DOOR.z + DOOR.w / 2;
  wall(dz0 - z0, h, x0, h / 2, (z0 + dz0) / 2, Math.PI / 2, P.pinkDeep);
  wall(z1 - dz1, h, x0, h / 2, (dz1 + z1) / 2, Math.PI / 2, P.pinkDeep);
  wall(DOOR.w, h - DOOR.h, x0, DOOR.h + (h - DOOR.h) / 2, DOOR.z, Math.PI / 2, P.pinkDeep);
  wall(D, h, x1, h / 2, (z0 + z1) / 2, -Math.PI / 2, P.pink);
  wall(W, h, (x0 + x1) / 2, h / 2, z1, Math.PI, P.pink);
  const skirt = mat.matte(P.cream, 0.7);
  mesh(new THREE.BoxGeometry(W, 12, 2), skirt, (x0 + x1) / 2, 6, z0 + 1, scene);
  mesh(new THREE.BoxGeometry(2, 12, dz0 - z0), skirt, x0 + 1, 6, (z0 + dz0) / 2, scene);
  mesh(new THREE.BoxGeometry(2, 12, z1 - dz1), skirt, x0 + 1, 6, (dz1 + z1) / 2, scene);
  mesh(new THREE.BoxGeometry(2, 12, D), skirt, x1 - 1, 6, (z0 + z1) / 2, scene);
  // A horizontal burgundy band on the back wall: colour-blocking at eye level.
  mesh(new THREE.BoxGeometry(W, 26, 1.5), mat.matte(P.burgundy, 0.8), (x0 + x1) / 2, 236, z0 + 0.8, scene);

  // Ceiling + strip lights.
  const ceil = mesh(new THREE.PlaneGeometry(W, D), mat.matte(P.cream, 0.95), (x0 + x1) / 2, h, (z0 + z1) / 2, scene);
  ceil.rotation.x = Math.PI / 2; ceil.castShadow = false;
  const fixtures = [];
  for (const sx of [-170, 0, 170]) {
    fixtures.push(mesh(new THREE.BoxGeometry(22, 6, 380), mat.matte(P.cream, 0.6), sx, h - 3, 0, scene));
    const tube = new THREE.Mesh(new THREE.BoxGeometry(12, 2, 360), mat.emissive('#FFFBF2'));
    tube.position.set(sx, h - 7, 0);
    scene.add(tube);
    fixtures.push(tube);
  }

  // Door in the left wall: burgundy frame, cream leaf on a hinge, bright beyond.
  const door = new THREE.Group();
  const frameM = mat.matte(P.burgundy, 0.6);
  mesh(new THREE.BoxGeometry(14, DOOR.h + 8, 8), frameM, 0, (DOOR.h + 8) / 2, -DOOR.w / 2 - 4, door);
  mesh(new THREE.BoxGeometry(14, DOOR.h + 8, 8), frameM, 0, (DOOR.h + 8) / 2, DOOR.w / 2 + 4, door);
  mesh(new THREE.BoxGeometry(14, 8, DOOR.w + 16), frameM, 0, DOOR.h + 4, 0, door);
  const hinge = new THREE.Group(); // pivots at the back jamb, swings into the room
  hinge.position.set(4, 0, -DOOR.w / 2);
  const leaf = new THREE.Group();
  mesh(new THREE.BoxGeometry(5, DOOR.h - 2, DOOR.w - 2), mat.plastic(P.cream, 0.5), 0, (DOOR.h - 2) / 2, DOOR.w / 2, leaf);
  mesh(new THREE.BoxGeometry(4, 44, 34), mat.matte(P.iceDeep, 0.4), 3, 168, DOOR.w / 2, leaf);  // window panel
  mesh(new THREE.BoxGeometry(5, 5, 26), mat.gloss(P.orange), 6, 102, DOOR.w - 18, leaf);         // handle
  hinge.add(leaf);
  door.add(hinge);
  door.position.set(x0, 0, DOOR.z);
  scene.add(door);
  // Beyond the door: a bright, blown-out corridor.
  const beyond = new THREE.Mesh(new THREE.PlaneGeometry(600, 500), mat.emissive('#FFF7EC'));
  beyond.rotation.y = Math.PI / 2;
  beyond.position.set(x0 - 260, 200, DOOR.z);
  scene.add(beyond);
  const outFloor = new THREE.Mesh(new THREE.PlaneGeometry(260, 300), mat.matte('#E9DCCB', 0.6));
  outFloor.rotation.x = -Math.PI / 2;
  outFloor.position.set(x0 - 130, 0.1, DOOR.z);
  outFloor.receiveShadow = true;
  scene.add(outFloor);

  // Vents: slatted grilles high on the back wall.
  const vent = (x, y) => {
    const g = new THREE.Group();
    mesh(new THREE.BoxGeometry(84, 44, 3), mat.matte(P.cream, 0.6), 0, 0, 0, g);
    for (let i = -3; i <= 3; i++) mesh(new THREE.BoxGeometry(74, 3, 4), mat.matte('#D9CCB8', 0.6), 0, i * 5.5, 2, g);
    g.position.set(x, y, z0 + 2);
    scene.add(g);
  };
  vent(-210, 288); vent(210, 288);

  // Control panel on the right wall: cream console with small screens.
  const panel = new THREE.Group();
  mesh(rbox(10, 74, 120, 3), mat.plastic(P.cream, 0.5), 0, 0, 0, panel);
  const screens = [];
  for (let i = 0; i < 3; i++) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 96;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Mesh(new THREE.PlaneGeometry(30, 22), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    s.rotation.y = -Math.PI / 2;
    s.position.set(-5.2, 16, -38 + i * 38);
    panel.add(s);
    screens.push({ c, tex });
  }
  for (let i = 0; i < 6; i++) mesh(new THREE.CylinderGeometry(3, 3, 3, 24), mat.gloss(i % 3 === 0 ? P.orange : P.burgundy), -6, -16, -45 + i * 18, panel).rotation.z = Math.PI / 2;
  for (let i = 0; i < 4; i++) mesh(new THREE.BoxGeometry(4, 10, 3), mat.matte(P.iceDeep, 0.5), -6, -28, -30 + i * 20, panel);
  panel.position.set(x1 - 5, 128, 40);
  scene.add(panel);

  // Cables: from the machine's back, across the floor, up to the panel.
  const cables = [];
  const cable = (pts, r, c) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    cables.push(mesh(new THREE.TubeGeometry(curve, 120, r, 12, false), mat.plastic(c, 0.4), 0, 0, 0, scene));
  };
  cable([[40, 40, MACHINE.z - 60], [70, 3, MACHINE.z - 90], [200, 3, -150], [330, 3, -40], [372, 3, 20], [374, 60, 30], [374, 96, 32]], 3.2, P.orange);
  cable([[55, 30, MACHINE.z - 60], [100, 3, MACHINE.z - 110], [240, 3, -190], [340, 3, -90], [371, 3, 10], [372, 60, 50], [373, 95, 55]], 2.6, P.cream);
  cable([[-50, 30, MACHINE.z - 60], [-110, 3, MACHINE.z - 100], [-260, 3, -250], [-340, 3, -300], [-360, 40, -316]], 2.8, P.iceDeep);

  return { screens, door, hinge, panel, fixtures, ceil, cables, beyond, outFloor };
}

// ---------------------------------------------------------------------------
export function buildMachine(scene) {
  const { x, z, w, h, d, legs } = MACHINE;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);
  const ice = mat.plastic(P.ice, 0.38), iceDeep = mat.plastic(P.iceDeep, 0.4);
  const orange = mat.gloss(P.orange, 0.3);

  for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(new THREE.CylinderGeometry(5, 6, legs, 20), orange, sx * (w / 2 - 14), legs / 2, sz * (d / 2 - 14), g);
  const body = mesh(rbox(w, h, d, 12), ice, 0, legs + h / 2, 0, g);
  // Front details: a red-orange band, a recessed window, dials, lamp.
  mesh(rbox(w + 1, 12, d + 1, 5), orange, 0, legs + 40, 0, g);
  mesh(rbox(64, 40, 4, 5), iceDeep, -28, legs + 122, d / 2 + 0.5, g);
  for (let i = 0; i < 3; i++) {
    const knob = mesh(new THREE.CylinderGeometry(6, 6, 6, 28), orange, 34 + i * 0, legs + 140 - i * 22, d / 2 + 3, g);
    knob.rotation.x = Math.PI / 2;
    knob.position.x = 40;
  }
  const lamp = mesh(new THREE.SphereGeometry(7, 24, 16), mat.emissive('#FF6A4A'), w / 2 - 22, legs + h + 4, d / 2 - 22, g);
  // Side panels (both sides): recessed vent slats and a red-orange grab handle.
  for (const sx of [-1, 1]) {
    mesh(rbox(3, 84, 76, 4), iceDeep, sx * (w / 2 + 0.6), legs + 112, -4, g);
    for (let i = 0; i < 7; i++) mesh(new THREE.BoxGeometry(2, 3.2, 62), mat.matte('#7f9ea9', 0.5), sx * (w / 2 + 1.8), legs + 84 + i * 9, -4, g);
    mesh(rbox(4, 8, 40, 3), orange, sx * (w / 2 + 2.5), legs + 62, -4, g);
  }
  // Label plate (blank until line 5 needs it).
  const label = mesh(rbox(70, 22, 2, 3), mat.plastic(P.cream, 0.5), -28, legs + 82, d / 2 + 0.6, g);
  // Label face: a printed plate. Says what it is, no brand: "AI".
  const lc = document.createElement('canvas'); lc.width = 560; lc.height = 176;
  const lg = lc.getContext('2d');
  lg.fillStyle = P.cream; lg.fillRect(0, 0, 560, 176);
  lg.fillStyle = P.orange; lg.font = `400 132px "${F.sans}"`; lg.textBaseline = 'middle';
  lg.fillText('AI', 34, 96);
  lg.fillRect(250, 52, 270, 10); lg.fillRect(250, 82, 200, 10); lg.fillRect(250, 112, 236, 10);
  const lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace; lt.anisotropy = 8;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(66, 20.7), new THREE.MeshStandardMaterial({ map: lt, roughness: 0.5 }));
  face.position.set(-28, legs + 82, d / 2 + 1.7);
  g.add(face);
  // Status LEDs in the window: blink while running.
  const leds = [];
  for (let i = 0; i < 6; i++) {
    const led = new THREE.Mesh(new THREE.SphereGeometry(2.2, 12, 8), mat.emissive(i % 2 ? '#FF6A4A' : P.ice));
    led.position.set(-50 + i * 9, legs + 122, d / 2 + 3);
    g.add(led); leds.push(led);
  }

  // Receipt printer slot on the top front edge.
  // Receipt printer on the top right: a raised housing with a slot along z.
  mesh(rbox(20, 8, 72, 3), iceDeep, A.slot.x - x - 4, legs + h + 2, 0, g);
  mesh(new THREE.BoxGeometry(3, 2, 64), mat.matte('#22323a', 0.6), A.slot.x - x + 5, legs + h + 6.2, 0, g);

  // Hopper: an open square funnel with a red-orange rim.
  const hopper = new THREE.Mesh(new THREE.CylinderGeometry(66, 26, 58, 4, 1, true), new THREE.MeshPhysicalMaterial({ color: new THREE.Color(P.ice), roughness: 0.38, clearcoat: 0.4, side: THREE.DoubleSide }));
  hopper.rotation.y = Math.PI / 4;
  hopper.position.set(0, legs + h + 29, 0);
  hopper.castShadow = hopper.receiveShadow = true;
  g.add(hopper);
  const rimY = legs + h + 58;
  const half = 66 * Math.SQRT1_2;
  for (const [rx, rz, rw, rd] of [[0, half, half * 2 + 6, 6], [0, -half, half * 2 + 6, 6], [half, 0, 6, half * 2 + 6], [-half, 0, 6, half * 2 + 6]]) mesh(new THREE.BoxGeometry(rw, 5, rd), orange, rx, rimY, rz, g);

  // Output chute: a red-orange trough from a mouth in the front face down to the tray.
  const mouthY = legs + 70;
  mesh(rbox(56, 34, 6, 4), mat.matte('#2b3a42', 0.7), 0, mouthY, d / 2 + 0.5, g);
  const chute = new THREE.Group();
  const len = 108;
  mesh(new THREE.BoxGeometry(46, 2.5, len), orange, 0, 0, 0, chute);
  for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(2.5, 10, len), orange, s * 23, 5, 0, chute);
  const ang = Math.atan2(mouthY - 14 - A.chuteLip.y, 92);
  chute.rotation.x = ang;
  chute.position.set(0, (mouthY - 14 + A.chuteLip.y) / 2, d / 2 + 46);
  g.add(chute);
  // Tray at the end of the chute: empty.
  const tray = new THREE.Group();
  mesh(new THREE.BoxGeometry(76, 3, 58), mat.plastic(P.cream, 0.45), 0, 1.5, 0, tray);
  for (const [tx, tz, tw, td] of [[0, 29, 76, 3], [0, -29, 76, 3], [38, 0, 3, 58], [-38, 0, 3, 58]]) mesh(new THREE.BoxGeometry(tw, 12, td), mat.plastic(P.cream, 0.45), tx, 6, tz, tray);
  tray.position.set(A.tray.x, 0, A.tray.z);
  scene.add(tray);

  return { group: g, body, lamp, label, hopper, chute, tray, leds };
}

// ---------------------------------------------------------------------------
export function sphereMat() {
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(P.sphere), roughness: 0.88 });
}

// Glossy, colourful output (line 8 onward).
export function glossyShape(kind, color, s = 1) {
  const m = mat.gloss(color, 0.18);
  let geo;
  switch (kind) {
    case 'cube': geo = new RoundedBoxGeometry(20 * s, 20 * s, 20 * s, 5, 3 * s); break;
    case 'torus': geo = new THREE.TorusGeometry(10 * s, 4.2 * s, 24, 48); break;
    case 'cone': geo = new THREE.ConeGeometry(11 * s, 22 * s, 40); break;
    case 'capsule': geo = new THREE.CapsuleGeometry(7 * s, 12 * s, 12, 24); break;
    default: geo = new THREE.SphereGeometry(10.5 * s, 40, 28);
  }
  const o = new THREE.Mesh(geo, m);
  o.castShadow = o.receiveShadow = true;
  return o;
}

export function buildRoom({ keyI = 1.25, hemi = 0.4 } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(P.pink);
  scene.environment = envMap;
  scene.environmentIntensity = 0.3;

  // One clear light direction: a soft key from the upper left/front.
  const sun = new THREE.DirectionalLight(0xfff4ea, keyI);
  sun.position.set(-420, 620, 380);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -460, right: 460, top: 460, bottom: -460, near: 50, far: 2200 });
  sun.shadow.radius = 10; sun.shadow.blurSamples = 20;
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(0xfff1ec, 0x5b1526, hemi));
  // Strip-light glow from above (no shadows; the key owns the shadows).
  for (const sx of [-170, 0, 170]) {
    const l = new THREE.PointLight(0xfff6ea, 2600, 600, 1.4);
    l.position.set(sx, ROOM.h - 30, 0);
    scene.add(l);
  }

  const shell = buildShell(scene);
  const machine = buildMachine(scene);
  return { scene, sun, shell, machine };
}

// Scatter grey spheres on the floor in front of the machine (deterministic).
export function scatterSpheres(scene, n, seed, { area = [[-260, 260], [40, 300]], melted = 0, airborne = 0, geoFor } = {}) {
  const r = rng(seed);
  const m = sphereMat();
  const placed = [];
  const out = [];
  let tries = 0;
  while (out.length < n && tries++ < n * 40) {
    const x = area[0][0] + r() * (area[0][1] - area[0][0]);
    const z = area[1][0] + r() * (area[1][1] - area[1][0]);
    if (placed.some(([px, pz]) => Math.hypot(px - x, pz - z) < 21)) continue;
    // Keep clear of the tray and chute footprint.
    if (Math.abs(x - A.tray.x) < 48 && Math.abs(z - A.tray.z) < 40) continue;
    placed.push([x, z]);
    const melt = r() < melted ? 0.4 + r() * 0.5 : 0;
    const geo = melt && geoFor ? geoFor(melt, seed * 31 + out.length) : new THREE.SphereGeometry(10, 48, 32);
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, 10, z);
    o.rotation.y = r() * Math.PI * 2;
    o.castShadow = o.receiveShadow = true;
    scene.add(o);
    out.push(o);
  }
  for (let i = 0; i < airborne && i < out.length; i++) out[i].position.y = 22 + r() * 34;
  return out;
}

// Paint the control-panel screens (small bars/graphs, ice blue on deep).
export function paintScreens(shell, t) {
  shell.screens.forEach(({ c, tex }, i) => {
    const g = c.getContext('2d');
    g.fillStyle = '#20343c'; g.fillRect(0, 0, 128, 96);
    g.fillStyle = P.ice;
    if (i === 0) for (let b = 0; b < 8; b++) { const hh = 14 + 60 * Math.abs(Math.sin(t * 2 + b * 0.9)); g.fillRect(10 + b * 14, 86 - hh, 9, hh); }
    if (i === 1) { g.strokeStyle = P.ice; g.lineWidth = 3; g.beginPath(); for (let x = 0; x < 128; x += 4) g.lineTo(x, 48 + 26 * Math.sin(x * 0.09 + t * 3)); g.stroke(); }
    if (i === 2) { g.font = font(F.mono, 30, { weight: 700 }); g.fillStyle = '#FF6A4A'; g.fillText(String(Math.floor(400 + t * 37) % 1000).padStart(3, '0'), 18, 60); }
    tex.needsUpdate = true;
  });
}
