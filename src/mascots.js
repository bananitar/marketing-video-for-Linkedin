// Three mascot options for line 3, each built as a designer toy and mounted on a
// turntable. Every option exposes the same defect parts: eyes (can go dead),
// a six-fingered glove, and a speaker mouth.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { envMap } from './gl.js';
export const COBALT = '#2F49B0';

const gloss = (c, r = 0.22, cc = 1) => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(c), roughness: r, clearcoat: cc, clearcoatRoughness: 0.08 });
const sh = (m) => { m.castShadow = m.receiveShadow = true; return m; };
const ORANGE = '#E4472A', CREAM = '#F1E8DA', ICE = '#CFE2E9', NAVY = '#1C2A66', GOLD = '#D9B46A';

// ---------- shared parts ----------
function eyes(r = 9) {
  const g = new THREE.Group(), sclera = gloss('#FFFFFF', 0.06), pupils = [];
  for (const s of [-1, 1]) {
    const e = sh(new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), sclera));
    e.position.x = s * r * 1.35; e.scale.set(1, 1.12, 0.55);
    const p = new THREE.Mesh(new THREE.SphereGeometry(r * 0.45, 32, 24), gloss('#16141A', 0.04));
    p.position.set(s * r * 1.35, 0, r * 0.52); p.scale.set(1, 1.1, 0.35);
    g.add(e, p); pupils.push(p);
  }
  g.userData = { sclera, pupils, r };
  return g;
}
function speaker(w = 26, h = 10) {
  const g = new THREE.Group();
  g.add(sh(new THREE.Mesh(new RoundedBoxGeometry(w, h, 2.4, 4, Math.min(w, h) * 0.45), gloss('#23212A', 0.35))));
  const holeM = new THREE.MeshStandardMaterial({ color: '#09080c', roughness: 0.9 });
  const cols = Math.round(w / 3.2), rows = Math.max(2, Math.round(h / 3.4));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const hm = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1, 10), holeM);
    hm.rotation.x = Math.PI / 2; hm.position.set(-w / 2 + 2.4 + i * ((w - 4.8) / (cols - 1)), -h / 2 + 2.2 + j * ((h - 4.4) / (rows - 1)), 1.3);
    g.add(hm);
  }
  return g;
}
function glove(scale = 1, color = '#FFFFFF') {
  const g = new THREE.Group(), m = gloss(color, 0.3);
  const palm = sh(new THREE.Mesh(new THREE.SphereGeometry(8, 40, 28), m)); palm.scale.set(1.15, 1, 0.6); g.add(palm);
  const cuff = sh(new THREE.Mesh(new THREE.TorusGeometry(6.2, 2.3, 16, 40), m)); cuff.rotation.x = Math.PI / 2 - 0.3; cuff.position.set(-2.5, -7.5, 0); g.add(cuff);
  const fingers = [];
  for (let i = 0; i < 6; i++) {
    const a = -0.95 + i * 0.38;
    const f = sh(new THREE.Mesh(new THREE.CapsuleGeometry(2.3, 8 - Math.abs(i - 2.5) * 0.7, 8, 16), m));
    f.position.set(Math.sin(a) * 9.8, Math.cos(a) * 9.8 + 1, 0); f.rotation.z = -a;
    g.add(f); fingers.push(f);
  }
  g.scale.setScalar(scale);
  g.userData.fingers = fingers;
  return g;
}
function arm(from, to, color, r = 3.2) {
  const mid = from.clone().lerp(to, 0.5).add(new THREE.Vector3(0, -4, 2));
  return sh(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([from, mid, to]), 32, r, 16), gloss(color, 0.25)));
}

// ---------- the turntable ----------
export function turntable() {
  const g = new THREE.Group();
  const base = sh(new THREE.Mesh(new THREE.CylinderGeometry(64, 66, 10, 128), gloss(CREAM, 0.3, 0.6)));
  base.position.y = 5; g.add(base);
  const ring = sh(new THREE.Mesh(new THREE.TorusGeometry(65, 1.6, 16, 160), gloss(ORANGE, 0.2)));
  ring.rotation.x = Math.PI / 2; ring.position.y = 7; g.add(ring);
  // ridged edge so the rotation reads
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const rib = sh(new THREE.Mesh(new THREE.BoxGeometry(1.4, 5, 3), gloss(CREAM, 0.4, 0.4)));
    rib.position.set(Math.cos(a) * 65.6, 3, Math.sin(a) * 65.6); rib.rotation.y = -a;
    g.add(rib);
  }
  const top = new THREE.Group(); top.position.y = 10; g.add(top);
  return { group: g, top };
}

