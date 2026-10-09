// WebGL layer: one renderer, pixel-space camera, studio environment,
// and the abstract 3D objects (inflated letters, chrome, coils, spheres).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { W, H, F, rng } from './lib.js';

export { THREE };

// Rendered at 2x and downsampled when composited: clean, alias-free edges.
export const SS = 2;
export const glCanvas = document.createElement('canvas');
glCanvas.width = W * SS;
glCanvas.height = H * SS;

export const renderer = new THREE.WebGLRenderer({
  canvas: glCanvas, antialias: true, alpha: true, preserveDrawingBuffer: true,
});
renderer.setPixelRatio(1);
renderer.setSize(W * SS, H * SS, false);
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping; // keep flat brand colours exact
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;

// Camera where 1 world unit == 1 output pixel on the z=0 plane.
// World origin is the frame centre, +y up.
export function pixelCamera(fov = 22) {
  const cam = new THREE.PerspectiveCamera(fov, W / H, 10, 20000);
  cam.position.z = (H / 2) / Math.tan(THREE.MathUtils.degToRad(fov / 2));
  return cam;
}
// Convert frame pixel coordinates (top-left origin) to world xy.
export const px = (x, y) => [x - W / 2, H / 2 - y];

const pmrem = new THREE.PMREMGenerator(renderer);
export const envMap = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;

// ---------------------------------------------------------------------------
// Shots: every frame is a small 3D set — backdrop, type planes, objects —
// lit by one key light from the upper left that casts soft shadows.
// ---------------------------------------------------------------------------
export function makeShot({ fov = 22, bg = '#000', shadow = 0.22, lightDir = [-0.55, 0.75, 1], soft = 10 } = {}) {
  const scene = new THREE.Scene();
  scene.environment = envMap;
  scene.background = new THREE.Color(bg);
  const cam = pixelCamera(fov);
  const homeZ = cam.position.z;

  const key = new THREE.DirectionalLight(0xffffff, 1.7);
  key.position.set(...lightDir).multiplyScalar(2000);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -1500, right: 1500, top: 1500, bottom: -1500, near: 100, far: 6000 });
  key.shadow.radius = soft;
  key.shadow.blurSamples = 16;
  key.shadow.bias = -0.0004;
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(0xffffff, 0.5);
  fill.position.set(0.8, -0.3, 0.5);
  scene.add(fill);

  // Flat, exact-colour backdrop with a shadow-catcher laid over it.
  const back = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(bg), toneMapped: false }));
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.ShadowMaterial({ opacity: shadow }));
  catcher.position.z = 0.5;
  catcher.receiveShadow = true;
  scene.add(back, catcher);

  // Place the camera: orbit around `target` (pixel-space x,y and world z).
  const aim = (target = [0, 0, 0], { yaw = 0, pitch = 0, roll = 0, dist = homeZ } = {}) => {
    const t = new THREE.Vector3(...target);
    const y = THREE.MathUtils.degToRad(yaw), p = THREE.MathUtils.degToRad(pitch);
    cam.position.set(t.x + Math.sin(y) * Math.cos(p) * dist, t.y + Math.sin(p) * dist, t.z + Math.cos(y) * Math.cos(p) * dist);
    cam.up.set(Math.sin(THREE.MathUtils.degToRad(roll)), Math.cos(THREE.MathUtils.degToRad(roll)), 0);
    cam.lookAt(t);
  };
  return { scene, cam, key, back, catcher, homeZ, aim };
}

// A plane carrying a line of typography. Positioned by its ink box:
// mesh.userData = { left, top, width, height } in px at scale 1.
export function textPlane(drawFn, w, h, { res = 2, shadow = true } = {}) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * res); c.height = Math.ceil(h * res);
  const g = c.getContext('2d');
  g.scale(res, res);
  drawFn(g);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.02, toneMapped: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  if (shadow) {
    mesh.castShadow = true;
    mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 });
  }
  mesh.userData.canvas = c;
  mesh.userData.redraw = (fn) => { g.clearRect(0, 0, w, h); fn(g); tex.needsUpdate = true; };
  return mesh;
}

// Place a plane so its top-left corner sits at frame pixel (x, y) at depth z.
export function placeTL(mesh, x, y, z = 0) {
  const { width, height } = mesh.geometry.parameters;
  const [wx, wy] = px(x + width / 2, y + height / 2);
  mesh.position.set(wx, wy, z);
  return mesh;
}

let composer, renderPass, bokeh;
function ensureComposer() {
  if (composer) return;
  composer = new EffectComposer(renderer);
  composer.setPixelRatio(1);
  composer.setSize(W * SS, H * SS);
  renderPass = new RenderPass(new THREE.Scene(), pixelCamera());
  bokeh = new BokehPass(new THREE.Scene(), pixelCamera(), { focus: 3000, aperture: 0, maxblur: 0.01 });
  composer.addPass(renderPass);
  composer.addPass(bokeh);
  composer.addPass(new OutputPass());
}

