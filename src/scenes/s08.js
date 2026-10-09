// 8 — "This video? Made with AI. Every frame."
// The machine now produces glossy, colourful shapes. One continuous pull-back
// until the room is a single screen in a wall of security monitors, each showing
// a different camera feed from the video, all still moving.
import { W, H, C, sans, ital, fitRuns, measureRuns, drawRuns, ease, prog, rng, grain, vignette } from '../lib.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { renderShot, envMap, puffyGlyph, glossyPink } from '../gl.js';
import { buildRoom, scatterSpheres, sphereMat, glossyShape, paintScreens, A, P, MACHINE, ROOM, mat } from '../room/room.js';
import { meltedGeometry } from '../sets/kit.js';
import { barrel, overlay, renderFeed } from '../room/cctv.js';
import { buildReceipt, printReceipt } from '../room/receipt.js';

const T0 = 29;
const COLS = 8, ROWS = 4;
const SCR_W = 36, SCR_H = 45, BEZ = 4, GAP = 5;

let wall, feeds, grey, glossy, monitors;

// ---------- the two room states ----------
function greyRoom() {
  const room = buildRoom();
  const geoFor = (m, s) => meltedGeometry(10, s, m);
  scatterSpheres(room.scene, 18, 7, { area: [[-220, 240], [60, 290]], melted: 0.3, geoFor });
  // A flood layer for the overdrive feed (toggled per camera).
  const flood = new THREE.Group();
  const r = rng(5);
  const lo = new THREE.SphereGeometry(10, 20, 14);
  const pts = [];
  for (let i = 0; i < 900; i++) {
    const x = ROOM.x0 + 20 + r() * (ROOM.x1 - ROOM.x0 - 40);
    const z = ROOM.z0 + 20 + r() * (ROOM.z1 - ROOM.z0 - 40);
    if (Math.abs(x - MACHINE.x) < 80 && Math.abs(z - MACHINE.z) < 66) continue;
    pts.push([x, 10 + Math.floor(r() * 3) * 16 + r() * 4, z]);
  }
  const inst = new THREE.InstancedMesh(lo, sphereMat(), pts.length);
  const m4 = new THREE.Matrix4();
  pts.forEach((p, i) => { m4.makeTranslation(...p); inst.setMatrixAt(i, m4); });
  inst.castShadow = inst.receiveShadow = true;
  flood.add(inst);
  flood.visible = false;
  room.scene.add(flood);
  // Receipt on the floor, for the overhead feed.
  const top = MACHINE.legs + MACHINE.h;
  const receipt = buildReceipt({ width: 70, path: [[50, top + 7], [62, top + 9], [71, top + 6], [76.5, top - 3], [78, top - 40], [78, 40], [80, 8], [88, 1.2], [110, 0.7], [170, 0.6], [206, 1.2], [214, 4]] });
  receipt.position.z = MACHINE.z;
  room.scene.add(receipt);
  printReceipt(3);
  // The taste letters, hanging over the hopper, for the side feed.
  const word = new THREE.Group();
  const pink = glossyPink();
  let x = 0;
  for (const ch of 'taste.') {
    const g = puffyGlyph(ch, 380, { swell: 0.022, depth: 0.75, step: 2 });
    const mm = new THREE.Mesh(g.geo, pink);
    mm.position.x = x; mm.castShadow = true;
    word.add(mm);
    x += g.advance * 0.95;
  }
  word.scale.setScalar(0.145);
  word.position.set(0, A.hopperTop.y + 70, MACHINE.z + x * 0.145 / 2);
  word.rotation.y = Math.PI / 2;
  word.visible = false;
  room.scene.add(word);
  return { room, flood, word };
}

