// 3 — "Six fingers. Dead eyes. A voice that has never met a human."
// A too-perfect generated ad: soft blue sky, bright grass, a smooth rock with a
// melted grey sphere sitting on it. The title builds in three cuts, social-post
// style: serif headline, phrases as stickers, a cursor and a flower sticker.
// Fonts: Instrument Serif (roman + italic), Inter Tight for stickers.
import { W, H, C, F, font, rng, makeNoise, ease, prog, grain } from '../lib.js';
import * as THREE from 'three';
import { renderShot, envMap } from '../gl.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { meltedGeometry } from '../sets/kit.js';
import { P } from '../room/room.js';

const CUTS = [6, 7.6, 9.2];
// Three clearly different shots: low hero, macro orbit, high overhead.
const CAMS = [
  { fn: (q) => ({ pos: [-60 + 50 * q, 34, 520 - 60 * q], look: [0, 80, 0], fov: 30 }) },
  { fn: (q) => { const a = 0.9 - 0.7 * q; return { pos: [Math.sin(a) * 120, 62, Math.cos(a) * 120], look: [0, 72, 0], fov: 34 }; } },
  { fn: (q) => { const a = 0.4 + 0.5 * q; return { pos: [Math.sin(a) * 120, 520 - 40 * q, Math.cos(a) * 120], look: [-Math.sin(a) * 170, 40, -Math.cos(a) * 170], fov: 46 }; } },
];
let set;

function skyTexture() {
  const c = document.createElement('canvas'); c.width = 16; c.height = 512;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#6E9CC9'); gr.addColorStop(0.55, '#B9D0E2'); gr.addColorStop(1, '#EDE6DA');
  g.fillStyle = gr; g.fillRect(0, 0, 16, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function build() {
  const scene = new THREE.Scene();
  scene.background = skyTexture();
  scene.environment = envMap; scene.environmentIntensity = 0.6;
  scene.fog = new THREE.Fog(new THREE.Color('#DCE5EA'), 500, 1800);
  const sun = new THREE.DirectionalLight(0xfff4e2, 2.2);
  sun.position.set(-300, 400, 200); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -250, right: 250, top: 250, bottom: -250, near: 50, far: 1500 });
  sun.shadow.radius = 8; sun.shadow.blurSamples = 16; sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target, new THREE.HemisphereLight(0xcfe2f5, 0x5e7a3a, 0.8));

  // Ground and grass.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ color: '#5E8A3A', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const blade = new THREE.ConeGeometry(0.35, 6, 3, 1); blade.translate(0, 3, 0);
  const N = 90000, grass = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ color: '#7FAF4B', roughness: 0.9 }), N);
  const r = rng(8), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3(), col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 420;
    pos.set(Math.cos(a) * d, 0, Math.sin(a) * d - 60);
    q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, r() * 6, (r() - 0.5) * 0.5));
    const h = 0.5 + r() * 1.1; s.set(1, h, 1);
    grass.setMatrixAt(i, m4.compose(pos, q, s));
    grass.setColorAt(i, col.set('#7FAF4B').offsetHSL((r() - 0.5) * 0.04, 0, (r() - 0.5) * 0.12));
  }
  grass.castShadow = false; grass.receiveShadow = true; scene.add(grass);

  // A sculpted travertine plinth: stacked, softly bevelled discs.
  const stone = new THREE.MeshPhysicalMaterial({ color: '#E7DCCB', roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4 });
  const tier = (rTop, rBot, h, y) => {
    const prof = [new THREE.Vector2(0, 0), new THREE.Vector2(rBot - 2, 0), new THREE.Vector2(rBot, 2), new THREE.Vector2(rTop, h - 2), new THREE.Vector2(rTop - 2, h), new THREE.Vector2(0, h)];
    const m = new THREE.Mesh(new THREE.LatheGeometry(prof, 128), stone);
    m.position.y = y; m.castShadow = m.receiveShadow = true; scene.add(m);
  };
  tier(60, 62, 10, 0); tier(44, 46, 34, 10); tier(52, 50, 6, 44);
  // A glossy pink podium disc on top, like a product display.
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(32, 32, 3, 96), new THREE.MeshPhysicalMaterial({ color: '#F4B6CC', roughness: 0.2, clearcoat: 1 }));
  disc.position.y = 51.5; disc.castShadow = disc.receiveShadow = true; scene.add(disc);
  // The product: a melted grey sphere, presented like a hero.
  const hero = new THREE.Mesh(meltedGeometry(10, 2026, 0.75), new THREE.MeshStandardMaterial({ color: '#8F8D89', roughness: 0.85 }));
  hero.scale.setScalar(2.0); hero.position.set(0, 73, 0); hero.castShadow = true;
  scene.add(hero);

  const cam = new THREE.PerspectiveCamera(38, W / H, 2, 6000);
  set = { scene, cam };
}