// ---------- A. Keycap ----------
export function keycap() {
  const g = new THREE.Group();
  const body = sh(new THREE.Mesh(new RoundedBoxGeometry(76, 64, 70, 8, 16), gloss(CREAM, 0.18)));
  body.position.y = 38; g.add(body);
  // keycap top: a slightly smaller, dished cap in ice blue
  const cap = sh(new THREE.Mesh(new RoundedBoxGeometry(60, 10, 54, 6, 5), gloss(ICE, 0.15)));
  cap.position.y = 72; g.add(cap);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(80, 64, 24, 0, Math.PI * 2, 0, 0.32), gloss('#BED6DF', 0.15));
  dish.rotation.x = Math.PI; dish.position.y = 154; dish.scale.set(0.42, 1, 0.38); g.add(dish);
  // a stem and stubby feet in orange
  for (const s of [-1, 1]) {
    const foot = sh(new THREE.Mesh(new RoundedBoxGeometry(22, 10, 26, 4, 4.5), gloss(ORANGE, 0.2)));
    foot.position.set(s * 20, 5, 6); g.add(foot);
  }
  const e = eyes(9); e.position.set(0, 46, 35.6); g.add(e);
  const m = speaker(26, 9); m.position.set(0, 27, 35.6); g.add(m);
  const a = arm(new THREE.Vector3(36, 36, 0), new THREE.Vector3(56, 56, 6), CREAM);
  const gl = glove(1); gl.position.set(57, 62, 6); gl.rotation.z = -0.25;
  g.add(a, gl);
  return { group: g, eyes: e, mouth: m, glove: gl, arm: a, name: 'Keycap' };
}

// ---------- B. Gumball ----------
export function gumball() {
  const g = new THREE.Group();
  // base: an orange capsule machine body with a gold coin plate
  const base = sh(new THREE.Mesh(new RoundedBoxGeometry(62, 46, 56, 6, 10), gloss(ORANGE, 0.22)));
  base.position.y = 26; g.add(base);
  const plate = sh(new THREE.Mesh(new RoundedBoxGeometry(30, 16, 3, 4, 3), new THREE.MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.25 })));
  plate.position.set(0, 30, 28.5); g.add(plate);
  const collar = sh(new THREE.Mesh(new THREE.CylinderGeometry(30, 32, 6, 64), new THREE.MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.25 })));
  collar.position.y = 52; g.add(collar);
  // the glass dome head with candy inside
  const dome = new THREE.Mesh(new THREE.SphereGeometry(36, 64, 48), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, thickness: 2, roughness: 0.02, ior: 1.45, clearcoat: 1, transparent: true, opacity: 1 }));
  dome.position.y = 86; g.add(dome);
  const cols = [ICE, CREAM, ORANGE, NAVY, '#8F8D89'];
  let k = 0;
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996, r = 24 * Math.sqrt((i + 0.5) / 26);
    const b = sh(new THREE.Mesh(new THREE.SphereGeometry(5.5, 24, 16), gloss(cols[k++ % cols.length], 0.2)));
    b.position.set(Math.cos(a) * r, 60 + 4 + (i % 3) * 5.5 + (i / 26) * 6, Math.sin(a) * r);
    if (b.position.z > 10) continue; // keep the face clear
    g.add(b);
  }
  const lid = sh(new THREE.Mesh(new THREE.SphereGeometry(9, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), gloss(ORANGE, 0.2)));
  lid.position.y = 120; g.add(lid);
  // the face floats inside the glass
  const e = eyes(8.5); e.position.set(0, 90, 22); g.add(e);
  const m = speaker(24, 9); m.position.set(0, 14, 28.5); g.add(m);
  // the glove comes out of the coin-return flap
  const a = arm(new THREE.Vector3(30, 22, 4), new THREE.Vector3(52, 40, 8), ORANGE);
  const gl = glove(1); gl.position.set(54, 46, 8); gl.rotation.z = -0.3;
  g.add(a, gl);
  return { group: g, eyes: e, mouth: m, glove: gl, arm: a, name: 'Gumball' };
}

