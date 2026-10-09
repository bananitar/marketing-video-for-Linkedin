// Shared kit for the physical sets (factory, corridor, studio).
// World is Y-up, 1 unit = 1 cm. Typography lives on planes that are pinned to
// screen positions at a chosen depth: exact 2D layout, real 3D depth (they cast
// shadows onto the set and take depth of field).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { W, H, C, rng, makeNoise } from '../lib.js';
import { envMap } from '../gl.js';
import { stampArt } from '../stamp.js';

export { THREE };

export function makeSet({ bg = C.grey, fov = 35, key = [-0.6, 1, 0.5], keyI = 2.2, soft = 12, shadowBox = 400, hemiI = 0.35 } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(bg);
  scene.environment = envMap;
  scene.environmentIntensity = 0.4;
  const cam = new THREE.PerspectiveCamera(fov, W / H, 5, 20000);

  // One key light, from the upper left, soft shadows. Everything else is fill.
  const sun = new THREE.DirectionalLight(0xffffff, keyI);
  sun.position.set(...key).normalize().multiplyScalar(1500);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -shadowBox, right: shadowBox, top: shadowBox, bottom: -shadowBox, near: 100, far: 4000 });
  sun.shadow.radius = soft;
  sun.shadow.blurSamples = 20;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8680, hemiI);
  scene.add(hemi);
  sun.visible = keyI > 0;
  return { scene, cam, sun, hemi };
}

export function aimShadowAt(sun, target) {
  const d = sun.position.clone().sub(sun.target.position);
  sun.target.position.copy(target);
  sun.position.copy(target).add(d);
}

// ---------- materials ----------
export const mats = {
  sphere: () => new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#8F8D89'), roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.3 }),
  cube: () => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(C.orange), roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 }),
  matte: (color, rough = 0.9) => new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: rough }),
  metal: (color = '#cfcfcf', rough = 0.3) => new THREE.MeshStandardMaterial({ color: new THREE.Color(color), metalness: 1, roughness: rough }),
};

export function heroCube(size = 22) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(size, size, size, 6, size * 0.12), mats.cube());
  m.castShadow = m.receiveShadow = true;
  return m;
}

export function roundedBox(w, h, d, r, mat) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// A sphere that has gone wrong: sags, bulges, drips and lumps.
// amount 0 = perfect sphere, 1 = badly melted.
const meltCache = new Map();
export function meltedGeometry(r, seed, amount) {
  const key = `${r}|${seed}|${amount}`;
  if (meltCache.has(key)) return meltCache.get(key);
  const geo = new THREE.SphereGeometry(r, 72, 54);
  const p = geo.attributes.position;
  const n = makeNoise(seed);
  const rr = rng(seed);
  const drips = Array.from({ length: 2 + Math.floor(rr() * 3) }, () => ({ a: rr() * Math.PI * 2, w: 0.25 + rr() * 0.3, l: 0.4 + rr() * 0.9 }));
  const lean = (rr() - 0.5) * 0.8;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const ny = v.y / r; // -1 bottom .. 1 top
    const ang = Math.atan2(v.z, v.x);
    // Gravity: top sinks, bottom spreads into a puddle.
    const sink = amount * 0.5 * Math.pow((ny + 1) * 0.5, 1.4);
    const spread = 1 + amount * 0.75 * Math.pow(Math.max(0, -ny + 0.35) / 1.35, 1.5);
    const lump = 1 + amount * 0.14 * (n(v.x / r * 1.1 + 5, v.y / r * 1.1 + v.z / r * 0.9, 1) - 0.5) * 2;
    let x = v.x * spread * lump, z = v.z * spread * lump;
    let y = v.y * lump - sink * r;
    // Drips run down one side.
    for (const d of drips) {
      let da = Math.abs(((ang - d.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (da < d.w && ny < 0.5 && ny > -0.6) {
        const k = Math.pow(1 - da / d.w, 2) * amount;
        x *= 1 + 0.12 * k; z *= 1 + 0.12 * k;
        y -= k * d.l * r * 0.5 * (0.5 - ny);
      }
    }
    x += lean * amount * (ny + 1) * r * 0.25;
    // Never below the floor of the sphere's footprint.
    y = Math.max(y, -r * (1 - amount * 0.05));
    p.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  meltCache.set(key, geo);
  return geo;
}

export function sphere(r, { melt = 0, seed = 1, mat } = {}) {
  const geo = melt > 0 ? meltedGeometry(r, seed, melt) : (meltCache.get(`ball${r}`) || meltCache.set(`ball${r}`, new THREE.SphereGeometry(r, 64, 48)).get(`ball${r}`));
  const m = new THREE.Mesh(geo, mat || sharedSphereMat());
  m.castShadow = m.receiveShadow = true;
  return m;
}
let _sm;
const sharedSphereMat = () => (_sm ||= mats.sphere());

// The APPROVED mark, printed onto an object's top surface: the object's own
// geometry is shrink-wrapped and given a planar top-down UV, so the ink follows
// the curve of a sphere (or a melted one) instead of floating on a card.
let decalTex;
export function approvedDecal(target, width, angle = 0) {
  if (!decalTex) {
    decalTex = new THREE.CanvasTexture(stampArt());
    decalTex.colorSpace = THREE.SRGBColorSpace;
    decalTex.anisotropy = 8;
    decalTex.wrapS = decalTex.wrapT = THREE.ClampToEdgeWrapping;
  }
  const art = stampArt();
  const h = width * (art.height / art.width);
  const geo = target.geometry.clone();
  const p = geo.attributes.position, n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  const ca = Math.cos(angle), sa = Math.sin(angle);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const rx = x * ca - z * sa, rz = x * sa + z * ca;
    // Only the upward-facing skin takes ink; everything else maps off-texture.
    const up = n.getY(i) > 0.15;
    uv[i * 2] = up ? 0.5 + rx / width : -1;
    uv[i * 2 + 1] = up ? 0.5 - rz / h : -1;
    p.setXYZ(i, x + n.getX(i) * 0.12, p.getY(i) + n.getY(i) * 0.12, z + n.getZ(i) * 0.12);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    map: decalTex, transparent: true, roughness: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
  }));
  return m;
}

// ---------- screen-pinned type ----------
// mesh geometry is in px; place its top-left px corner at (x, y) on screen,
// `dist` units in front of the camera, facing the lens.
export function pinToScreen(mesh, cam, x, y, dist) {
  cam.updateMatrixWorld();
  const wpp = (2 * dist * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))) / H;
  const { width, height } = mesh.geometry.parameters;
  const cx = x + width / 2, cy = y + height / 2;
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
  mesh.position.copy(cam.position)
    .addScaledVector(fwd, dist)
    .addScaledVector(right, (cx - W / 2) * wpp)
    .addScaledVector(up, (H / 2 - cy) * wpp);
  mesh.quaternion.copy(cam.quaternion);
  mesh.scale.setScalar(wpp);
  return mesh;
}

// Project a world point to frame px.
export function toScreen(cam, v) {
  const p = v.clone().project(cam);
  return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H];
}

// Pose for a flat object that should cover a px rectangle on screen at `dist`.
export function screenPose(cam, x, y, w, h, dist) {
  cam.updateMatrixWorld();
  const wpp = (2 * dist * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))) / H;
  const cx = x + w / 2, cy = y + h / 2;
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
  const position = cam.position.clone().addScaledVector(fwd, dist)
    .addScaledVector(right, (cx - W / 2) * wpp).addScaledVector(up, (H / 2 - cy) * wpp);
  return { position, quaternion: cam.quaternion.clone(), wpp, w: w * wpp, h: h * wpp, up, right };
}
