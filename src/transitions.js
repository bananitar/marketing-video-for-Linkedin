// Designed transitions between lines. Each gets the outgoing frame A, the incoming
// frame B (both 2D canvases) and progress p in 0..1 across the window.
import { W, H, C, ease, clamp, makeNoise } from './lib.js';
import { barrel, overlay } from './room/cctv.js';

const n1 = makeNoise(88);
let tmp, tg;
const scratch = () => { if (!tmp) { tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H; tg = tmp.getContext('2d'); } return tg; };

export const FX = {
  // Push-through portal: the camera dives into one grey sphere; inside it the
  // next world opens as a growing circle, the sphere's rim becomes a lens edge.
  portal(ctx, A, B, p, { x, y }) {
    const R = Math.hypot(W, H);
    if (p < 0.5) {
      const k = ease.inExpo(p / 0.5), s = 1 + k * 16;
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.translate(-x, -y);
      ctx.filter = `blur(${k * 4}px)`; ctx.drawImage(A, 0, 0); ctx.restore();
    } else {
      const k = ease.outExpo((p - 0.5) / 0.5);
      // finish the zoom on A underneath, then the circle opens onto B
      ctx.save(); ctx.translate(x, y); ctx.scale(17, 17); ctx.translate(-x, -y); ctx.filter = 'blur(4px)'; ctx.drawImage(A, 0, 0); ctx.restore();
      const r = 40 + k * R * 0.62;
      ctx.save(); ctx.beginPath(); ctx.arc(W / 2, H / 2, r, 0, 7); ctx.clip();
      const s = 1.35 - 0.35 * k;
      ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2);
      ctx.drawImage(B, 0, 0); ctx.restore();
      // glossy rim of the sphere around the opening
      ctx.save(); ctx.lineWidth = 26 * (1 - k) + 2; ctx.strokeStyle = `rgba(255,255,255,${0.55 * (1 - k)})`;
      ctx.beginPath(); ctx.arc(W / 2, H / 2, r, 0, 7); ctx.stroke(); ctx.restore();
    }
  },
  // Type as a window: the last word scales up until the next scene plays
  // through its letters, then the letters open out to full frame.
  window(ctx, A, B, p, { word, family, x, y, size }) {
    const k = ease.inOutCubic(p);
    ctx.drawImage(A, 0, 0);
    // dark overlay so the knockout reads
    ctx.fillStyle = `rgba(20,4,10,${0.85 * Math.min(1, p * 3)})`; ctx.fillRect(0, 0, W, H);
    const g = scratch(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    const s = 1 + Math.pow(k, 2.6) * 38;
    g.save(); g.translate(x + (W / 2 - x) * Math.min(1, k * 1.5), y + (H / 2 - y) * Math.min(1, k * 1.5)); g.scale(s, s);
    g.font = family.replace('SIZE', size); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000';
    g.fillText(word, 0, 0); g.restore();
    g.globalCompositeOperation = 'source-in'; g.drawImage(B, 0, 0); g.globalCompositeOperation = 'source-over';
    ctx.drawImage(tmp, 0, 0);
  },
  // The full stop drops off "suck." and the camera tilts down with it into
  // CAM01, where it lands on the chute as a grey sphere.
  fall(ctx, A, B, p, { x, y }) {
    const k = ease.inOutCubic(p), off = k * H;
    ctx.drawImage(A, 0, -off);
    ctx.drawImage(B, 0, H - off);
    // the falling stop: accelerates, shrinks into a sphere, cools from orange to grey
    const end = [505, 790];
    const fx = x + (end[0] - x) * k, fy = y + (end[1] - y) * Math.pow(p, 1.6) ;
    const sz = 64 - 40 * k;
    const col = (a, b2) => Math.round(a + (b2 - a) * k);
    const rgb = `rgb(${col(0xE4, 0x8F)},${col(0x47, 0x8D)},${col(0x2A, 0x89)})`;
    const g = ctx.createLinearGradient(0, fy - 260 * Math.sin(Math.PI * p), 0, fy);
    g.addColorStop(0, 'rgba(228,71,42,0)'); g.addColorStop(1, 'rgba(228,71,42,0.55)');
    ctx.fillStyle = g; ctx.fillRect(fx - sz / 2, fy - 260 * Math.sin(Math.PI * p), sz, 260 * Math.sin(Math.PI * p));
    ctx.fillStyle = rgb;
    ctx.beginPath(); ctx.roundRect(fx - sz / 2, fy - sz / 2, sz, sz, sz * 0.5 * k); ctx.fill();
  },
  // Pull back: the poster turns out to be printed on the door of the room.
  pullback(ctx, A, B, p, { rect }) {
    const k = ease.inOutCubic(p);
    ctx.drawImage(B, 0, 0);
    const [rx, ry, rw, rh] = rect;
    const x = rx * k, y = ry * k, w = W + (rw - W) * k, h = H + (rh - H) * k;
    ctx.save(); ctx.globalAlpha = 1 - Math.max(0, (k - 0.85) / 0.15);
    ctx.drawImage(A, x, y, w, h); ctx.restore();
  },
  // The orange full stop grows to fill the frame, then opens onto the next shot.
  iris(ctx, A, B, p, { x, y }) {
    const R = Math.hypot(W, H);
    if (p < 0.55) {
      const k = ease.inExpo(p / 0.55);
      ctx.drawImage(A, 0, 0);
      ctx.fillStyle = C.orange;
      const s = 18 + k * R * 1.1;
      ctx.fillRect(x - s / 2, y - s / 2, s, s);
    } else {
      const k = ease.outExpo((p - 0.55) / 0.45);
      ctx.fillStyle = C.orange; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.beginPath(); ctx.arc(W / 2, H / 2, k * R * 0.6, 0, 7); ctx.clip();
      ctx.drawImage(B, 0, 0); ctx.restore();
    }
  },
  // Horizontal smear, like a bad render, from one frame into the next.
  smear(ctx, A, B, p) {
    const src = p < 0.5 ? A : B, k = p < 0.5 ? p / 0.5 : 1 - (p - 0.5) / 0.5;
    ctx.drawImage(src, 0, 0);
    const n = 10;
    for (let i = 1; i <= n; i++) {
      ctx.save(); ctx.globalAlpha = 0.16 * k; ctx.filter = `blur(${k * 10}px)`;
      ctx.drawImage(src, (i - n / 2) * 60 * k, 0); ctx.restore();
    }
  },
  // The outgoing frame melts: columns drip downward at different speeds.
  melt(ctx, A, B, p) {
    ctx.drawImage(B, 0, 0);
    const k = p * p * p;
    const strip = 2;
    for (let x = 0; x < W; x += strip) {
      const v = 0.55 + 0.9 * n1(x / 110, 3, 2) + 0.06 * n1(x / 22, 9, 1);
      const dy = Math.pow(p, 1.8) * H * 1.35 * v;
      ctx.drawImage(A, x, 0, strip, H, x, dy, strip, H);
      // a drip bead at the bottom of each column
      if (dy > 2 && dy < H) { ctx.drawImage(A, x, H - 2, strip, 2, x, dy + H - 2, strip, 22 * k); }
    }
  },
  // Orange ink floods out from the stamp and becomes the next background.
  ink(ctx, A, B, p, { x, y }) {
    ctx.drawImage(A, 0, 0);
    const k = ease.inExpo(p);
    const R = Math.hypot(W, H) * 1.05 * k;
    ctx.fillStyle = C.orange;
    ctx.beginPath();
    for (let a = 0; a <= 64; a++) {
      const ang = (a / 64) * Math.PI * 2, wob = 1 + 0.12 * (n1(Math.cos(ang) * 2 + 5, Math.sin(ang) * 2 + p * 3, 2) - 0.5);
      ctx.lineTo(x + Math.cos(ang) * R * wob, y + Math.sin(ang) * R * wob);
    }
    ctx.fill();
  },
  // Whip pan: both frames slide left with heavy motion blur.
  whip(ctx, A, B, p) {
    const k = ease.inOutCubic(p), off = k * W;
    const blur = Math.sin(p * Math.PI) * 40;
    ctx.save(); ctx.filter = `blur(${blur}px)`;
    ctx.drawImage(A, -off, 0); ctx.drawImage(B, W - off, 0);
    ctx.restore();
  },
  // Punch-in: radial zoom blur through the cut.
  zoom(ctx, A, B, p) {
    const src = p < 0.5 ? A : B, k = p < 0.5 ? p / 0.5 : 1 - (p - 0.5) / 0.5;
    ctx.drawImage(src, 0, 0);
    for (let i = 1; i <= 8; i++) {
      const s = 1 + i * 0.035 * k;
      ctx.save(); ctx.globalAlpha = 0.14 * k;
      ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2);
      ctx.drawImage(src, 0, 0); ctx.restore();
    }
  },
  // The shot becomes a security feed (lens, overlay), then cuts.
  cctv(ctx, A, B, p, opt, t) {
    if (p < 0.85) {
      const k = ease.outCubic(p / 0.85);
      if (!this._lens) { this._lens = document.createElement('canvas'); this._lens.width = W; this._lens.height = H; }
      barrel(A, this._lens, 0.14 * k);
      ctx.drawImage(this._lens, 0, 0);
      ctx.save(); ctx.globalAlpha = k; overlay(ctx, { label: 'CAM06', t }); ctx.restore();
    } else ctx.drawImage(B, 0, 0);
  },
  // Snap zoom into the centre monitor, landing on the full-frame feed.
  snap(ctx, A, B, p) {
    if (p < 0.6) {
      const k = ease.inExpo(p / 0.6), s = 1 + k * 5;
      ctx.save(); ctx.translate(W / 2, H * 0.46); ctx.scale(s, s); ctx.translate(-W / 2, -H * 0.46);
      ctx.filter = `blur(${k * 6}px)`; ctx.drawImage(A, 0, 0); ctx.restore();
    } else {
      const k = ease.outExpo((p - 0.6) / 0.4), s = 1.25 - 0.25 * k;
      ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2);
      ctx.filter = `blur(${(1 - k) * 6}px)`; ctx.drawImage(B, 0, 0); ctx.restore();
    }
  },
  // Old CRT switching off: squash to a line, then to a dot, then dark.
  crt(ctx, A, B, p) {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    if (p < 0.5) {
      const k = ease.inExpo(p / 0.5);
      const h = Math.max(4, H * (1 - k));
      ctx.save(); ctx.filter = `brightness(${1 + k * 2})`;
      ctx.drawImage(A, 0, (H - h) / 2, W, h); ctx.restore();
    } else if (p < 0.8) {
      const k = ease.inExpo((p - 0.5) / 0.3);
      const w = Math.max(6, W * (1 - k));
      ctx.fillStyle = '#fff'; ctx.fillRect((W - w) / 2, H / 2 - 2, w, 4);
    } else {
      const k = (p - 0.8) / 0.2;
      ctx.fillStyle = `rgba(255,255,255,${1 - k})`;
      ctx.beginPath(); ctx.arc(W / 2, H / 2, 5 * (1 - k) + 1, 0, 7); ctx.fill();
    }
  },
};

