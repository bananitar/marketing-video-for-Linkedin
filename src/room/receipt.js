// The approved receipt: paper artwork + the printed line, mapped onto a strip of
// paper that leaves the machine's top slot, runs over the edge and lies on the floor.
import * as THREE from 'three';
import { C, F, font, prog, rng, offscreen } from '../lib.js';

const PW = 600, PH = 1010, RES = 2;
const LINES = ['And somehow,', 'someone', 'approved it.'];
const TEXT_TOP = 262, TEXT_LH = 74;
let paperBase, liveC, liveG, slipTex;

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


// path: array of [x, y] points (cm) in the machine's x/y plane; paper width along z.
export function buildReceipt({ path, width = 60, floorY = 1.6 }) {
  const floorLen = width * (PH + 30) / PW;
  buildPaper();
  [liveC, liveG] = offscreen(PW * RES, (PH + 30) * RES);
  slipTex = new THREE.CanvasTexture(liveC);
  slipTex.colorSpace = THREE.SRGBColorSpace;
  slipTex.anisotropy = 16;
  const curve = new THREE.CatmullRomCurve3(path.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
  const N = 220, M = 12;
  const pts = curve.getSpacedPoints(N);
  const lens = [0];
  for (let i = 1; i <= N; i++) lens.push(lens[i - 1] + pts[i].distanceTo(pts[i - 1]));
  let floorStart = 0;
  for (let i = 0; i <= N; i++) if (pts[i].y < floorY) { floorStart = lens[i]; break; }
  if (floorY > 1e8) floorStart = 0;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const v = (lens[i] - floorStart) / floorLen; // receipt artwork lives on the floor run
    for (let j = 0; j <= M; j++) {
      const zz = (j / M - 0.5) * width;
      pos.push(pts[i].x, pts[i].y, zz);
      uv.push(1 - j / M, 1 - Math.min(1, Math.max(0, v)) * (PH + 30) / (PH + 30));
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    const a = i * (M + 1) + j, b = a + 1, c = a + M + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  slipTex.wrapS = slipTex.wrapT = THREE.ClampToEdgeWrapping;
  const mat = new THREE.MeshStandardMaterial({ map: slipTex, roughness: 0.85, side: THREE.DoubleSide, alphaTest: 0.5, transparent: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: slipTex, alphaTest: 0.5 });
  return mesh;
}

// Print progress: lt in seconds since printing started.
export function printReceipt(lt) { updateSlip(lt); }
