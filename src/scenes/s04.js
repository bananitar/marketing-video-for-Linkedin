// 4 — "And somehow, someone approved it."
// A printed approval slip on light grey, floating abstract objects, a stamp hit.
import {
  W, H, C, F, font, ease, prog, lerp, rng, offscreen, grain, drawWithShadow,
} from '../lib.js';
import {
  THREE, studioScene, pixelCamera, px, render, chrome, gloss, coil,
} from '../gl.js';

const T0 = 11;
const STAMP_AT = 12.85;
const PW = 600, PH = 1010; // paper size

const LINES = ['And somehow,', 'someone', 'approved it.'];
const TEXT_TOP = 262, TEXT_LH = 74;

let paper, stamp, scene3d, cam, objs;

function buildPaper() {
  const [c, g] = offscreen(PW, PH + 30);
  const r = rng(44);
  // Torn zigzag bottom edge.
  g.beginPath();
  g.moveTo(0, 0); g.lineTo(PW, 0); g.lineTo(PW, PH);
  const teeth = 30;
  for (let i = teeth; i >= 0; i--) {
    const x = (i / teeth) * PW;
    g.lineTo(x, PH + (i % 2 ? 14 : 0));
  }
  g.closePath();
  g.fillStyle = C.paper;
  g.fill();
  g.save();
  g.clip();
  // Paper tone: faint vertical falloff and a horizontal fold crease.
  const v = g.createLinearGradient(0, 0, 0, PH);
  v.addColorStop(0, 'rgba(255,255,255,0.5)');
  v.addColorStop(1, 'rgba(120,110,95,0.10)');
  g.fillStyle = v; g.fillRect(0, 0, PW, PH + 30);
  const fy = PH * 0.58;
  const fold = g.createLinearGradient(0, fy - 40, 0, fy + 40);
  fold.addColorStop(0, 'rgba(0,0,0,0)');
  fold.addColorStop(0.48, 'rgba(90,80,70,0.10)');
  fold.addColorStop(0.5, 'rgba(255,255,255,0.7)');
  fold.addColorStop(0.56, 'rgba(0,0,0,0)');
  g.fillStyle = fold; g.fillRect(0, fy - 40, PW, 80);
  // Fibre speckle.
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(80,70,60,${r() * 0.06})`;
    g.fillRect(r() * PW, r() * (PH + 20), 1 + r() * 1.5, 1);
  }
  g.restore();

  const ink = '#1A1816';
  g.fillStyle = ink;
  const L = 48, R = PW - 48;
  g.textBaseline = 'alphabetic';

  // Header: perforation dots and serial numerals.
  g.font = font(F.mono, 18);
  for (let x = L; x < R; x += 22) { g.beginPath(); g.arc(x + 4, 56, 3, 0, 7); g.fill(); }
  g.font = font(F.mono, 22, { weight: 700 });
  g.fillText('No. 000411', L, 112);
  g.textAlign = 'right';
  g.fillText('11:04:15', R, 112);
  g.textAlign = 'left';
  g.font = font(F.mono, 18);
  g.fillText('09.10.2026', L, 146);
  g.textAlign = 'right';
  g.fillText('01 / 01', R, 146);
  g.textAlign = 'left';

  const dashed = (y, dash = [8, 7], lw = 2) => {
    g.save(); g.setLineDash(dash); g.lineWidth = lw; g.strokeStyle = ink;
    g.beginPath(); g.moveTo(L, y); g.lineTo(R, y); g.stroke(); g.restore();
  };
  dashed(186);

  // Redacted line items: black bars where the line items would be.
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

  // Barcode + numerals.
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
  g.textAlign = 'left';
  paper = c;
}

function buildStamp() {
  const sw = 500, sh = 168;
  const [c, g] = offscreen(sw + 20, sh + 20);
  g.translate(10, 10);
  g.strokeStyle = C.orange; g.fillStyle = C.orange;
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  g.lineWidth = 9; rr(4, 4, sw - 8, sh - 8, 18); g.stroke();
  g.lineWidth = 3; rr(20, 20, sw - 40, sh - 40, 10); g.stroke();
  let fs = 100;
  g.font = font(F.sans, fs);
  g.letterSpacing = '1px';
  fs *= (sw - 90) / g.measureText('APPROVED').width;
  g.font = font(F.sans, fs);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('APPROVED', sw / 2, sh / 2 + 6);
  // Distress: knock out speckles and dry-ink streaks.
  g.globalCompositeOperation = 'destination-out';
  const r = rng(21);
  for (let i = 0; i < 1400; i++) {
    g.globalAlpha = 0.3 + r() * 0.7;
    g.beginPath();
    g.arc(r() * sw, r() * sh, r() * r() * 4 + 0.4, 0, 7);
    g.fill();
  }
  for (let i = 0; i < 14; i++) {
    g.globalAlpha = 0.15 + r() * 0.25;
    g.fillRect(r() * sw, r() * sh, 40 + r() * 160, 1 + r() * 2);
  }
  stamp = c;
}

function build3d() {
  scene3d = studioScene();
  cam = pixelCamera();
  const mk = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    const [wx, wy] = px(x, y);
    m.position.set(wx, wy, z);
    m.userData.home = m.position.clone();
    scene3d.add(m);
    return m;
  };
  objs = {
    // Behind the slip
    torus: mk(new THREE.TorusGeometry(100, 28, 64, 160), chrome(), 120, 330, -120),
    pill: mk(new THREE.CapsuleGeometry(46, 120, 16, 48), gloss(C.paper, 0.18), 930, 1080, -200),
    // In front of the slip
    coil: mk(coil({ radius: 52, turns: 7, length: 330, tube: 15 }), gloss(C.orange, 0.22), 905, 300, 140),
    knob: mk(new THREE.TorusKnotGeometry(88, 30, 320, 48, 2, 3), gloss(C.burgundy, 0.2), 150, 1150, 120),
    bead: mk(new THREE.SphereGeometry(38, 64, 48), chrome(), 960, 760, 200),
  };
  objs.back = [objs.torus, objs.pill];
  objs.front = [objs.coil, objs.knob, objs.bead];
}

function animate3d(t, impact) {
  const lt = t - T0;
  const enter = ease.outExpo(prog(lt, 0, 0.6));
  const kick = impact; // 0..1 decaying impulse at stamp
  for (const [name, o] of Object.entries(objs)) {
    if (!o.isMesh) continue;
    const h = o.userData.home;
    // Fly in from outside the frame along a radial path.
    const dir = new THREE.Vector3(h.x, h.y, 0).normalize();
    const out = (1 - enter) * 700;
    const push = kick * 40;
    o.position.set(h.x + dir.x * (out + push), h.y + dir.y * (out + push), h.z);
    const spin = lt;
    switch (name) {
      case 'torus': o.rotation.set(0.35 + spin * 0.2, -0.45 + spin * 0.3, 0.2); break;
      case 'pill': o.rotation.set(0.4, 0.2, -0.7 + spin * 0.4); break;
      case 'coil': o.rotation.set(0.25, spin * 0.9, -0.55 + Math.sin(spin * 2) * 0.05); break;
      case 'knob': o.rotation.set(spin * 0.3, spin * 0.25, 0); break;
      case 'bead': o.position.y += Math.sin(spin * 3) * 10; break;
    }
    const s = 1 + kick * 0.06;
    o.scale.setScalar(s);
  }
}

function layer(ctx, list) {
  for (const o of [...objs.back, ...objs.front]) o.visible = list.includes(o);
  drawWithShadow(ctx, render(scene3d, cam), { dx: 14, dy: 30, blur: 22, alpha: 0.22 });
}

export default {
  start: 11,
  end: 15,
  draw(ctx, t, frame) {
    if (!paper) { buildPaper(); buildStamp(); build3d(); }
    const lt = t - T0;
    const impact = t >= STAMP_AT ? Math.exp(-(t - STAMP_AT) * 9) : 0;

    ctx.fillStyle = C.greyCool;
    ctx.fillRect(0, 0, W, H);
    // Very soft studio light falloff on the backdrop.
    const bg = ctx.createRadialGradient(W * 0.45, H * 0.35, 50, W * 0.5, H * 0.5, H * 0.85);
    bg.addColorStop(0, 'rgba(255,255,255,0.35)');
    bg.addColorStop(1, 'rgba(0,0,0,0.10)');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    // Camera shake on impact.
    const shake = impact * 10;
    ctx.save();
    ctx.translate(Math.sin(t * 90) * shake, Math.cos(t * 70) * shake);

    animate3d(t, impact);
    layer(ctx, objs.back);

    // Slip slides up from below with a slight settle in rotation.
    const e = ease.outExpo(prog(lt, 0, 0.55));
    const py = lerp(H + 80, 150, e) + impact * 12;
    const rot = lerp(-0.2, -0.045, e);
    const pxx = (W - PW) / 2 + 10;
    const live = buildLive(lt);

    ctx.save();
    ctx.translate(pxx + PW / 2, py + PH / 2);
    ctx.rotate(rot);
    ctx.translate(-PW / 2, -PH / 2);
    // Shadow of the slip on the backdrop.
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.filter = 'blur(26px) brightness(0)';
    ctx.drawImage(paper, 18, 34);
    ctx.restore();
    ctx.drawImage(live, 0, 0);
    ctx.restore();

    layer(ctx, objs.front);
    ctx.restore();
    grain(ctx, frame, 0.07);
  },
};

// The paper plus the parts that animate on it (printed line, stamp).
let liveC, liveG;
function buildLive(lt) {
  if (!liveC) [liveC, liveG] = offscreen(PW, PH + 30);
  const g = liveG;
  g.clearRect(0, 0, PW, PH + 30);
  g.drawImage(paper, 0, 0);
  // The line "prints" character by character, fast.
  const total = LINES.join('').length;
  const shown = Math.floor(prog(lt, 0.35, 1.25) * total);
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
  // Stamp: drops in oversized, slams flat, ink multiplies into the paper.
  const st = lt - (STAMP_AT - T0);
  if (st > -0.12) {
    const k = prog(st, -0.12, 0);
    const s = lerp(2.4, 1, ease.inExpo(k));
    g.save();
    g.globalCompositeOperation = 'multiply';
    g.globalAlpha = k < 1 ? 0.35 + 0.5 * k : 0.92;
    g.translate(PW / 2 + 30, TEXT_TOP + 150);
    g.rotate(-0.24);
    g.scale(s, s);
    g.drawImage(stamp, -stamp.width / 2, -stamp.height / 2);
    g.restore();
  }
  return liveC;
}