// ---------------------------------------------------------------------------
// Match cut with a camera turn. The full stop of "some." detaches, the camera
// turns right in one continuous pan (line 7's room slides out, the security
// room slides in, real parallax on both sides), the dot flies along the pan,
// turns orange and becomes the dot of "?" — whose hook then grows out of it.
// Needs main.js to set TX before drawing each side (see TURN below).
import { TX, font as _font } from './lib.js';
export const TURN = {
  travel: W * 1.15,
  shifts(p) {
    // expo in-out: the turn accelerates hard through the middle, where the dot covers the seam
    const e = p <= 0 ? 0 : p >= 1 ? 1 : p < 0.5 ? Math.pow(2, 20 * p - 10) / 2 : (2 - Math.pow(2, -20 * p + 10)) / 2;
    const s = e * this.travel;
    return { a: -s, b: this.travel - s };
  },
};
let qDot;
function questionDot(m) {
  // Locate the dot of "?" in this font/size by rendering it once.
  const key = `${m.family}|${m.size}`;
  if (qDot && qDot.key === key) return qDot;
  const c = document.createElement('canvas'); c.width = Math.ceil(m.size); c.height = Math.ceil(m.size * 1.4);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.font = _font(m.family, m.size, { weight: m.weight }); g.fillStyle = '#000'; g.textBaseline = 'alphabetic';
  const base = Math.ceil(m.size * 1.1);
  g.fillText('?', 0, base);
  const d = g.getImageData(0, 0, c.width, c.height).data, rowInk = (y) => { let a = Infinity, b = -1; for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 128) { a = Math.min(a, x); b = Math.max(b, x); } return [a, b]; };
  let y = c.height - 1; while (y > 0 && rowInk(y)[1] < 0) y--;
  const bottom = y; while (y > 0 && rowInk(y)[1] >= 0) y--;
  const top = y + 1; const [l, r] = rowInk(Math.round((top + bottom) / 2));
  qDot = { key, cx: (l + r) / 2, cy: (top + bottom) / 2 - base, r: (bottom - top) / 2, top: top - base, bottom: bottom - base, w: c.width, glyphTop: (() => { let yy = 0; while (yy < c.height && rowInk(yy)[1] < 0) yy++; return yy - base; })() };
  return qDot;
}

