// 8 — "This video? Made with AI. Every frame."
// The machine now produces glossy, colourful shapes. One continuous pull-back
// until the room is a single screen in a wall of security monitors, each showing
// a different camera feed from the video, all still moving.
import { TX, panCamera, W, H, C, sans, ital, grot, news, fitRuns, measureRuns, drawRuns, ease, prog, rng, grain, vignette } from '../lib.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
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

export function glossyRoom() {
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
  scene.background = new THREE.Color('#2E46A6');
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

  const back = new THREE.Mesh(new THREE.PlaneGeometry(2000, 1400), mat.matte('#3550B8', 0.92));
  back.receiveShadow = true;
  scene.add(back);
  // Rack frame behind the monitors: dusty pink panel.
  const gridW = COLS * (SCR_W + BEZ * 2) + (COLS - 1) * GAP;
  const gridH = ROWS * (SCR_H + BEZ * 2) + (ROWS - 1) * GAP;
  const rack = new THREE.Mesh(new RoundedBoxGeometry(gridW + 26, gridH + 26, 6, 4, 3), mat.matte('#1C2A66', 0.6));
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
  // The booth around the wall: glossy burgundy floor, pink side walls,
  // a strip light, a desk with a keyboard, a lamp and a mug, an empty chair.
  const FY = -165; // floor height relative to the monitor-wall centre
  const mirror = new Reflector(new THREE.PlaneGeometry(700, 800), { textureWidth: 1024, textureHeight: 1024, color: 0x3e3e3e, clipBias: 0.003 });
  mirror.rotation.x = -Math.PI / 2; mirror.position.set(0, FY, 380);
  scene.add(mirror);
  const lacquer = new THREE.Mesh(new THREE.PlaneGeometry(700, 800), new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#14204F'), roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.86 }));
  lacquer.rotation.x = -Math.PI / 2; lacquer.position.set(0, FY + 0.3, 380); lacquer.receiveShadow = true;
  scene.add(lacquer);
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(800, 330), mat.matte('#2B44A0', 0.95));
    side.rotation.y = -sx * Math.PI / 2; side.position.set(sx * 300, FY + 165, 380); side.receiveShadow = true;
    scene.add(side);
  }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(700, 800), mat.matte(P.cream, 0.95));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, FY + 330, 380);
  scene.add(ceil);
  const tube = new THREE.Mesh(new THREE.BoxGeometry(14, 3, 200), mat.emissive('#FFFBF2'));
  tube.position.set(0, FY + 326, 140); // (kept off: reads as a stray beam from this angle)
  const glow = new THREE.PointLight(0xfff4ea, 2600, 700, 1.4); glow.position.set(0, FY + 290, 260); scene.add(glow);

  const desk = new THREE.Group();
  const top = new THREE.Mesh(new RoundedBoxGeometry(340, 6, 84, 4, 2.5), mat.plastic(P.cream, 0.5));
  top.position.y = 76; top.castShadow = top.receiveShadow = true; desk.add(top);
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new RoundedBoxGeometry(6, 74, 70, 2, 2), mat.plastic(P.cream, 0.5));
    leg.position.set(sx * 160, 37, 0); leg.castShadow = true; desk.add(leg);
  }
  const kr = rng(3);
  const kb = new THREE.Mesh(new RoundedBoxGeometry(92, 4, 30, 3, 1.5), mat.plastic(P.iceDeep, 0.45));
  kb.position.set(-10, 81, 8); kb.castShadow = true; desk.add(kb);
  for (let i = 0; i < 28; i++) {
    const key2 = new THREE.Mesh(new RoundedBoxGeometry(5.6, 2, 5.6, 2, 0.8), mat.plastic(i % 9 === 0 ? P.orange : P.ice, 0.4));
    key2.position.set(-50 + (i % 14) * 6.3 + kr() * 0.3, 83.5, 1 + Math.floor(i / 14) * 7);
    desk.add(key2);
  }
  // Lamp: red-orange, bent arm, glowing shade.
  const lamp = new THREE.Group();
  const lm = mat.gloss(P.orange, 0.3);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(9, 10, 3, 32), lm); base.position.y = 80.5; lamp.add(base);
  const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 42, 12), lm); arm1.position.set(0, 100, 0); arm1.rotation.z = 0.35; lamp.add(arm1);
  const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 34, 12), lm); arm2.position.set(-14, 124, 0); arm2.rotation.z = -1.1; lamp.add(arm2);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(9, 14, 32, 1, true), new THREE.MeshPhysicalMaterial({ color: new THREE.Color(P.orange), roughness: 0.3, clearcoat: 1, side: THREE.DoubleSide }));
  shade.position.set(-30, 124, 0); shade.rotation.z = 2.3; lamp.add(shade);
  const bulb = new THREE.PointLight(0xffb27a, 900, 160, 1.6); bulb.position.set(-34, 118, 0); lamp.add(bulb);
  lamp.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  lamp.position.set(130, 0, -10);
  desk.add(lamp);
  // Mug.
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.2, 10, 32), mat.plastic(P.cream, 0.4));
  mug.position.set(-120, 84, 12); mug.castShadow = true; desk.add(mug);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.8, 10, 20), mat.plastic(P.cream, 0.4));
  handle.position.set(-115, 84, 12); desk.add(handle);
  desk.position.set(0, FY, 150);
  scene.add(desk);

  // An empty office chair, pushed back from the desk.
  const chair = new THREE.Group();
  const cm = mat.plastic('#E4472A', 0.45), chromeM = new THREE.MeshStandardMaterial({ color: 0xd8d8d8, metalness: 1, roughness: 0.2 });
  const seat = new THREE.Mesh(new RoundedBoxGeometry(50, 9, 48, 4, 4), cm); seat.position.y = 50; chair.add(seat);
  const backr = new THREE.Mesh(new RoundedBoxGeometry(48, 54, 7, 4, 3.5), cm); backr.position.set(0, 88, 24); backr.rotation.x = -0.12; chair.add(backr);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 38, 16), chromeM); post.position.y = 28; chair.add(post);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(30, 3, 4), chromeM);
    spoke.position.set(Math.cos(a) * 15, 8, Math.sin(a) * 15); spoke.rotation.y = -a; chair.add(spoke);
    const caster = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 12), mat.plastic('#2a2526', 0.5));
    caster.position.set(Math.cos(a) * 29, 3.2, Math.sin(a) * 29); chair.add(caster);
  }
  chair.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  chair.position.set(40, FY, 290);
  chair.rotation.y = 0.5;
  scene.add(chair);

  const camW = new THREE.PerspectiveCamera(46, W / H, 5, 6000);
  return { scene, cam: camW, gridW, gridH, heroCx, heroCy };
}