function glossyRoom() {
  const room = buildRoom({ keyI: 1.35, hemi: 0.45 });
  const r = rng(12);
  const kinds = ['cube', 'torus', 'cone', 'capsule', 'ball'];
  const cols = [P.orange, P.ice, P.cream, P.burgundy, P.orange, P.ice];
  const placed = [];
  for (let i = 0; i < 34; i++) {
    const x = -250 + r() * 500, z = 20 + r() * 280;
    if (placed.some(([a, b]) => Math.hypot(a - x, b - z) < 30)) continue;
    if (Math.abs(x - A.tray.x) < 50 && Math.abs(z - A.tray.z) < 42) continue;
    placed.push([x, z]);
    const o = glossyShape(kinds[i % kinds.length], cols[i % cols.length], 0.9 + r() * 0.35);
    o.position.set(x, 11, z);
    o.rotation.set(kinds[i % 5] === 'torus' ? Math.PI / 2 : 0, r() * 6, 0);
    room.scene.add(o);
  }
  // A few in the tray, one leaving the chute.
  for (let i = 0; i < 5; i++) {
    const o = glossyShape(kinds[(i + 2) % 5], cols[i], 0.85);
    o.position.set(A.tray.x - 22 + (i % 3) * 22, 12, A.tray.z - 12 + Math.floor(i / 3) * 24);
    room.scene.add(o);
  }
  const lead = glossyShape('torus', P.orange, 0.9);
  lead.position.copy(A.chuteLip).add(new THREE.Vector3(0, 10, 4));
  lead.rotation.x = 1.1;
  room.scene.add(lead);
  room.machine.lamp.material = mat.emissive('#FF7A55'); // running again
  return { room };
}

// ---------- feeds ----------
function cam(fov, pos, look) {
  const c = new THREE.PerspectiveCamera(fov, 4 / 5, 5, 5000);
  c.position.set(...pos);
  c.lookAt(...look);
  return c;
}

function buildFeeds() {
  grey = greyRoom();
  glossy = glossyRoom();
  const F = [
    { key: 'hero', label: 'CAM01', scene: glossy.room, cam: cam(74, [360, 315, 322], [-30, 110, -40]) },
    { label: 'CAM02', scene: grey.room, cam: cam(74, [-360, 315, -300], [40, 60, 40]), flood: true },
    { label: 'CAM03', scene: grey.room, cam: cam(50, [60, 14, 200], [0, 14, 80]) },
    { label: 'CAM04', scene: grey.room, cam: cam(30, [142, 520, MACHINE.z + 1], [142, 0, MACHINE.z]), up: [-1, 0, 0] },
    { label: 'CAM05', scene: grey.room, cam: cam(60, [60, 22, 200], [0, 170, MACHINE.z]) },
    { label: 'CAM06', scene: grey.room, cam: cam(40, [640, 172, MACHINE.z + 62], [0, 160, MACHINE.z + 62]), word: true },
    { label: 'CAM07', scene: glossy.room, cam: cam(60, [0, 300, 320], [0, 40, 60]) },
    { label: 'CAM08', scene: glossy.room, cam: cam(70, [-360, 300, 320], [40, 60, -40]) },
    { label: 'CAM09', scene: glossy.room, cam: cam(45, [120, 40, 260], [0, 60, 100]) },
  ];
  F.forEach((f) => { if (f.up) { f.cam.up.set(...f.up); f.cam.lookAt(142, 0, MACHINE.z); } });
  return F;
}

function drawFeed(f, w, h, t, canvas) {
  const raw = f._raw ||= Object.assign(document.createElement('canvas'), { width: w, height: h });
  if (f.flood !== undefined) grey.flood.visible = !!f.flood;
  grey.word.visible = !!f.word;
  // The side-on camera sits beyond the right wall: the panel and its cables would block it.
  grey.room.shell.panel.visible = !f.word;
  grey.room.shell.cables.slice(0, 2).forEach((c) => { c.visible = !f.word; });
  paintScreens(f.scene.shell, t);
  renderFeed(f.scene.scene, f.cam, w, h, raw);
  grey.flood.visible = false; grey.word.visible = false;
  barrel(raw, canvas, 0.14);
  const g = canvas.getContext('2d');
  overlay(g, { label: f.label, t: t + f.label.charCodeAt(4) * 0.37, w, h, s: w / W });
}

