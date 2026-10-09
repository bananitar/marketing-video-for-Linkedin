// 5 — "That's not artificial intelligence. That's a shortage of the regular kind."
// Orange poster: the machine on an orange seamless, huge white type wrapped on
// a curved band behind it, tech guide lines and micro labels.
// Fonts: Anton (wrapped), Inter Tight + Newsreader Italic (bottom), Space Mono (micro).
import { shotAt, W, H, C, F, font, fitRuns, measureRuns, drawRuns, grot, news, ease, prog, grain } from '../lib.js';
import * as THREE from 'three';
import { renderShot, envMap } from '../gl.js';
import { buildMachine, MACHINE, P } from '../room/room.js';

const T0 = 15;
const ORANGE = '#E4472A';
let set, band, fontsReady;

function bandTexture() {
  const c = document.createElement('canvas'); c.width = 4096; c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  const lines = ['THAT’S NOT', 'ARTIFICIAL', 'INTELLIGENCE.'];
  // Each half of the band carries the line once (left and right of the machine).
  for (let half = 0; half < 2; half++) {
    lines.forEach((l, i) => {
      let fs = 300;
      g.font = `400 ${fs}px "Anton"`;
      fs *= 1500 / g.measureText(l).width;
      fs = Math.min(fs, 300);
      g.font = `400 ${fs}px "Anton"`;
      const w = g.measureText(l).width;
      g.fillText(l, half * 2048 + (2048 - w) / 2, 180 + i * 330);
    });
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; // read correctly from inside
  return t;
}

function build() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(ORANGE);
  scene.environment = envMap; scene.environmentIntensity = 0.5;
  const key = new THREE.DirectionalLight(0xfff1e6, 1.6);
  key.position.set(-300, 500, 400); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -400, right: 400, top: 400, bottom: -400, near: 50, far: 2000 });
  key.shadow.radius = 12; key.shadow.blurSamples = 20; key.shadow.bias = -0.0005;
  scene.add(key, key.target);
  scene.add(new THREE.HemisphereLight(0xffe0d0, 0xb03018, 0.6));
  // Orange seamless: floor that curves into the back wall.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ color: new THREE.Color(ORANGE), roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(4000, 3000), new THREE.MeshBasicMaterial({ color: new THREE.Color(ORANGE) }));
  back.position.set(0, 1400, -900); scene.add(back);

  const m = buildMachine(scene);
  m.group.position.set(0, 0, 0);
  m.tray.visible = false;
  scene.fog = new THREE.Fog(new THREE.Color(ORANGE), 1300, 2600);
  // Hopper interior, label, LEDs come with it.

  // The curved type band: the back half of a cylinder around the machine.
  band = new THREE.Mesh(
    new THREE.CylinderGeometry(300, 300, 300, 128, 1, true, Math.PI / 2, Math.PI),
    new THREE.MeshBasicMaterial({ map: bandTexture(), side: THREE.BackSide, transparent: true, toneMapped: false }),
  );
  band.position.set(0, 230, -40);
  scene.add(band);

  const cam = new THREE.PerspectiveCamera(34, W / H, 5, 8000);
  set = { scene, cam, machine: m };
}

function micro(ctx) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.5;
  for (const x of [W / 3, (2 * W) / 3]) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = font(F.mono, 17, { weight: 700 });
  ctx.textBaseline = 'top';
  ctx.fillText('05 / 10', 40, 40);
  ctx.textAlign = 'center'; ctx.fillText('15:00 — 20:00', W / 2, 40);
  ctx.textAlign = 'right'; ctx.fillText('1080 × 1350', W - 40, 40);
  // A small target mark at the machine's label.
  ctx.restore();
}

export default {
  start: 15,
  end: 20,
  async prepare() {
    if (fontsReady) return;
    document.fonts.add(await new FontFace('Anton', 'url(/assets/fonts/anton-latin-400-normal.woff2)').load());
    fontsReady = true;
  },
  draw(ctx, t, frame) {
    if (!set) build();
    const lt = t - T0, p = lt / 5;
    set.machine.leds.forEach((l, i) => { l.visible = Math.floor(t * 4 + i * 1.7) % 3 !== 0; });
    band.rotation.y = -0.06 + 0.12 * ease.inOutCubic(p); // the type slides around the machine
    const cam = set.cam;
    const sh = shotAt(t, [15, 16.6, 18.3], 20), q = sh.q;
    if (sh.i === 0) { cam.position.set(30 - 40 * q, 70, 1250 - 90 * q); cam.lookAt(0, 150, 0); }
    else if (sh.i === 1) { const a = -0.55 + 0.35 * q; cam.position.set(Math.sin(a) * 900, 18, Math.cos(a) * 900); cam.lookAt(0, 210, 0); }
    else { cam.position.set(-120 + 50 * q, 120, 470 - 50 * q); cam.lookAt(-20, 110, 0); }
    cam.updateMatrixWorld();
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(renderShot(set, { focus: cam.position.length(), aperture: 0, maxblur: 0.006 }), 0, 0, W, H);
    micro(ctx);
    // Bottom line, flat and front.
    const TR = -0.018, M = 46;
    const a = [grot('That’s a shortage of the', C.white)];
    const b = [news('regular', P.burgundy, { tracking: -0.01, scale: 1.15 }), grot(' kind.', C.white)];
    const sa = fitRuns(a, W - M * 2, TR), sb = fitRuns(b, W * 0.7, TR);
    const ma = measureRuns(a, sa, TR), mb = measureRuns(b, sb, TR);
    const yb = H - 70 - mb.desc, ya = yb - mb.asc - 14 - ma.desc;
    const e = ease.outExpo(prog(lt, 2.3, 2.7));
    if (e > 0) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, ya - ma.asc - 10, W, H); ctx.clip();
      drawRuns(ctx, a, sa, (W - ma.width) / 2 - ma.left, ya + (1 - e) * 200, TR);
      drawRuns(ctx, b, sb, (W - mb.width) / 2 - mb.left, yb + (1 - e) * 200, TR);
      ctx.restore();
    }
    grain(ctx, frame, 0.05);
  },
};
