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