// ---------- the monitor wall ----------
function buildWall() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(P.burgundy);
  scene.environment = envMap;
  scene.environmentIntensity = 0.35;
  const key = new THREE.DirectionalLight(0xfff0e6, 1.0);
  key.position.set(-300, 500, 600);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -300, right: 300, top: 300, bottom: -300, near: 50, far: 2000 });
  key.shadow.radius = 8; key.shadow.blurSamples = 16;
  scene.add(key);
  scene.add(new THREE.HemisphereLight(0xffe6e6, 0x3a0c18, 0.5));

  const back = new THREE.Mesh(new THREE.PlaneGeometry(2000, 1400), mat.matte(P.burgundy, 0.85));
  back.receiveShadow = true;
  scene.add(back);
  // Rack frame behind the monitors: dusty pink panel.
  const gridW = COLS * (SCR_W + BEZ * 2) + (COLS - 1) * GAP;
  const gridH = ROWS * (SCR_H + BEZ * 2) + (ROWS - 1) * GAP;
  const rack = new THREE.Mesh(new RoundedBoxGeometry(gridW + 26, gridH + 26, 6, 4, 3), mat.matte(P.pinkDeep, 0.8));
  rack.userData.rack = true;
  rack.position.set(0, 0, 3); rack.receiveShadow = rack.castShadow = true;
  scene.add(rack);

  monitors = [];
  const cellW = SCR_W + BEZ * 2, cellH = SCR_H + BEZ * 2;
  const x0 = -gridW / 2 + cellW / 2, y0 = gridH / 2 - cellH / 2;
  const used = new Set();
  // Hero: a 2x2 block in the middle.
  const heroCells = [[3, 1], [4, 1], [3, 2], [4, 2]];
  heroCells.forEach(([c, r]) => used.add(`${c},${r}`));
  const addMonitor = (cx, cy, w, h, feed) => {
    const housing = new THREE.Mesh(new RoundedBoxGeometry(w + BEZ * 2, h + BEZ * 2, 10, 4, 3), mat.plastic(P.cream, 0.45));
    housing.position.set(cx, cy, 12);
    housing.castShadow = housing.receiveShadow = true;
    scene.add(housing);
    const fw = Math.round(w * 9), fh = Math.round(h * 9);
    const canvas = Object.assign(document.createElement('canvas'), { width: fw, height: fh });
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    screen.position.set(cx, cy, 17.1);
    scene.add(screen);
    // Glass: a faint glossy sheet over each screen.
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.035, roughness: 0.05, clearcoat: 1 }));
    glass.position.set(cx, cy, 17.4);
    scene.add(glass);
    // Little status LED.
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 8), mat.emissive(P.orange));
    led.position.set(cx + w / 2 - 1, cy - h / 2 - BEZ / 2, 17.2);
    scene.add(led);
    monitors.push({ canvas, tex, feed, fw, fh });
  };
  const heroCx = x0 + (cellW + GAP) * 3.5, heroCy = y0 - (cellH + GAP) * 1.5;
  addMonitor(heroCx, heroCy, cellW * 2 + GAP - BEZ * 2, cellH * 2 + GAP - BEZ * 2, feeds[0]);
  let k = 1;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (used.has(`${c},${r}`)) continue;
    addMonitor(x0 + c * (cellW + GAP), y0 - r * (cellH + GAP), SCR_W, SCR_H, feeds[1 + ((r * 3 + c * 5 + k++) % (feeds.length - 1))]);
  }
  // Foreground: the edge of a control desk, cream with ice-blue keys.
  const desk = new THREE.Group();
  const top = new THREE.Mesh(new RoundedBoxGeometry(520, 10, 90, 4, 4), mat.plastic(P.cream, 0.5));
  top.castShadow = top.receiveShadow = true;
  desk.add(top);
  const kr = rng(3);
  for (let i = 0; i < 26; i++) {
    const key2 = new THREE.Mesh(new RoundedBoxGeometry(9, 3, 7, 2, 1), mat.plastic(i % 7 === 0 ? P.orange : P.ice, 0.4));
    key2.position.set(-150 + (i % 13) * 23 + kr() * 2, 6, -18 + Math.floor(i / 13) * 14);
    key2.castShadow = true;
    desk.add(key2);
  }
  desk.position.set(0, -gridH / 2 - 120, 230);
  desk.rotation.x = 0.35;
  scene.add(desk);
  const camW = new THREE.PerspectiveCamera(30, W / H, 5, 6000);
  return { scene, cam: camW, gridW, gridH, heroCx, heroCy };
}