FX.turn = function (ctx, A, B, p) {
  const { a, b } = TURN.shifts(p);
  const seam = W + b - TURN.travel + W * 0.0; // left edge of B's frame
  const sx = TURN.travel * 0; // unused
  // velocity-based motion blur along x
  const v = Math.abs(TURN.shifts(Math.min(1, p + 0.02)).a - TURN.shifts(Math.max(0, p - 0.02)).a) / 0.04 / 30;
  const blurN = Math.min(14, Math.round(v / 5));
  const drawSides = (g, dx = 0, alpha = 1) => {
    g.save(); g.globalAlpha = alpha;
    g.save(); g.beginPath(); g.rect(0, 0, Math.max(0, b + dx), H); g.clip(); g.drawImage(A, dx, 0); g.restore();
    g.save(); g.beginPath(); g.rect(Math.max(0, b + dx), 0, W, H); g.clip(); g.drawImage(B, dx, 0); g.restore();
    g.restore();
  };
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  drawSides(ctx);
  for (let i = 1; i <= blurN; i++) drawSides(ctx, (i - blurN / 2) * 4, 0.5 / blurN);
  // the travelling dot -> "?"
  const s0 = TX.marks.dot, s1 = TX.marks.q;
  if (!s0 || !s1) return;
  const qd = questionDot(s1);
  const tx = s1.x + qd.cx, ty = s1.y + qd.cy;
  const k = ease.inOutCubic(Math.min(1, Math.max(0, (p - 0.05) / 0.75)));
  const arc = Math.sin(Math.PI * k) * -220;
  const x = s0.x + (tx - s0.x) * k, y = s0.y + (ty - s0.y) * k + arc;
  // it swells as it passes the lens: a foreground wipe that hides the cut
  const r = s0.r + (qd.r - s0.r) * k + 1050 * Math.pow(Math.sin(Math.PI * k), 1.8);
  const c0 = [243, 239, 231], c1 = [228, 71, 42];
  const kc = Math.min(1, k * 3);
  const col = `rgb(${c0.map((v0, i) => Math.round(v0 + (c1[i] - v0) * kc)).join(',')})`;
  ctx.save();
  ctx.shadowColor = 'rgba(20,4,10,0.45)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6;
  ctx.fillStyle = col;
  const sq = 1 + 0.25 * Math.sin(Math.PI * k); // stretch along travel
  ctx.translate(x, y); ctx.rotate(Math.atan2(ty - s0.y - 220 * Math.PI * Math.cos(Math.PI * k) * -1, tx - s0.x) * 0); ctx.scale(sq, 1 / sq);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // the hook grows up out of the dot once it has landed
  const h = Math.min(1, Math.max(0, (p - 0.8) / 0.2));
  if (h > 0) {
    const eh = ease.outExpo(h);
    const yTop = s1.y + qd.glyphTop, yBot = s1.y + qd.top; // hook region, above the dot
    const reveal = yBot - (yBot - yTop + 4) * eh;
    ctx.save();
    ctx.beginPath(); ctx.rect(s1.x - 20, reveal, qd.w + 40, yBot - reveal + 2); ctx.clip();
    ctx.font = _font(s1.family, s1.size, { weight: s1.weight }); ctx.fillStyle = s1.color; ctx.textBaseline = 'alphabetic';
    ctx.shadowColor = 'rgba(30,4,12,0.55)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 6;
    ctx.fillText('?', s1.x, s1.y);
    ctx.restore();
  }
};

