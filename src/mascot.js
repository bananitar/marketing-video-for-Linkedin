// The "AI ad mascot": a glossy toy-like blob that gains the generator's defects
// as the script names them — a six-fingered glove, dead eyes, a speaker mouth.
// Non-human: a soft product-style object. Units: cm, origin at its feet.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const gloss = (c, r = 0.22) => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(c), roughness: r, clearcoat: 1, clearcoatRoughness: 0.08 });

export function buildMascot({ body = '#F1E8DA', accent = '#3A57C9' } = {}) {
  const g = new THREE.Group();
  const shadowed = (m) => { m.castShadow = m.receiveShadow = true; return m; };

  // Body: a soft egg.
  const bodyGeo = new THREE.SphereGeometry(40, 96, 64);
  bodyGeo.scale(1, 1.18, 0.95);
  const bodyM = shadowed(new THREE.Mesh(bodyGeo, gloss(body, 0.25)));
  bodyM.position.y = 47;
  g.add(bodyM);
  // A cobalt band and two stubby feet, like a toy.
  const band = shadowed(new THREE.Mesh(new THREE.TorusGeometry(38.5, 3.2, 24, 96), gloss(accent, 0.2)));
  band.rotation.x = Math.PI / 2; band.position.y = 30; band.scale.set(1, 0.95, 1);
  g.add(band);
  for (const s of [-1, 1]) {
    const foot = shadowed(new THREE.Mesh(new THREE.SphereGeometry(11, 48, 32), gloss(accent, 0.2)));
    foot.scale.set(1, 0.55, 1.4); foot.position.set(s * 16, 5, 6);
    g.add(foot);
  }

  // Eyes: glossy, then dead (flat grey, pupils drifting apart).
  const eyes = new THREE.Group(); eyes.position.set(0, 66, 30);
  const sclera = gloss('#FFFFFF', 0.08);
  const pupils = [];
  for (const s of [-1, 1]) {
    const e = shadowed(new THREE.Mesh(new THREE.SphereGeometry(9.5, 48, 32), sclera));
    e.position.set(s * 13, 0, 0); e.scale.set(1, 1.15, 0.6);
    const p = new THREE.Mesh(new THREE.SphereGeometry(4.2, 32, 24), gloss('#1E1A1C', 0.05));
    p.position.set(s * 13, 0, 5.2); p.scale.set(1, 1.1, 0.4);
    eyes.add(e, p); pupils.push(p);
  }
  g.add(eyes);
  eyes.userData = { sclera, pupils };

  // Mouth: a speaker grille.
  const mouth = new THREE.Group(); mouth.position.set(0, 46, 36.5);
  const plate = shadowed(new THREE.Mesh(new RoundedBoxGeometry(30, 12, 3, 4, 1.5), gloss('#2A2830', 0.35)));
  mouth.add(plate);
  const holeM = new THREE.MeshStandardMaterial({ color: '#0d0c10', roughness: 0.9 });
  for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1, 12), holeM);
    h.rotation.x = Math.PI / 2; h.position.set(-11 + i * 3.15, -3 + j * 3, 1.6);
    mouth.add(h);
  }
  mouth.rotation.x = -0.2;
  g.add(mouth);

  // Arm + six-fingered glove, waving from the right side.
  const arm = new THREE.Group(); arm.position.set(36, 50, 4);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(14, 6, 2), new THREE.Vector3(24, 22, 4)]);
  arm.add(shadowed(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 4, 16), gloss(body, 0.25))));
  const glove = new THREE.Group(); glove.position.set(24, 24, 4);
  const white = gloss('#FFFFFF', 0.3);
  const palm = shadowed(new THREE.Mesh(new THREE.SphereGeometry(9, 40, 28), white)); palm.scale.set(1.15, 1, 0.6);
  glove.add(palm);
  const cuff = shadowed(new THREE.Mesh(new THREE.TorusGeometry(7, 2.6, 16, 40), white));
  cuff.rotation.x = Math.PI / 2 - 0.3; cuff.position.set(-3, -8, 0); glove.add(cuff);
  const fingers = [];
  for (let i = 0; i < 6; i++) {
    const a = -0.95 + i * 0.38; // fanned: one too many
    const f = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(2.6, 9 - Math.abs(i - 2.5) * 0.8, 8, 16), white));
    f.position.set(Math.sin(a) * 11, Math.cos(a) * 11 + 1, 0);
    f.rotation.z = -a;
    glove.add(f); fingers.push(f);
  }
  glove.rotation.z = -0.25;
  arm.add(glove);
  g.add(arm);

  return { group: g, body: bodyM, eyes, mouth, arm, glove, fingers };
}

// Pop-in helper: elastic scale from 0 at time `at`.
export function popScale(t, at, dur = 0.45) {
  const k = (t - at) / dur;
  if (k <= 0) return 1e-4;
  if (k >= 1) return 1;
  return Math.pow(2, -10 * k) * Math.sin((k * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
}

// Dead eyes: lerp the sclera to flat grey and let the pupils drift apart.
export function setDead(m, d) {
  const { sclera, pupils } = m.eyes.userData;
  sclera.color.setRGB(1 - 0.45 * d, 1 - 0.45 * d, 1 - 0.43 * d);
  sclera.roughness = 0.08 + 0.85 * d; sclera.clearcoat = 1 - d;
  pupils[0].position.x = -13 - 3.5 * d; pupils[0].position.y = 2 * d;
  pupils[1].position.x = 13 + 3 * d; pupils[1].position.y = -2.5 * d;
  pupils.forEach((p) => { p.material.roughness = 0.05 + 0.9 * d; p.scale.setScalar(1 - 0.35 * d); p.scale.z = 0.4; });
}