// Render a shot with depth of field. focus = world distance from camera.
export function renderShot(shot, { focus, aperture = 0, maxblur = 0.008 } = {}) {
  ensureComposer();
  renderPass.scene = shot.scene; renderPass.camera = shot.cam;
  bokeh.scene = shot.scene; bokeh.camera = shot.cam;
  bokeh.enabled = aperture > 0;
  bokeh.uniforms.focus.value = focus ?? shot.cam.position.length();
  bokeh.uniforms.aperture.value = aperture;
  bokeh.uniforms.maxblur.value = maxblur;
  composer.render();
  return glCanvas;
}

export function studioScene() {
  const scene = new THREE.Scene();
  scene.environment = envMap;
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(-0.6, 1, 0.9);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 0.6);
  rim.position.set(0.8, -0.3, 0.4);
  scene.add(rim);
  return scene;
}

export function render(scene, cam) {
  renderer.clear();
  renderer.render(scene, cam);
  return glCanvas;
}

// ---------------------------------------------------------------------------
// Inflated letters.
// Each glyph is rasterised, turned into a signed distance field, and the
// distance is mapped through a circular profile into a height field — the
// result reads like a balloon pumped into the letter's outline.
// ---------------------------------------------------------------------------

// 1D squared Euclidean distance transform (Felzenszwalb & Huttenlocher).
function edt1d(f, n, d, v, z) {
  let k = 0;
  v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
}

function edt2d(grid, w, h) {
  const n = Math.max(w, h);
  const f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
    edt1d(f, h, d, v, z);
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = grid[y * w + x];
    edt1d(f, w, d, v, z);
    for (let x = 0; x < w; x++) grid[y * w + x] = Math.sqrt(d[x]);
  }
}

function blurField(a, w, h, r) {
  const tmp = new Float32Array(a.length);
  const pass = (src, dst, dx, dy) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0, c = 0;
      for (let k = -r; k <= r; k++) {
        const xx = x + dx * k, yy = y + dy * k;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        s += src[yy * w + xx]; c++;
      }
      dst[y * w + x] = s / c;
    }
  };
  pass(a, tmp, 1, 0);
  pass(tmp, a, 0, 1);
}

