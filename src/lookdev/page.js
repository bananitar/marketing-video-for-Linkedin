// Look-dev: the redesigned machine, premium render path, refined typography.
import { W, H, C, F, font, loadFonts, initGrain, grain, measureRuns, drawRuns, fitRuns, grot, news, mono } from '../lib.js';
import * as THREE from 'three';
import { buildMachine2, COL } from './machine2.js';
import { renderPremium, studioEnvMap, softKey, sweep } from './render.js';

const STONE = '#D7D1C7';
const stage = document.getElementById('stage');
const ctx = stage.getContext('2d');
let scene, m, cam;

function build() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(STONE);
  scene.environment = studioEnvMap(); scene.environmentIntensity = 1.25;
  scene.add(sweep(STONE));
  softKey(scene, { pos: [-300, 420, 300], target: [80, 40, 40], I: 3.4, radius: 26, box: 420 });
  const rim = new THREE.DirectionalLight(0xdfe8ff, 0.9); rim.position.set(350, 220, -260); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xfff8f0, 0x8a8278, 0.35));
  m = buildMachine2();
  scene.add(m.group);
  cam = new THREE.PerspectiveCamera(28, W / H, 5, 6000);
}

// Small caption system: hairline + mono label, like a design spec sheet.
function caption(g, x, y, label, value, color = 'rgba(30,28,26,0.75)') {
  g.save(); g.strokeStyle = color; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(x, y); g.lineTo(x + 180, y); g.stroke();
  g.font = font(F.mono, 16, { weight: 700 }); g.fillStyle = color; g.textBaseline = 'top';
  g.fillText(label, x, y + 10); g.font = font(F.mono, 16); g.fillText(value, x, y + 32);
  g.restore();
}

const SHOTS = [
  // 1. Hero three-quarter, type set like a magazine cover
  (t) => {
    cam.position.set(340, 175, 640); cam.lookAt(32, 128, 0);
    return (g) => {
      const ink = '#1E1C1A', M = 60, TR = -0.018;
      const a = [grot('That’s not', ink)], b = [grot('artificial', ink)], c = [grot('intelligence.', ink)];
      const s = fitRuns(c, W - M * 2, TR);
      let y = 80;
      for (const r of [a, b, c]) { const mm = measureRuns(r, s, TR); drawRuns(g, r, s, M - mm.left, y + mm.asc, TR); y += mm.asc + mm.desc + 2; }
      const d = [news('That’s a shortage of the ', ink, { scale: 1 }), news('regular', C.orange), news(' kind.', ink)];
      const sd = fitRuns(d, W * 0.62, -0.01), md = measureRuns(d, sd, -0.01);
      drawRuns(g, d, sd, M - md.left, H - 90, -0.01);
      caption(g, W - M - 180, H - 150, 'MODEL', 'AD-GEN 01 / GREY');
    };
  },
  // 2. Macro on the gear train through the smoked glass, shallow focus
  (t) => {
    cam.position.set(-75, 128, 240); cam.lookAt(-4, 104, 52);
    return (g) => { caption(g, 60, H - 150, 'INSIDE', 'GEAR TRAIN 3:2:1', 'rgba(243,239,231,0.9)'); };
  },
  // 3. Low on the conveyor, spheres riding out toward the lens
  (t) => {
    cam.position.set(430, 175, 620); cam.lookAt(128, 82, 70);
    return (g) => {
      const ink = '#1E1C1A', M = 60;
      const a = [grot('Output: ', ink), news('identical.', C.orange)];
      const s = fitRuns(a, W * 0.7, -0.03), mm = measureRuns(a, s, -0.03);
      drawRuns(g, a, s, M - mm.left, 90 + mm.asc, -0.03);
      caption(g, W - 240, 240, 'THROUGHPUT', '1 SPHERE / 0.5 s');
    };
  },
];

window.renderAt = (x) => {
  // x = shot + time/100 (so a clip is shot 2.00, 2.0033, ...)
  const i = Math.floor(x + 1e-6), tm = 2.4 + (x - i) * 100;
  if (!scene) build();
  m.update(tm);
  const overlay = SHOTS[Math.round(i) - 1](tm);
  cam.updateMatrixWorld();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(renderPremium(scene, cam, { ao: 1.0, bloomStrength: Math.round(i) === 2 ? 0.35 : 0.12, exposure: 1.35 }), 0, 0, W, H);
  // gentle grade: lift shadows a hair, soft vignette
  const v = ctx.createRadialGradient(W / 2, H * 0.48, H * 0.25, W / 2, H / 2, H * 0.85);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(20,16,12,0.28)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  overlay(ctx);
  grain(ctx, 4, 0.045, 'soft-light');
};
window.__ready = (async () => { await loadFonts(); initGrain(); return true; })();