export default {
  start: 29,
  end: 34,
  draw(ctx, t, frame) {
    if (!wall) { feeds = buildFeeds(); wall = buildWall(); }
    const lt = t - T0;
    // Paint every monitor (each feed is its own live render).
    const tf = Math.floor(t * 10) / 10;
    const fresh = tf !== wall.lastTf; wall.lastTf = tf;
    const cache = new Map();
    for (const m of monitors) {
      const key = `${m.feed.label}|${m.fw}`;
      if (!fresh) continue;
      if (!cache.has(key)) { drawFeed(m.feed, m.fw, m.fh, tf, m.canvas); cache.set(key, m.canvas); }
      else m.canvas.getContext('2d').drawImage(cache.get(key), 0, 0);
      m.tex.needsUpdate = true;
    }
    // One continuous pull-back from the hero screen to the whole wall (slowed).
    const p = ease.inOutCubic(prog(lt, 0.4, 4.2));
    // From the hero screen back to a wide shot of the whole security room.
    const from = new THREE.Vector3(wall.heroCx, wall.heroCy, 120), to = new THREE.Vector3(70, -20, 585);
    const lookFrom = new THREE.Vector3(wall.heroCx, wall.heroCy, 0), lookTo = new THREE.Vector3(-10, -38, 0);
    wall.cam.position.lerpVectors(from, to, p);
    wall.cam.lookAt(new THREE.Vector3().lerpVectors(lookFrom, lookTo, p));
    panCamera(wall.cam, TX.shift);
    const d = wall.cam.position.z;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(renderShot({ scene: wall.scene, cam: wall.cam }, { focus: d - 30, aperture: 0.000022, maxblur: 0.008 }), 0, 0, W, H);
    vignette(ctx, 0.3);
    grain(ctx, frame, 0.05);

    // Type, floated in front of the wall.
    const TR = -0.018, M = 46, O = C.orange;
    const a = [grot('This video', O), grot('?', O)];
    const b = [grot('Made with AI.', O)];
    const c = [news('Every frame.', O, { tracking: -0.01 })];
    const sa = fitRuns(a, W - M * 2, TR), sb = fitRuns(b, W - M * 2, TR), sc = fitRuns(c, W * 0.7, -0.01);
    const rows = [
      { runs: a, s: sa, at: 0.15 }, { runs: b, s: sb, at: 1.5 }, { runs: c, s: sc, at: 2.7, tr: -0.01 },
    ];
    rows.forEach((r) => { r.m = measureRuns(r.runs, r.s, r.tr ?? TR); });
    rows[0].y = 64;
    rows[2].y = H - 70 - rows[2].m.asc - rows[2].m.desc;
    rows[1].y = rows[2].y - 10 - rows[1].m.asc - rows[1].m.desc;
    { // where "?" will sit once the line has landed (for the match cut)
      const r = rows[0], word = measureRuns([a[0]], r.s, TR);
      TX.marks.q = { x: M - r.m.left + word.advance + TX.shift, y: r.y + r.m.asc, size: r.s, family: a[1].family, weight: 900, tracking: TR, color: O };
    }
    ctx.save(); ctx.translate(TX.shift, 0);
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
      const yy = r.y + r.m.asc + (1 - k) * (r.m.asc + r.m.desc + 20);
      if (r.runs === a) {
        const word = measureRuns([a[0]], r.s, TR);
        drawRuns(ctx, [a[0]], r.s, x, yy, TR);
        if (!TX.hide.q) drawRuns(ctx, [a[1]], r.s, x + word.advance, yy, TR);
      } else drawRuns(ctx, r.runs, r.s, x, yy, r.tr ?? TR);
      ctx.restore();
    }
    ctx.restore();
  },
};