export default {
  start: 29,
  end: 34,
  draw(ctx, t, frame) {
    if (!wall) { feeds = buildFeeds(); wall = buildWall(); }
    const lt = t - T0;
    // Paint every monitor (each feed is its own live render).
    const cache = new Map();
    for (const m of monitors) {
      const key = `${m.feed.label}|${m.fw}`;
      if (!cache.has(key)) { drawFeed(m.feed, m.fw, m.fh, t, m.canvas); cache.set(key, m.canvas); }
      else m.canvas.getContext('2d').drawImage(cache.get(key), 0, 0);
      m.tex.needsUpdate = true;
    }
    // One continuous pull-back from the hero screen to the whole wall (slowed).
    const p = ease.inOutCubic(prog(lt, 0.4, 4.2));
    const near = 120, far = 800;
    const d = near + (far - near) * p;
    const cx = THREE.MathUtils.lerp(wall.heroCx, 0, p), cy = THREE.MathUtils.lerp(wall.heroCy, -30, p);
    wall.cam.position.set(cx + 18 * p, cy - 20 * p, d);
    wall.cam.lookAt(cx, cy + 6 * p, 0);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(renderShot({ scene: wall.scene, cam: wall.cam }, { focus: d - 12, aperture: 0.00003, maxblur: 0.008 }), 0, 0, W, H);
    vignette(ctx, 0.3);
    grain(ctx, frame, 0.05);

    // Type, floated in front of the wall.
    const TR = -0.035, M = 46;
    const a = [sans('This video?', C.white)];
    const b = [sans('Made with AI.', C.white)];
    const c = [ital('Every frame.', C.white, { tracking: -0.01 })];
    const sa = fitRuns(a, W - M * 2, TR), sb = fitRuns(b, W - M * 2, TR), sc = fitRuns(c, W * 0.7, -0.01);
    const rows = [
      { runs: a, s: sa, at: 0.15 }, { runs: b, s: sb, at: 1.5 }, { runs: c, s: sc, at: 2.7, tr: -0.01 },
    ];
    rows.forEach((r) => { r.m = measureRuns(r.runs, r.s, r.tr ?? TR); });
    rows[0].y = 64;
    rows[2].y = H - 70 - rows[2].m.asc - rows[2].m.desc;
    rows[1].y = rows[2].y - 10 - rows[1].m.asc - rows[1].m.desc;
    for (const r of rows) {
      const k = ease.outExpo(prog(lt, r.at, r.at + 0.45));
      if (k <= 0) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, r.y - 10, W, r.m.asc + r.m.desc + 30);
      ctx.clip();
      ctx.shadowColor = 'rgba(30,4,12,0.55)';
      ctx.shadowBlur = 30; ctx.shadowOffsetY = 6;
      const x = r === rows[2] ? W - M - r.m.width - r.m.left : M - r.m.left;
      drawRuns(ctx, r.runs, r.s, x, r.y + r.m.asc + (1 - k) * (r.m.asc + r.m.desc + 20), r.tr ?? TR);
      ctx.restore();
    }
  },
};