// Build an inflated mesh for one character. `size` is the glyph px size.
export function puffyGlyph(ch, size, { swell = 0.06, depth = 0.55, step = 2, family = F.sans, italic = false } = {}) {
  const pad = Math.ceil(size * 0.2);
  const m = document.createElement('canvas').getContext('2d');
  m.font = `${italic ? 'italic ' : ''}400 ${size}px "${family}"`;
  const met = m.measureText(ch);
  const w = Math.ceil(met.actualBoundingBoxLeft + met.actualBoundingBoxRight + pad * 2);
  const h = Math.ceil(met.actualBoundingBoxAscent + met.actualBoundingBoxDescent + pad * 2);
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.font = m.font;
  g.fillStyle = '#fff'; g.strokeStyle = '#fff';
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.lineWidth = size * swell * 2; // fatten + round off every corner
  const ox = pad + met.actualBoundingBoxLeft, oy = pad + met.actualBoundingBoxAscent;
  g.fillText(ch, ox, oy);
  g.strokeText(ch, ox, oy);
  const alpha = g.getImageData(0, 0, w, h).data;

  // Signed distance: inside positive, outside negative, sub-pixel from AA alpha.
  const N = w * h, BIG = 1e10;
  const din = new Float64Array(N), dout = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const inside = alpha[i * 4 + 3] > 127;
    din[i] = inside ? BIG : 0;
    dout[i] = inside ? 0 : BIG;
  }
  edt2d(din, w, h);
  edt2d(dout, w, h);
  const sd = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = alpha[i * 4 + 3] / 255;
    sd[i] = din[i] > 0 ? din[i] - 0.5 : -(dout[i] - 0.5);
    if (a > 0.02 && a < 0.98) sd[i] = a - 0.5; // refine edge band
  }
  let maxD = 0;
  for (let i = 0; i < N; i++) maxD = Math.max(maxD, sd[i]);

  // Height: circular dome profile on the distance, then softened so the
  // medial-axis creases become gentle seams.
  const R = maxD;
  const hf = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const d = Math.max(0, sd[i]);
    const s = Math.min(d / R, 1);
    hf[i] = R * Math.sqrt(1 - (1 - s) * (1 - s));
  }
  blurField(hf, w, h, Math.max(3, Math.round(size * 0.028)));
  for (let i = 0; i < N; i++) if (sd[i] <= 0) hf[i] = 0;

  // Grid mesh over cells touching the inside; edge vertices are pushed out
  // to the zero contour along the SDF gradient for a smooth silhouette.
  const gw = Math.floor((w - 1) / step) + 1, gh = Math.floor((h - 1) / step) + 1;
  const idx = (x, y) => y * w + x;
  const S = (gx, gy) => sd[idx(Math.min(w - 1, gx * step), Math.min(h - 1, gy * step))];
  const used = new Int32Array(gw * gh).fill(-1);
  const pos = [], nor = [], tri = [];
  const cx = w / 2, cy = h / 2;
  const kz = depth;

  const vert = (gx, gy) => {
    const k = gy * gw + gx;
    if (used[k] >= 0) return used[k];
    const x = Math.min(w - 1, gx * step), y = Math.min(h - 1, gy * step);
    const xm = Math.max(0, x - 1), xp = Math.min(w - 1, x + 1);
    const ym = Math.max(0, y - 1), yp = Math.min(h - 1, y + 1);
    let px0 = x, py0 = y;
    const s = sd[idx(x, y)];
    if (s < 0.5) {
      const gx2 = (sd[idx(xp, y)] - sd[idx(xm, y)]) / (xp - xm || 1);
      const gy2 = (sd[idx(x, yp)] - sd[idx(x, ym)]) / (yp - ym || 1);
      const gl = Math.hypot(gx2, gy2) || 1;
      px0 = x + (gx2 / gl) * (-s); // move to the contour
      py0 = y + (gy2 / gl) * (-s);
    }
    const hz = hf[idx(x, y)] * kz;
    const dhx = (hf[idx(xp, y)] - hf[idx(xm, y)]) / (xp - xm || 1) * kz;
    const dhy = (hf[idx(x, yp)] - hf[idx(x, ym)]) / (yp - ym || 1) * kz;
    let nx = -dhx, ny = dhy, nz = 1;
    if (s < 1.5) {
      // At the rim the balloon wall is vertical: blend toward the outward 2D normal.
      const gx2 = (sd[idx(xp, y)] - sd[idx(xm, y)]);
      const gy2 = (sd[idx(x, yp)] - sd[idx(x, ym)]);
      const gl = Math.hypot(gx2, gy2) || 1;
      const t = Math.min(1, Math.max(0, (1.5 - s) / 2));
      nx = nx * (1 - t) + (-gx2 / gl) * t * 4;
      ny = ny * (1 - t) + (gy2 / gl) * t * 4;
      nz = nz * (1 - t) + 0.15 * t;
    }
    const nl = Math.hypot(nx, ny, nz);
    const i = pos.length / 3;
    pos.push(px0 - cx, cy - py0, hz);
    nor.push(nx / nl, ny / nl, nz / nl);
    used[k] = i;
    return i;
  };

  for (let gy = 0; gy < gh - 1; gy++) {
    for (let gx = 0; gx < gw - 1; gx++) {
      const a = S(gx, gy), b = S(gx + 1, gy), c = S(gx, gy + 1), d = S(gx + 1, gy + 1);
      const nIn = (a > 0) + (b > 0) + (c > 0) + (d > 0);
      if (nIn === 0) continue;
      if (nIn < 4 && Math.max(a, b, c, d) < 0.3) continue;
      const i0 = vert(gx, gy), i1 = vert(gx + 1, gy), i2 = vert(gx, gy + 1), i3 = vert(gx + 1, gy + 1);
      tri.push(i0, i2, i1, i1, i2, i3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(tri);
  // Offset so the mesh origin sits on the glyph's pen origin (baseline, left).
  geo.translate(cx - ox, oy - cy, 0);
  return { geo, advance: met.width, ascent: met.actualBoundingBoxAscent };
}

export function glossyPink() {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#E2509A'),
    roughness: 0.2,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    sheen: 0.25,
    sheenColor: new THREE.Color('#FFD1E8'),
    sheenRoughness: 0.4,
    envMapIntensity: 0.7,
  });
}

// ---------------------------------------------------------------------------
// Abstract objects
// ---------------------------------------------------------------------------
export function chrome() {
  return new THREE.MeshStandardMaterial({ color: 0xe8e8e8, metalness: 1, roughness: 0.1, envMapIntensity: 1.3 });
}

export function gloss(color, rough = 0.25) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color), roughness: rough, clearcoat: 1, clearcoatRoughness: 0.05,
  });
}

export function coil({ radius = 60, turns = 6, length = 320, tube = 16 } = {}) {
  class Helix extends THREE.Curve {
    getPoint(t, target = new THREE.Vector3()) {
      const a = t * turns * Math.PI * 2;
      return target.set(Math.cos(a) * radius, (t - 0.5) * length, Math.sin(a) * radius);
    }
  }
  return new THREE.TubeGeometry(new Helix(), turns * 64, tube, 24, false);
}

// Sphere with dense, irregular bumps — reads as a tufted / knobbly material.
export function knobbly(radius = 120, detail = 48, amp = 0.06, seed = 7) {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const p = geo.attributes.position;
  const r = rng(seed);
  const waves = Array.from({ length: 18 }, () => ({
    d: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
    f: 9 + r() * 14, ph: r() * 6.28,
  }));
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let n = 0;
    for (const w of waves) n += Math.sin(v.dot(w.d) * w.f + w.ph);
    n /= waves.length;
    v.multiplyScalar(radius * (1 + amp * n * 2.2));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}