// ---------- 2D stickers ----------
function pill(ctx, text, x, y, size, bg, fg, rot = 0, italic = true) {
  ctx.save();
  ctx.font = font(F.serif, size, { italic });
  const w = ctx.measureText(text).width + size * 0.7, h = size * 1.15;
  ctx.translate(x, y); ctx.rotate(rot);
  ctx.shadowColor = 'rgba(40,30,60,0.25)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(0, -h * 0.78, w, h, h / 2); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = fg; ctx.fillText(text, size * 0.35, 0);
  ctx.restore();
  return w;
}
function flower(ctx, x, y, r, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.shadowColor = 'rgba(40,30,60,0.25)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
  ctx.fillStyle = '#F2D36B';
  for (let i = 0; i < 5; i++) { ctx.rotate((Math.PI * 2) / 5); ctx.beginPath(); ctx.ellipse(0, -r * 0.55, r * 0.42, r * 0.55, 0, 0, 7); ctx.fill(); }
  ctx.shadowColor = 'transparent'; ctx.fillStyle = '#E4472A'; ctx.beginPath(); ctx.arc(0, 0, r * 0.28, 0, 7); ctx.fill();
  ctx.restore();
}
function cursor(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#F2D36B'; ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 2; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 40); ctx.lineTo(10, 30); ctx.lineTo(18, 46); ctx.lineTo(24, 43); ctx.lineTo(16, 28); ctx.lineTo(30, 28); ctx.closePath();
  ctx.fill(); ctx.stroke(); ctx.restore();
}
const pop = (t, at) => { const k = prog(t, at, at + 0.22); return k <= 0 ? 0 : ease.outBack(k, 2.4); };

export default {
  start: 6,
  end: 11,
  draw(ctx, t, frame) {
    if (!set) build();
    const ci = CUTS.filter((c) => t >= c).length - 1;
    const q = (t - CUTS[ci]) / ((CUTS[ci + 1] ?? 11) - CUTS[ci]);
    const c = CAMS[ci].fn(q);
    set.cam.fov = c.fov; set.cam.updateProjectionMatrix();
    set.cam.position.set(...c.pos); set.cam.lookAt(...c.look); set.cam.updateMatrixWorld();
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(renderShot(set, { focus: set.cam.position.distanceTo(new THREE.Vector3(...c.look)), aperture: ci === 1 ? 0.00025 : 0.00006, maxblur: 0.014 }), 0, 0, W, H);

    const ink = P.burgundy;
    ctx.save();
    ctx.fillStyle = ink; ctx.textBaseline = 'alphabetic';
    // Cut 1: the headline.
    let k = pop(t, CUTS[0] + 0.05);
    if (k > 0) {
      ctx.save(); ctx.translate(W / 2, 250); ctx.scale(k, k);
      ctx.font = font(F.serif, 210); ctx.textAlign = 'center';
      ctx.fillText('Six fingers.', 0, 0); ctx.restore();
      flower(ctx, 140, 100, 44 * k, 0.3);
    }
    // Cut 2: sticker.
    k = pop(t, CUTS[1] + 0.05);
    if (k > 0) {
      ctx.save(); ctx.translate(560, 400); ctx.scale(k, k);
      pill(ctx, 'Dead eyes.', -330, 0, 150, '#F4B6CC', ink, -0.05);
      ctx.restore();
    }
    // Cut 3: the long phrase, "human." on its own sticker, cursor clicks it.
    k = pop(t, CUTS[2] + 0.05);
    if (k > 0) {
      ctx.save(); ctx.globalAlpha = Math.min(1, k);
      ctx.font = font(F.serif, 92); ctx.textAlign = 'center';
      ctx.fillText('A voice that has', W / 2, 560);
      ctx.fillText('never met a', W / 2 - 130, 660);
      ctx.restore();
      ctx.save(); ctx.translate(712, 652); ctx.scale(k, k);
      pill(ctx, 'human.', -50, 0, 88, P.ice, ink, 0.04);
      ctx.restore();
      cursor(ctx, 860, 670, 1.5 * Math.min(1, k));
    }
    ctx.restore();
    grain(ctx, frame, 0.04);
  },
};
