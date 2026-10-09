// 4 — "And somehow, someone approved it."
// Shot: top-down over a tabletop, slight perspective, slow drift and turn.
// The slip prints up into frame; abstract objects rest on / hover over the table.
// Then the APPROVED stamp hits the screen itself — over slip and background.
import { W, H, C, F, font, ease, prog, lerp, rng, offscreen, grain, vignette } from '../lib.js';
import { THREE, makeShot, renderShot, px, chrome, gloss, coil } from '../gl.js';
import { drawStamp, stampJolt } from '../stamp.js';

const T0 = 11;
export const STAMP_AT = 12.9;
const PW = 600, PH = 1010, RES = 2; // slip size (px) and texture resolution
const LINES = ['And somehow,', 'someone', 'approved it.'];
const TEXT_TOP = 262, TEXT_LH = 74;

let shot, slip, slipTex, paperBase, liveC, liveG, objs;

function buildPaper() {
  const [c, g] = offscreen(PW * RES, (PH + 30) * RES);
  g.scale(RES, RES);
  const r = rng(44);
  g.beginPath();
  g.moveTo(0, 0); g.lineTo(PW, 0); g.lineTo(PW, PH);
  const teeth = 30;
  for (let i = teeth; i >= 0; i--) g.lineTo((i / teeth) * PW, PH + (i % 2 ? 14 : 0));
  g.closePath();
  g.fillStyle = C.paper;
  g.fill();
  g.save();
  g.clip();
  const v = g.createLinearGradient(0, 0, 0, PH);
  v.addColorStop(0, 'rgba(255,255,255,0.5)');
  v.addColorStop(1, 'rgba(120,110,95,0.08)');
  g.fillStyle = v; g.fillRect(0, 0, PW, PH + 30);
  for (let i = 0; i < 3200; i++) {
    g.fillStyle = `rgba(80,70,60,${r() * 0.06})`;
    g.fillRect(r() * PW, r() * (PH + 20), 1 + r() * 1.5, 1);
  }
  g.restore();

  const ink = '#1A1816';
  g.fillStyle = ink;
  const L = 48, R = PW - 48;
  for (let x = L; x < R; x += 22) { g.beginPath(); g.arc(x + 4, 56, 3, 0, 7); g.fill(); }
  g.font = font(F.mono, 22, { weight: 700 });
  g.fillText('No. 000411', L, 112);
  g.textAlign = 'right'; g.fillText('11:04:15', R, 112);
  g.font = font(F.mono, 18);
  g.textAlign = 'left'; g.fillText('09.10.2026', L, 146);
  g.textAlign = 'right'; g.fillText('01 / 01', R, 146);
  g.textAlign = 'left';
  const dashed = (y) => {
    g.save(); g.setLineDash([8, 7]); g.lineWidth = 2; g.strokeStyle = ink;
    g.beginPath(); g.moveTo(L, y); g.lineTo(R, y); g.stroke(); g.restore();
  };
  dashed(186);
  const rowsTop = TEXT_TOP + TEXT_LH * LINES.length + 40;
  dashed(rowsTop - 30);
  const rr = rng(9);
  for (let i = 0; i < 6; i++) {
    const y = rowsTop + i * 42;
    g.font = font(F.mono, 20);
    g.fillText(String(i + 1).padStart(2, '0'), L, y + 16);
    g.fillRect(L + 52, y, 140 + rr() * 200, 18);
    const pw = 60 + rr() * 40;
    g.fillRect(R - pw, y, pw, 18);
  }
  const totY = rowsTop + 6 * 42 + 22;
  g.fillRect(L, totY, R - L, 4);
  g.fillRect(L, totY + 10, R - L, 2);
  g.fillRect(L, totY + 34, 180, 26);
  g.fillRect(R - 150, totY + 34, 150, 26);
  const by = totY + 110;
  let x = L;
  const br = rng(3);
  while (x < R - 6) {
    const bw = 2 + Math.floor(br() * 4);
    if (br() > 0.35) g.fillRect(x, by, bw, 92);
    x += bw + 1 + Math.floor(br() * 3);
  }
  g.font = font(F.mono, 18);
  g.textAlign = 'center';
  g.fillText('0  411  0910  2026  1115', PW / 2, by + 122);
  paperBase = c;
}

function buildSlip() {
  [liveC, liveG] = offscreen(PW * RES, (PH + 30) * RES);
  slipTex = new THREE.CanvasTexture(liveC);
  slipTex.colorSpace = THREE.SRGBColorSpace;
  slipTex.anisotropy = 8;
  // Thermal paper never lies flat: a soft wave and a curl at the torn end.
  const geo = new THREE.PlaneGeometry(PW, PH + 30, 30, 90);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const v = 0.5 - y / (PH + 30); // 0 top .. 1 bottom
    const curl = Math.pow(Math.max(0, v - 0.78) / 0.22, 2) * 60;
    const lift = Math.pow(Math.max(0, 0.12 - v) / 0.12, 2) * 18;
    const wave = 6 + Math.sin(v * 7.5 + 0.6) * 5 + Math.sin(x / 120) * 1.5;
    p.setZ(i, curl + lift + wave);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    map: slipTex, color: 0xE9E6E0, roughness: 0.92, metalness: 0, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide,
  });
  slip = new THREE.Mesh(geo, mat);
  slip.castShadow = true;
  slip.receiveShadow = true;
  slip.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: slipTex, alphaTest: 0.5 });
  shot.scene.add(slip);
}

