// Render styles for the same room: swap every material in the scene so one set
// can be shown as toon, clay, blueprint, pixel art or chrome.
import * as THREE from 'three';
import { makeNoise } from '../lib.js';
import { P } from './room.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { SS } from '../gl.js';

const isPlane = (g) => g.type === 'PlaneGeometry';

function eachMesh(scene, fn) {
  const list = [];
  scene.traverse((o) => { if (o.isMesh) list.push(o); });
  list.forEach(fn);
}
const colorOf = (m) => (m.material && m.material.color ? m.material.color.clone() : new THREE.Color('#888'));
const hideReflector = (scene) => eachMesh(scene, (o) => { if (o.isReflector || o.material?.uniforms?.tDiffuse) o.visible = false; });

// ---------- toon: 3-step cel shading + ink outlines ----------
let grad;
function toonGrad() {
  if (grad) return grad;
  grad = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 255, 255, 255, 255]), 2, 1);
  grad.minFilter = grad.magFilter = THREE.NearestFilter;
  grad.needsUpdate = true;
  return grad;
}
const outlineMat = new THREE.ShaderMaterial({
  uniforms: { color: { value: new THREE.Color('#2a0a12') }, thick: { value: 2.6 } },
  vertexShader: `uniform float thick;
    void main() {
      vec3 p = position + normal * thick;
      #ifdef USE_INSTANCING
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
      #else
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      #endif
    }`,
  fragmentShader: `uniform vec3 color; void main() { gl_FragColor = vec4(color, 1.0); }`,
  side: THREE.BackSide,
});

function toon(scene) {
  hideReflector(scene);
  scene.environmentIntensity = 0;
  eachMesh(scene, (o) => {
    if (!o.visible) return;
    const c = colorOf(o);
    const emissive = o.material.isMeshBasicMaterial;
    if (!emissive) o.material = new THREE.MeshToonMaterial({ color: c, gradientMap: toonGrad(), map: o.material.map || null, transparent: false });
    if (!isPlane(o.geometry) && o.geometry.attributes.normal) {
      const ol = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, outlineMat, o.count) : new THREE.Mesh(o.geometry, outlineMat);
      if (o.isInstancedMesh) ol.instanceMatrix = o.instanceMatrix;
      o.add(ol);
    }
  });
}

// ---------- clay: soft matte, pastel, thumbprint bump ----------
let clayNormal;
function clayMap() {
  if (clayNormal) return clayNormal;
  const n = makeNoise(17), S = 256;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), id = g.createImageData(S, S);
  const h = (x, y) => n(x / 14, y / 14, 3) + 0.25 * Math.sin((x * 0.6 + y * 0.35) + n(x / 40, y / 40) * 8);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = h(x + 1, y) - h(x - 1, y), dy = h(x, y + 1) - h(x, y - 1);
    const i = (y * S + x) * 4;
    id.data[i] = 128 + dx * 160; id.data[i + 1] = 128 + dy * 160; id.data[i + 2] = 255; id.data[i + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  clayNormal = new THREE.CanvasTexture(c);
  clayNormal.wrapS = clayNormal.wrapT = THREE.RepeatWrapping;
  return clayNormal;
}
function clay(scene) {
  hideReflector(scene);
  eachMesh(scene, (o) => {
    if (!o.visible || o.material.isMeshBasicMaterial) return;
    const c = colorOf(o).lerp(new THREE.Color('#F1E8DA'), 0.18);
    o.material = new THREE.MeshStandardMaterial({ color: c, roughness: 1, map: o.material.map || null, normalMap: clayMap(), normalScale: new THREE.Vector2(0.6, 0.6) });
  });
}

// ---------- blueprint: burgundy ground, ice-blue line drawing ----------
function blueprint(scene) {
  hideReflector(scene);
  scene.background = new THREE.Color(P.burgundy);
  scene.environmentIntensity = 0;
  const fill = new THREE.MeshBasicMaterial({ color: new THREE.Color(P.burgundy), polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const res = new THREE.Vector2(1080 * SS, 1350 * SS);
  const line = new LineMaterial({ color: new THREE.Color(P.ice).getHex(), linewidth: 2.4 * SS, resolution: res });
  const accent = new LineMaterial({ color: new THREE.Color(P.orange).getHex(), linewidth: 2.8 * SS, resolution: res });
  const fat = (geo, m) => { const g = new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(geo, 28)); return new LineSegments2(g, m); };
  eachMesh(scene, (o) => {
    if (!o.visible) return;
    const wasOrange = o.material.color && o.material.color.getHexString() === new THREE.Color(P.orange).getHexString();
    if (o.isInstancedMesh) {
      o.material = fill;
      const ring = new THREE.InstancedMesh(new THREE.TorusGeometry(10, 0.7, 6, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(P.ice) }), o.count);
      const m4 = new THREE.Matrix4(), rot = new THREE.Matrix4().makeRotationX(Math.PI / 2);
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); ring.setMatrixAt(i, m4.multiply(rot)); }
      o.parent.add(ring);
      return;
    }
    if (isPlane(o.geometry) && o.geometry.parameters.width > 300) {
      // Big surfaces: a measured grid instead of edges.
      o.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(P.burgundy) });
      const { width: w, height: h } = o.geometry.parameters;
      const g = new THREE.GridHelper(Math.max(w, h), Math.round(Math.max(w, h) / 40), P.iceDeep, P.iceDeep);
      g.material.transparent = true; g.material.opacity = 0.4;
      g.rotation.x = Math.PI / 2;
      o.add(g);
      return;
    }
    if (o.geometry.type === 'SphereGeometry' || o.geometry.type === 'BufferGeometry' && o.geometry.attributes.position.count > 3000 && !o.geometry.index?.count) {}
    o.material = fill;
    o.add(fat(o.geometry, wasOrange ? accent : line));
  });
}

// ---------- chrome: everything turns to tinted polished metal ----------
function chrome(scene) {
  scene.environmentIntensity = 1.1;
  eachMesh(scene, (o) => {
    if (!o.visible || o.material.isMeshBasicMaterial || o.isReflector) return;
    if (isPlane(o.geometry) && o.geometry.parameters.width > 300) return; // keep walls/floor
    const c = colorOf(o).lerp(new THREE.Color('#ffffff'), 0.25);
    o.material = new THREE.MeshStandardMaterial({ color: c, metalness: 1, roughness: 0.13, map: o.material.map || null });
  });
}

export function applyStyle(scene, style) {
  ({ toon, clay, blueprint, chrome })[style]?.(scene);
}

// ---------- pixel art: post-process on the 2D frame ----------
const PAL = ['#2a0a12', '#5B1526', '#BC8786', '#CFA2A0', '#E4472A', '#CFE2E9', '#A9C7D2', '#F1E8DA', '#8F8D89', '#5e5c59']
  .map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
export function pixelate(ctx, W, H, px = 6) {
  const w = Math.round(W / px), h = Math.round(H / px);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.drawImage(ctx.canvas, 0, 0, w, h);
  const id = g.getImageData(0, 0, w, h), d = id.data;
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, b = (bayer[(y % 4) * 4 + (x % 4)] / 16 - 0.5) * 28;
    let best = 0, bd = 1e9;
    PAL.forEach((p, k) => { const dd = (d[i] + b - p[0]) ** 2 + (d[i + 1] + b - p[1]) ** 2 + (d[i + 2] + b - p[2]) ** 2; if (dd < bd) { bd = dd; best = k; } });
    [d[i], d[i + 1], d[i + 2]] = PAL[best];
  }
  g.putImageData(id, 0, 0);
  ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(c, 0, 0, W, H); ctx.restore();
}