// ---------------------------------------------------------------------------
// Generic match cut: a shape from scene A detaches and morphs into a shape in
// scene B while the camera pans (dir 'x' / 'y' / 'up') or pushes in ('push').
// The shape swells as it passes the lens, covering the seam.
// opt: { from: markName, to: markName, dir, swell, frameFill }
const lerp = (a, b, k) => a + (b - a) * k;
function expoInOut(p) { return p <= 0 ? 0 : p >= 1 ? 1 : p < 0.5 ? Math.pow(2, 20 * p - 10) / 2 : (2 - Math.pow(2, -20 * p + 10)) / 2; }
function roundRectPath(g, cx, cy, w, h, r, rot) {
  g.save(); g.translate(cx, cy); g.rotate(rot);
  g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  g.restore();
}
FX.carry = function (ctx, A, B, p, opt) {
  const m0 = TX.marks[opt.from], m1 = opt.to === 'frame' ? { cx: W / 2, cy: H / 2, w: W, h: H, r: 0, rot: 0, color: opt.frameColor || [228, 71, 42] } : TX.marks[opt.to];
  const e = expoInOut(p);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  if (opt.dir === 'push') {
    // A pushes in and darkens; B arrives from slightly behind (scale up into place)
    const sA = 1 + e * 1.2, sB = 1.25 - 0.25 * e;
    const draw = (img, s, a) => { ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2); ctx.drawImage(img, 0, 0); ctx.restore(); };
    if (e < 0.5) draw(A, sA, 1); else draw(B, sB, 1);
  } else {
    const travel = (opt.dir === 'x' ? W : H), s = e * travel;
    const dx = opt.dir === 'x' ? 1 : 0, dy = opt.dir === 'x' ? 0 : (opt.dir === 'up' ? -1 : 1);
    // A moves out, B comes in from the opposite side (camera pans / tilts)
    const v = Math.abs(expoInOut(Math.min(1, p + 0.02)) - expoInOut(Math.max(0, p - 0.02))) / 0.04 * travel / 30;
    const n = Math.min(14, Math.round(v / 5));
    const both = (o, a) => {
      ctx.save(); ctx.globalAlpha = a;
      ctx.drawImage(A, (-s + o) * dx, (-s + o) * dy * -1 * (dy < 0 ? -1 : 1));
      ctx.drawImage(B, (travel - s + o) * dx, (travel - s + o) * dy * -1 * (dy < 0 ? -1 : 1));
      ctx.restore();
    };
    both(0, 1);
    for (let i = 1; i <= n; i++) both((i - n / 2) * 4, 0.5 / n);
  }
  if (!m0 || !m1) return;
  // The carried shape: position/size/radius/rotation/colour interpolate; it swells mid-way.
  const k = ease.inOutCubic(Math.min(1, Math.max(0, (p - 0.04) / 0.8)));
  const sw = (opt.swell ?? 1) * Math.pow(Math.sin(Math.PI * Math.min(1, k * (opt.to === 'frame' ? 0.5 : 1))), 1.8);
  const big = Math.hypot(W, H) * 1.05;
  let w = lerp(m0.w, m1.w, k), h = lerp(m0.h, m1.h, k);
  const grow = Math.max(0, big - Math.max(w, h)) * sw;
  const asp = w / h; w += grow * Math.min(1, asp); h += grow / Math.max(1, asp);
  const cx = lerp(m0.cx, m1.cx, k), cy = lerp(m0.cy, m1.cy, k) - Math.sin(Math.PI * k) * (opt.arc ?? 120);
  const r = lerp(m0.r, m1.r, k) + grow * 0.5 * (m0.r > m0.h * 0.4 ? 1 : 0.15);
  const rot = lerp(m0.rot || 0, m1.rot || 0, k);
  const kc = Math.min(1, k * 1.4);
  const col = `rgb(${m0.color.map((c, i) => Math.round(lerp(c, m1.color[i], kc))).join(',')})`;
  ctx.save();
  ctx.shadowColor = 'rgba(15,5,20,0.45)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
  roundRectPath(ctx, cx, cy, w, h, r, rot);
  if (m0.outline && k < 0.5) { ctx.lineWidth = lerp(16, Math.max(w, h), Math.pow(k / 0.5, 2)); ctx.strokeStyle = col; ctx.stroke(); }
  else if (opt.sphere) {
    const R = Math.max(w, h) / 2, gr = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.05, cx, cy, R * 1.05);
    gr.addColorStop(0, '#d6d4d0'); gr.addColorStop(0.55, col); gr.addColorStop(1, '#4a4845');
    ctx.fillStyle = gr; ctx.fill();
  } else { ctx.fillStyle = col; ctx.fill(); }
  ctx.restore();
  // the full-frame fill becomes the next scene as soon as it covers the screen
  if (opt.to === 'frame' && k > 0.45) { ctx.save(); ctx.globalAlpha = Math.min(1, (k - 0.45) / 0.25); ctx.drawImage(B, 0, 0); ctx.restore(); }
  // hand back to the real glyph/object (no pop)
  if (p > 0.66 && opt.to !== 'frame') {
    const a = Math.min(1, (p - 0.66) / 0.18);
    ctx.save(); ctx.globalAlpha = a; ctx.drawImage(B, 0, 0); ctx.restore();
  }
};
