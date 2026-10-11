// Mascot options on a turning stand in a cobalt studio, with line 3's type.
import { W, H, C, F, font, loadFonts, initGrain, grain, vignette } from './lib.js';
import * as THREE from 'three';
import { renderShot, envMap } from './gl.js';
import { keycap, gumball, tube, turntable, setDead } from './mascots.js';

const COBALT = '#2F49B0';
const stage = document.getElementById('stage');
const ctx = stage.getContext('2d');

function studio() {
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

function pill(g, text, x, y, size, bg, fg, rot = 0) {
  g.save(); g.font = font(F.serif, size, { italic: true });
  const w = g.measureText(text).width + size * 0.7, h = size * 1.15;
  g.translate(x, y); g.rotate(rot);
  g.shadowColor = 'rgba(10,15,50,0.35)'; g.shadowBlur = 18; g.shadowOffsetY = 6;
  g.fillStyle = bg; g.beginPath(); g.roundRect(0, -h * 0.78, w, h, h / 2); g.fill();
  g.shadowColor = 'transparent'; g.fillStyle = fg; g.fillText(text, size * 0.35, 0); g.restore();
}

window.renderAt = (i) => {
  const opt = [keycap, gumball, tube][Math.round(i) - 1]();
  const scene = studio();
  const tt = turntable();
  tt.top.add(opt.group);
  tt.group.rotation.y = -0.45;           // the stand (and mascot) mid-turn
  tt.group.position.y = 0;
  scene.add(tt.group);
  setDead(opt.eyes, 1);
  const cam = new THREE.PerspectiveCamera(30, W / H, 5, 5000);
  cam.position.set(70, 150, 560); cam.lookAt(0, 128, 0); cam.updateMatrixWorld();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(renderShot({ scene, cam }, { focus: cam.position.distanceTo(new THREE.Vector3(0, 70, 0)), aperture: 0.00003, maxblur: 0.008 }), 0, 0, W, H);
  vignette(ctx, 0.25);
  // line 3 type, final state
  const ink = '#F3EFE7';
  ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.font = font(F.serif, 190);
  ctx.fillText('Six fingers.', W / 2, 220);
  ctx.textAlign = 'left';
  pill(ctx, 'Dead eyes.', 250, 380, 130, '#F3EFE7', '#2A1B4A', -0.05);
  ctx.font = font(F.serif, 80); ctx.fillStyle = ink; ctx.textAlign = 'center';
  ctx.fillText('A voice that has', W / 2, 520);
  ctx.fillText('never met a', W / 2 - 120, 610);
  ctx.textAlign = 'left';
  pill(ctx, 'human.', 670, 606, 76, '#E4472A', '#FFFFFF', 0.04);
  ctx.font = font(F.mono, 22, { weight: 700 }); ctx.fillStyle = 'rgba(243,239,231,0.85)';
  ctx.fillText(`OPTION ${'ABC'[Math.round(i) - 1]} — ${opt.name.toUpperCase()}`, 46, H - 46);
  grain(ctx, 3, 0.05);
};
window.__ready = (async () => { await loadFonts(); initGrain(); return true; })();