// ---------- C. Tube ----------
export function tube() {
  const g = new THREE.Group();
  // a squeeze tube standing on its cap: round at the bottom, crimped flat at the top
  const H = 104, R = 27;
  const geo = new THREE.CylinderGeometry(R, R, H, 96, 48, false);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), v = (y + H / 2) / H; // 0 bottom .. 1 top
    const flat = Math.pow(v, 1.6);
    p.setX(i, p.getX(i) * (1 + 0.32 * flat));
    p.setZ(i, p.getZ(i) * (1 - 0.92 * flat));
  }
  geo.computeVertexNormals();
  const body = sh(new THREE.Mesh(geo, gloss(ICE, 0.16)));
  body.position.y = 18 + H / 2; g.add(body);
  const crimp = sh(new THREE.Mesh(new RoundedBoxGeometry(R * 2 * 1.34, 7, 5, 3, 2), gloss(ICE, 0.25)));
  crimp.position.y = 18 + H + 2; g.add(crimp);
  for (let i = 0; i < 9; i++) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.8, 5.2, 5.4), gloss('#B3CDD8', 0.3));
    l.position.set(-28 + i * 7, 18 + H + 2, 0); g.add(l);
  }
  // ribbed cap at the bottom
  const cap = sh(new THREE.Mesh(new THREE.CylinderGeometry(20, 22, 18, 48), gloss(ORANGE, 0.2)));
  cap.position.y = 9; g.add(cap);
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2, rib = sh(new THREE.Mesh(new THREE.BoxGeometry(1.2, 16, 1.4), gloss(ORANGE, 0.3)));
    rib.position.set(Math.cos(a) * 21.3, 9, Math.sin(a) * 21.3); rib.rotation.y = -a; g.add(rib);
  }
  // a printed label band
  const e = eyes(8.5); e.position.set(0, 82, 22); g.add(e);
  const m = speaker(24, 9); m.position.set(0, 60, 25); m.rotation.x = -0.12; g.add(m);
  const a = arm(new THREE.Vector3(26, 56, 0), new THREE.Vector3(48, 76, 6), ICE);
  const gl = glove(1); gl.position.set(50, 82, 6); gl.rotation.z = -0.25;
  g.add(a, gl);
  return { group: g, eyes: e, mouth: m, glove: gl, arm: a, name: 'Tube' };
}

export function setDead(eyesGroup, d) {
  const { sclera, pupils, r } = eyesGroup.userData;
  sclera.color.setRGB(1 - 0.42 * d, 1 - 0.42 * d, 1 - 0.4 * d);
  sclera.roughness = 0.06 + 0.85 * d; sclera.clearcoat = 1 - d;
  pupils[0].position.x = -r * 1.35 - r * 0.35 * d; pupils[0].position.y = r * 0.22 * d;
  pupils[1].position.x = r * 1.35 + r * 0.3 * d; pupils[1].position.y = -r * 0.28 * d;
  pupils.forEach((pp) => { pp.material.roughness = 0.04 + 0.9 * d; pp.scale.set(1 - 0.35 * d, 1.1 * (1 - 0.35 * d), 0.35); });
}

// Cobalt studio: a seamless cyclorama, soft key, cool rim.
export function studio() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COBALT);
  scene.environment = envMap; scene.environmentIntensity = 0.7;
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(COBALT), roughness: 0.92 });
  // cyclorama: floor, a soft cove, back wall
  const prof = [];
  for (let z = 600; z > -120; z -= 30) prof.push([0, z]);
  for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI / 2; prof.push([140 - Math.cos(a) * 140, -120 - Math.sin(a) * 140]); }
  for (let y = 180; y <= 900; y += 60) prof.push([y, -260]);
  const XS = 24, pos = [], idx = [];
  prof.forEach(([y, z]) => { for (let i = 0; i <= XS; i++) pos.push(-900 + 1800 * (i / XS), y, z); });
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < XS; i++) { const a = j * (XS + 1) + i; idx.push(a, a + XS + 1, a + 1, a + 1, a + XS + 1, a + XS + 2); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const cyc = new THREE.Mesh(geo, m); cyc.receiveShadow = true; scene.add(cyc);
  const key = new THREE.DirectionalLight(0xfff4ea, 2.3);
  key.position.set(-260, 420, 300); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -250, right: 250, top: 250, bottom: -250, near: 50, far: 1500 });
  key.shadow.radius = 14; key.shadow.blurSamples = 24; key.shadow.bias = -0.0004;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xcfe2ff, 1.4); rim.position.set(300, 200, -300); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x1c2a66, 0.6));
  return scene;
}

