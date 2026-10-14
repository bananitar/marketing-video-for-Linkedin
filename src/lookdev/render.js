// Premium render path: soft studio environment for reflections, ambient
// occlusion (GTAO), subtle bloom, filmic AgX tone mapping, SMAA.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { renderer, glCanvas, SS } from '../gl.js';
import { W, H } from '../lib.js';

// A photo-studio environment: dark room, two large softboxes and a strip light.
// Gives glossy surfaces long, soft, elegant highlights instead of a generic room.
let studioEnv;
export function studioEnvMap() {
  if (studioEnv) return studioEnv;
  const s = new THREE.Scene();
  s.background = new THREE.Color('#1a1a1c');
  const box = (w, h, x, y, z, ry, rx, I) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(I, I, I), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0); s.add(m);
  };
  box(6, 4, -6, 4, 4, Math.PI / 3, -0.3, 3.2);   // key softbox, upper left
  box(3, 6, 7, 2, -2, -Math.PI / 2.3, 0, 1.3);  // fill strip, right
  box(10, 1, 0, 7, 0, 0, Math.PI / 2, 2.0);     // overhead strip
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: '#2a2826' }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -2; s.add(floor);
  const pm = new THREE.PMREMGenerator(renderer);
  studioEnv = pm.fromScene(s, 0.02).texture;
  return studioEnv;
}

let composer, rp, gtao, bloom;
export function renderPremium(scene, cam, { ao = 1.0, bloomStrength = 0.18, exposure = 1.0 } = {}) {
  const w = W * SS, h = H * SS;
  if (!composer) {
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(1); composer.setSize(w, h);
    rp = new RenderPass(scene, cam);
    gtao = new GTAOPass(scene, cam, w, h);
    gtao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.4, thickness: 2.5, scale: 1.0, samples: 16 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
    bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.2, 0.6, 0.86);
    composer.addPass(rp); composer.addPass(gtao); composer.addPass(bloom);
    composer.addPass(new OutputPass());
    composer.addPass(new SMAAPass(w, h));
  }
  rp.scene = scene; rp.camera = cam; gtao.scene = scene; gtao.camera = cam;
  gtao.blendIntensity = ao; bloom.strength = bloomStrength;
  const tm = renderer.toneMapping, te = renderer.toneMappingExposure;
  renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = exposure;
  composer.render();
  renderer.toneMapping = tm; renderer.toneMappingExposure = te;
  return glCanvas;
}

// Soft key light with wide, smooth shadows (VSM), aimed at a target.
export function softKey(scene, { pos = [-260, 380, 260], target = [0, 60, 0], I = 2.4, color = 0xfff3e6, box = 260, radius = 22 } = {}) {
  const k = new THREE.DirectionalLight(color, I);
  k.position.set(...pos); k.target.position.set(...target);
  k.castShadow = true;
  k.shadow.mapSize.set(2048, 2048);
  Object.assign(k.shadow.camera, { left: -box, right: box, top: box, bottom: -box, near: 10, far: 2000 });
  k.shadow.radius = radius; k.shadow.blurSamples = 25; k.shadow.bias = -0.0003; k.shadow.normalBias = 0.4;
  scene.add(k, k.target);
  return k;
}

// Seamless studio sweep (floor curving into the wall).
export function sweep(color, { R = 160, back = -220 } = {}) {
  const prof = [];
  for (let z = 900; z > back; z -= 40) prof.push([0, z]);
  for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI / 2; prof.push([R - Math.cos(a) * R, back - Math.sin(a) * R]); }
  for (let y = R + 60; y <= 1400; y += 80) prof.push([y, back - R]);
  const XS = 30, pos = [], idx = [];
  prof.forEach(([y, z]) => { for (let i = 0; i <= XS; i++) pos.push(-1400 + 2800 * (i / XS), y, z); });
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < XS; i++) { const a = j * (XS + 1) + i; idx.push(a, a + XS + 1, a + 1, a + 1, a + XS + 1, a + XS + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.95 }));
  m.receiveShadow = true;
  return m;
}