function buildObjects() {
  const mk = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    const [wx, wy] = px(x, y);
    m.position.set(wx, wy, z);
    m.userData.home = m.position.clone();
    m.castShadow = true;
    m.receiveShadow = true;
    shot.scene.add(m);
    return m;
  };
  objs = {
    // Resting on the table, around the slip.
    torus: mk(new THREE.TorusGeometry(100, 28, 64, 160), chrome(), 135, 330, 40),
    pill: mk(new THREE.CapsuleGeometry(46, 120, 16, 48), gloss(C.paper, 0.18), 950, 1060, 48),
    knob: mk(new THREE.TorusKnotGeometry(88, 30, 320, 48, 2, 3), gloss(C.burgundy, 0.2), 150, 1150, 130),
    bead: mk(new THREE.SphereGeometry(38, 64, 48), chrome(), 975, 720, 40),
    // Hovering close to the lens: the defocused foreground layer.
    coil: mk(coil({ radius: 52, turns: 7, length: 330, tube: 15 }), gloss(C.orange, 0.22), 930, 250, 620),
  };
}

function updateSlip(lt) {
  const g = liveG;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, liveC.width, liveC.height);
  g.drawImage(paperBase, 0, 0);
  g.scale(RES, RES);
  const total = LINES.join('').length;
  const shown = Math.floor(prog(lt, 0.45, 1.25) * total);
  g.fillStyle = '#141210';
  g.font = font(F.mono, 60, { weight: 700 });
  g.letterSpacing = '-3px';
  let used = 0;
  LINES.forEach((ln, i) => {
    const n = Math.max(0, Math.min(ln.length, shown - used));
    used += ln.length;
    g.fillText(ln.slice(0, n), 46, TEXT_TOP + i * TEXT_LH);
  });
  g.letterSpacing = '0px';
  slipTex.needsUpdate = true;
}

export default {
  start: 11,
  end: 15,
  draw(ctx, t, frame) {
    if (!shot) {
      shot = makeShot({ bg: C.greyCool, shadow: 0.26, lightDir: [-0.5, 0.7, 1], soft: 14 });
      buildPaper(); buildSlip(); buildObjects();
    }
    const lt = t - T0;
    const p = lt / 4;

    // Slip prints up from the bottom edge of frame and settles at a slight angle.
    const e = ease.outExpo(prog(lt, 0, 0.6));
    const [sx, sy] = px(W / 2 + 10, lerp(H + 700, 160 + (PH + 30) / 2, e));
    slip.position.set(sx, sy, 14);
    slip.rotation.z = lerp(-0.12, -0.045, e);
    updateSlip(lt);

    // Objects: drift in from outside frame, then idle (slow turns, tiny float).
    const enter = ease.outExpo(prog(lt, 0.05, 0.7));
    for (const [name, o] of Object.entries(objs)) {
      const h = o.userData.home;
      const dir = new THREE.Vector3(h.x, h.y, 0).normalize();
      const out = (1 - enter) * 800;
      o.position.set(h.x + dir.x * out, h.y + dir.y * out, h.z);
      const s = lt;
      switch (name) {
        case 'torus': o.rotation.set(0.35 + s * 0.12, -0.45 + s * 0.18, 0.2); break;
        case 'pill': o.rotation.set(1.45, 0.2, -0.7 + s * 0.12); break;
        case 'knob': o.rotation.set(s * 0.18, s * 0.14, 0); break;
        case 'bead': o.position.z = h.z + Math.sin(s * 2.4) * 6; break;
        case 'coil': o.rotation.set(0.25, s * 0.5, -0.55); o.position.y += Math.sin(s * 1.7) * 8; break;
      }
    }

    // Camera: top-down with a little perspective, drifting and turning a few degrees.
    // On impact, a single small dip toward the table.
    const jolt = stampJolt(t, STAMP_AT);
    shot.aim([0, -10, 0], {
      dist: shot.homeZ * (1.04 - 0.05 * ease.inOutCubic(p)) - jolt * 30,
      pitch: -17 + 3 * p,
      yaw: 3 - 5 * p,
      roll: -2.5 + 2 * p,
    });

    const dist = shot.cam.position.length();
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(renderShot(shot, { focus: dist, aperture: 0.000016, maxblur: 0.014 }), 0, 0, W, H);
    vignette(ctx, 0.22);

    // The stamp lands on the screen surface — it does not move with the camera.
    drawStamp(ctx, t, STAMP_AT, { x: 575, y: 735, width: 900, rot: -0.17 });
    grain(ctx, frame, 0.07);
  },
};
