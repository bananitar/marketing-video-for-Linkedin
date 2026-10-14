// 3 — "Six fingers. Dead eyes. A voice that has never met a human."
// The Tube mascot on a turntable in a cobalt studio, turning the whole time.
// It gains each defect as it is named: a six-fingered glove, dead eyes, a
// speaker mouth. Three cuts, each a different angle on the turning stand.
import { TX, W, H, C, F, font, ease, prog, grain, vignette } from '../lib.js';
import * as THREE from 'three';
import { renderShot } from '../gl.js';
import { tube, turntable, setDead, studio } from '../mascots.js';
import { popScale } from '../mascot.js';

export const CUTS = [6, 7.6, 9.2];
const CAMS = [
  (q) => ({ pos: [40 - 20 * q, 110, 470 - 40 * q], look: [0, 108, 0], fov: 30 }),        // medium: the glove
  (q) => ({ pos: [-60 + 20 * q, 100, 330 - 20 * q], look: [0, 96, 0], fov: 28 }),        // close: the eyes
  (q) => ({ pos: [150 - 40 * q, 40 + 20 * q, 560 - 40 * q], look: [0, 135, 0], fov: 30 }), // low and wide: the voice
];
let set, mascot, tt;

function build() {
  const scene = studio();
  tt = turntable();
  mascot = tube();
  tt.top.add(mascot.group);
  scene.add(tt.group);
  set = { scene, cam: new THREE.PerspectiveCamera(30, W / H, 5, 5000) };
}

function pill(g, text, x, y, size, bg, fg, rot = 0) {
  g.save(); g.font = font(F.serif, size, { italic: true });
  const w = g.measureText(text).width + size * 0.7, h = size * 1.15;
  g.translate(x, y); g.rotate(rot);
  g.shadowColor = 'rgba(10,15,50,0.35)'; g.shadowBlur = 18; g.shadowOffsetY = 6;
  g.fillStyle = bg; g.beginPath(); g.roundRect(0, -h * 0.78, w, h, h / 2); g.fill();
  g.shadowColor = 'transparent'; g.fillStyle = fg; g.fillText(text, size * 0.35, 0); g.restore();
}
const pop = (t, at) => { const k = prog(t, at, at + 0.22); return k <= 0 ? 0 : ease.outBack(k, 2.4); };

export default {
  start: 6,
  end: 11,
  draw(ctx, t, frame) {
    if (!set) build();
    // The stand turns the whole time; the mascot turns with it.
    tt.group.rotation.y = -1.1 + (t - 6) * 0.42;
    const { glove, arm, eyes, mouth } = mascot;
    const gs = popScale(t, CUTS[0] + 0.1); glove.scale.setScalar(gs); arm.scale.setScalar(Math.min(1, gs * 1.2));
    glove.rotation.z = -0.25 + Math.sin(t * 9) * 0.18;
    glove.userData.fingers.forEach((f, i) => f.scale.setScalar(popScale(t, CUTS[0] + 0.25 + i * 0.06, 0.3)));
    eyes.scale.setScalar(popScale(t, CUTS[1] + 0.05));
    setDead(eyes, Math.min(1, Math.max(0, (t - CUTS[1] - 0.45) / 0.35)));
    const ms = popScale(t, CUTS[2] + 0.1);
    mouth.scale.set(ms, ms * (1 + (t > CUTS[2] + 0.4 ? 0.25 * Math.sin(t * 38) : 0)), ms);

    const ci = CUTS.filter((c) => t >= c).length - 1;
    const q = (t - CUTS[ci]) / ((CUTS[ci + 1] ?? 11) - CUTS[ci]);
    const c = CAMS[ci](q);
    set.cam.fov = c.fov; set.cam.updateProjectionMatrix();
    set.cam.position.set(...c.pos); set.cam.lookAt(...c.look); set.cam.updateMatrixWorld();
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(renderShot(set, { focus: set.cam.position.distanceTo(new THREE.Vector3(...c.look)), aperture: ci === 1 ? 0.00008 : 0.00003, maxblur: 0.01 }), 0, 0, W, H);
    vignette(ctx, 0.25);

    // Type: cream on cobalt, built up one phrase per cut.
    const ink = '#F3EFE7';
    let k = pop(t, CUTS[0] + 0.05);
    if (k > 0) { ctx.save(); ctx.translate(W / 2, 220); ctx.scale(k, k); ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.font = font(F.serif, 190); ctx.fillText('Six fingers.', 0, 0); ctx.restore(); }
    k = pop(t, CUTS[1] + 0.05);
    if (k > 0) { ctx.save(); ctx.translate(540, 380); ctx.scale(k, k); pill(ctx, 'Dead eyes.', -290, 0, 130, '#F3EFE7', '#1C2A66', -0.05); ctx.restore(); }
    k = pop(t, CUTS[2] + 0.05);
    if (k > 0) {
      ctx.save(); ctx.globalAlpha = Math.min(1, k); ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.font = font(F.serif, 80);
      ctx.fillText('A voice that has', W / 2, 520); ctx.fillText('never met a', W / 2 - 120, 610); ctx.restore();
      ctx.save(); ctx.translate(670, 606); ctx.scale(k, k); pill(ctx, 'human.', 0, 0, 76, C.orange, '#FFFFFF', 0.04); ctx.restore();
      ctx.save(); ctx.font = font(F.serif, 76, { italic: true }); const pw = ctx.measureText('human.').width + 76 * 0.7, ph = 76 * 1.15; ctx.restore();
      TX.marks.pill = { cx: 670 + pw / 2, cy: 606 - ph * 0.78 + ph / 2, w: pw, h: ph, r: ph / 2, rot: 0.04, color: [228, 71, 42] };
    }
    grain(ctx, frame, 0.05);
  },
};
