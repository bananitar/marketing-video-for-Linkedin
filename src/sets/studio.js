// The studio: an off-white cyclorama, one plinth. On the plinth: the inflated
// pink "taste." and the red-orange cube. Shared by line 7 (product orbit) and
// line 9 (security-camera view).
import { C, rng } from '../lib.js';
import { puffyGlyph, glossyPink } from '../gl.js';
import { THREE, makeSet, mats, heroCube, roundedBox, sphere } from './kit.js';

export const PLINTH = { w: 210, h: 70, d: 80 };
const CYC_Z = -320, CYC_R = 170;

function cycGeometry() {
  // Profile: floor running back, a soft cove, then the wall going up.
  const prof = [];
  for (let z = 900; z > CYC_Z; z -= 40) prof.push([0, z]);
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * (Math.PI / 2);
    prof.push([CYC_R - Math.cos(a) * CYC_R, CYC_Z - Math.sin(a) * CYC_R]);
  }
  for (let y = CYC_R + 40; y <= 1600; y += 80) prof.push([y, CYC_Z - CYC_R]);
  const XS = 40, X0 = -1800, X1 = 1800;
  const pos = [], idx = [];
  prof.forEach(([y, z]) => { for (let i = 0; i <= XS; i++) pos.push(X0 + (X1 - X0) * (i / XS), y, z); });
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < XS; i++) {
    const a = j * (XS + 1) + i, b = a + 1, c = a + XS + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildStudio({ strays = false } = {}) {
  const set = makeSet({ bg: '#EEEAE3', fov: 30, key: [-0.75, 1, -0.25], keyI: 1.6, soft: 14, shadowBox: 420, hemiI: 0.42 });
  const { scene } = set;
  const cyc = new THREE.Mesh(cycGeometry(), mats.matte(C.white, 0.96));
  cyc.receiveShadow = true;
  scene.add(cyc);

  // A plain side wall: with the cyc it makes a corner the security camera can read.
  const side = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1600), mats.matte('#E4E0D8', 0.96));
  side.rotation.y = -Math.PI / 2;
  side.position.set(560, 800, 150);
  side.receiveShadow = true;
  scene.add(side);

  // Floor tape marks: where the plinth goes, and a spare X.
  const tape = mats.matte('#1a1918', 0.8);
  const strip = (w, d, x, z, ry = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), tape);
    m.position.set(x, 0.15, z); m.rotation.y = ry; m.receiveShadow = true;
    scene.add(m);
  };
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const cx = sx * (PLINTH.w / 2 + 14), cz = sz * (PLINTH.d / 2 + 14);
    strip(26, 3.2, cx - sx * 11, cz);
    strip(3.2, 26, cx, cz - sz * 11);
  }
  strip(34, 3.2, 230, 170, Math.PI / 4);
  strip(34, 3.2, 230, 170, -Math.PI / 4);

  // Plinth.
  const plinth = roundedBox(PLINTH.w, PLINTH.h, PLINTH.d, 2.5, new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#141312'), roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25 }));
  plinth.position.set(0, PLINTH.h / 2, 0);
  scene.add(plinth);

  // A softbox on a stand, off to the side: the studio's only furniture.
  const stand = new THREE.Group();
  const metal = mats.metal('#2a2a2a', 0.45);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 210, 16), metal);
  pole.position.y = 105;
  stand.add(pole);
  for (let i = 0; i < 3; i++) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 70, 12), metal);
    const a = (i / 3) * Math.PI * 2;
    leg.position.set(Math.cos(a) * 22, 18, Math.sin(a) * 22);
    leg.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
    stand.add(leg);
  }
  const box = roundedBox(90, 90, 40, 4, mats.matte('#1c1b1a', 0.6));
  box.position.y = 230;
  box.rotation.x = 0.35;
  const diff = new THREE.Mesh(new THREE.PlaneGeometry(82, 82), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
  diff.position.set(0, 230 - 7, 20.5);
  diff.rotation.x = 0.35;
  stand.add(box, diff);
  stand.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  stand.position.set(-250, 0, -190);
  stand.rotation.y = 0.55;
  scene.add(stand);
  set.stand = stand;

  // Inflated "taste." on the plinth, then the cube after the full stop.
  const word = new THREE.Group();
  const mat = glossyPink();
  mat.shadowSide = THREE.DoubleSide;
  const jit = [
    { y: 3, rz: 0.08, ry: -0.18 },
    { y: -2, rz: -0.06, ry: 0.12 },
    { y: 2, rz: 0.07, ry: -0.08 },
    { y: -3, rz: -0.1, ry: 0.15 },
    { y: 1, rz: 0.05, ry: -0.12 },
    { y: 0, rz: 0, ry: 0 },
  ];
  const letters = [];
  let x = 0;
  for (let i = 0; i < 6; i++) {
    const { geo, advance } = puffyGlyph('taste.'[i], 380, { swell: 0.022, depth: 0.75, step: 1 });
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    const pv = new THREE.Group();
    pv.add(m);
    pv.position.set(x, jit[i].y, 0);
    pv.rotation.set(0, jit[i].ry, jit[i].rz);
    pv.userData = { ...jit[i], i };
    word.add(pv);
    letters.push(pv);
    x += advance * 0.95;
  }
  const S = 0.155; // px -> cm
  word.scale.setScalar(S);
  const wordW = x * S;
  const cubeSize = 30, gap = 12;
  const total = wordW + gap + cubeSize;
  word.position.set(-total / 2, PLINTH.h + 0.5, 4);
  scene.add(word);
  const cube = heroCube(cubeSize);
  cube.position.set(-total / 2 + wordW + gap + cubeSize / 2, PLINTH.h + cubeSize / 2 + 0.2, 6);
  cube.rotation.y = -0.18;
  scene.add(cube);

  if (strays) {
    const r = rng(90);
    const spots = [[-170, -60], [150, -120], [250, -10], [300, 60], [-40, -250], [380, 210]];
    spots.forEach(([sx, sz], i) => {
      const m = sphere(10, { melt: i % 3 === 1 ? 0.6 : 0, seed: 900 + i });
      m.position.set(sx + (r() - 0.5) * 20, 10, sz + (r() - 0.5) * 20);
      m.rotation.y = r() * 6;
      scene.add(m);
    });
  }
  return { ...set, word, letters, cube, plinth, stand };
}
