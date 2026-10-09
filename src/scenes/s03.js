// 3 — "Six fingers. Dead eyes. A voice that has never met a human."
// Three fast cuts at floor level on the spheres: melted, sagging, misshapen.
// The type is smeared and out of focus, as if badly generated.
// Fonts for this style: Anton + DM Serif Display Italic.
import { W, H, C, rng, fitRuns, measureRuns, drawRuns } from '../lib.js';
import * as THREE from 'three';
import { renderShot } from '../gl.js';
import { buildRoom, sphereMat, P } from '../room/room.js';
import { meltedGeometry } from '../sets/kit.js';

const CUTS = [
  { t0: 6, text: [['Six', 'anton'], ['fingers.', 'anton']], cam: [[-170, 22, 310], [-90, 12, 120]] },
  { t0: 7.6, text: [['Dead', 'dm'], ['eyes.', 'dm']], cam: [[190, 18, 310], [100, 12, 120]] },
  { t0: 9.2, text: [['A voice that has', 'anton'], ['never met', 'anton'], ['a human.', 'dm']], cam: [[10, 26, 315], [0, 14, 110]] },
];
let set, fontsReady;
const fam = { anton: 'Anton', dm: 'DM Serif Display' };

async function fonts() {
  document.fonts.add(await new FontFace(fam.anton, 'url(/assets/fonts/anton-latin-400-normal.woff2)').load());
  document.fonts.add(await new FontFace(fam.dm, 'url(/assets/fonts/dm-serif-display-latin-400-italic.woff2)', { style: 'italic' }).load());
}

function build() {
  const room = buildRoom();
  const cam = new THREE.PerspectiveCamera(36, W / H, 2, 5000);
  set = { scene: room.scene, cam, room };
  const r = rng(33);
  for (let i = 0; i < 40; i++) {
    const melt = 0.45 + r() * 0.5;
    const m = new THREE.Mesh(meltedGeometry(10, 1200 + i, melt), sphereMat());
    m.position.set(-260 + r() * 520, 10, 30 + r() * 200);
    m.rotation.y = r() * 6;
    m.castShadow = m.receiveShadow = true;
    room.scene.add(m);
  }
}

export default {
  start: 6,
  end: 11,
  draw(ctx, t, frame) {
    if (!set) build();
    const cut = [...CUTS].reverse().find((c) => t >= c.t0);
    const lt = t - cut.t0;
    const [pos, look] = cut.cam;
    set.cam.position.set(pos[0] - lt * 6, pos[1], pos[2] - lt * 10);
    set.cam.lookAt(...look);
    set.cam.updateMatrixWorld();
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(renderShot(set, { focus: set.cam.position.distanceTo(new THREE.Vector3(...look)), aperture: 0.00012, maxblur: 0.014 }), 0, 0, W, H);

    // Smeared type: ghost trails + defocus, ice blue on the burgundy floor.
    const L = document.createElement('canvas'); L.width = W; L.height = H;
    const g = L.getContext('2d');
    const M = 50;
    let y = 120;
    for (const [txt, f] of cut.text) {
      const run = [{ text: txt, color: P.ice, family: fam[f], italic: f === 'dm' }];
      const s = fitRuns(run, (W - M * 2) * 0.82, 0);
      const m = measureRuns(run, s, 0);
      drawRuns(g, run, s, M - m.left, y + m.asc, 0);
      y += m.asc + m.desc + 10;
    }
    for (let i = 7; i >= 1; i--) {
      ctx.save(); ctx.globalAlpha = 0.16 + 0.03 * (7 - i); ctx.filter = `blur(${4 + i * 2.5}px)`;
      ctx.drawImage(L, i * 30, -i * 3); ctx.restore();
    }
    for (let i = 0; i < 0; i++) {
    }
    ctx.save(); ctx.filter = 'blur(3px)'; ctx.drawImage(L, 0, 0); ctx.restore();
  },
  async prepare() { if (!fontsReady) { await fonts(); fontsReady = true; } },
};
