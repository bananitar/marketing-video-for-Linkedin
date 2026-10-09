// 7 — "The machine has no taste. It was hoping you'd bring some."
// Side-on, slow push-in. The machine has sputtered to a stop, tray empty.
// The glossy pink "taste." comes down from above on a cable, swinging gently
// into the open hopper, wobbling like jelly.
import { F, W, H, C, sans, ital, fitRuns, measureRuns, drawRuns, ease, prog, grain, vignette } from '../lib.js';
import * as THREE from 'three';
import { renderShot, puffyGlyph, glossyPink } from '../gl.js';
import { buildRoom, scatterSpheres, paintScreens, A, P, MACHINE, mat } from '../room/room.js';
import { meltedGeometry } from '../sets/kit.js';

const T0 = 24;
export const DROP_AT = 25.0;
const STYLE = new URLSearchParams(location.search).get('taste') || 'serif'; // letters arrive; release into the hopper later
let set, rig, letters;

function build() {
  const room = buildRoom();
  room.machine.lamp.material = mat.emissive('#6b2a22'); // lamp off: it has stopped
  room.shell.panel.visible = false; // would sit in the lens here
  room.shell.cables.slice(0, 2).forEach((c) => { c.visible = false; }); // they run to the panel
  const cam = new THREE.PerspectiveCamera(40, W / H, 5, 5000);
  set = { scene: room.scene, cam, room };
  scatterSpheres(room.scene, 22, 77, { area: [[-300, 300], [-280, 300]], melted: 0.25, geoFor: (m, s) => meltedGeometry(10, s, m) });

  // The delivery rig: a cable from the ceiling, a red-orange spreader bar,
  // and the inflated letters hanging from it.
  rig = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 144), mat.gloss(P.orange));
  bar.castShadow = true;
  rig.add(bar);
  const main = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 400, 8), new THREE.MeshStandardMaterial({ color: 0x3a2a2a, metalness: 0.6, roughness: 0.4 }));
  main.position.y = 200;
  rig.add(main);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(3.5, 1, 12, 24), new THREE.MeshStandardMaterial({ color: 0xbbbbbb, metalness: 1, roughness: 0.25 }));
  hook.position.y = 5;
  rig.add(hook);

  const word = new THREE.Group();
  const pink = glossyPink();
  pink.shadowSide = THREE.DoubleSide;
  letters = [];
  let x = 0;
  const S = STYLE === 'serif' ? 0.14 : 0.145;
  const glyphs = [];
  for (let i = 0; i < 6; i++) {
    const g = STYLE === 'serif'
      ? puffyGlyph('taste.'[i], 520, { swell: 0.032, depth: 0.95, step: 1, family: F.serif, italic: true })
      : puffyGlyph('taste.'[i], 380, { swell: 0.0, depth: 0.32, step: 1 });
    glyphs.push(g);
    x += g.advance * (STYLE === 'serif' ? 1.04 : 0.97);
  }
  let cx = -x / 2;
  for (let i = 0; i < 6; i++) {
    const { geo, advance, ascent } = glyphs[i];
    const m = new THREE.Mesh(geo, pink);
    m.castShadow = true;
    const pv = new THREE.Group();
    pv.add(m);
    const capH = 0.72 * (STYLE === 'serif' ? 520 : 380) * S; // hang from the top of the x-height/caps
    pv.position.set(cx * S, -14 - capH - (i % 2) * 4, 0);
    pv.scale.setScalar(S);
    pv.userData = { i, S };
    // A thin cable from each letter up to the bar.
    const len = 14 + (i % 2) * 4;
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, len, 6), new THREE.MeshStandardMaterial({ color: 0x2a2020 }));
    wire.position.set((cx + advance * 0.45) * S, -len / 2, 0);
    word.add(pv, wire);
    letters.push(pv);
    cx += advance * (STYLE === 'serif' ? 1.04 : 0.97);
  }
  word.rotation.y = Math.PI / 2; // face the side-on camera (+x)
  rig.add(word);
  room.scene.add(rig);
}

export default {
  start: 24,
  end: 29,
  draw(ctx, t, frame) {
    if (!set) build();
    const lt = t - T0, p = lt / 5;
    paintScreens(set.room.shell, t);

    // Rig comes down fast, eases to a hover over the hopper, sways a little.
    const e = ease.outCubic(prog(t, T0 + 0.2, DROP_AT));
    const hover = A.hopperTop.y + (STYLE === 'serif' ? 96 : 76);
    const y = THREE.MathUtils.lerp(hover + 220, hover, e) - Math.max(0, t - 27.6) * 40;
    const sway = Math.sin(lt * 2.4) * 0.03 * (1 - e * 0.5);
    rig.position.set(A.hopperTop.x, y, MACHINE.z);
    rig.rotation.x = sway;
    // Jelly: each letter keeps wobbling after the stop.
    letters.forEach((pv) => {
      const { i, S } = pv.userData;
      const k = Math.max(0, t - DROP_AT + 0.08 * i);
      const j = Math.exp(-k * 3.2) * Math.sin(k * 18 + i);
      pv.scale.set(S * (1 - 0.07 * j), S * (1 + 0.1 * j), S);
    });

    // Camera: side-on from +x, slow push-in.
    const cam = set.cam;
    // From beyond the right wall (its plane is invisible from behind).
    cam.position.set(640 - 40 * p, 172, MACHINE.z + 62);
    cam.lookAt(0, 160, MACHINE.z + 62);
    cam.updateMatrixWorld();
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(renderShot(set, { focus: cam.position.x, aperture: 0.00002, maxblur: 0.008 }), 0, 0, W, H);
    vignette(ctx, 0.2);
    grain(ctx, frame, 0.05);

    // Type floated in front: burgundy over the wall, cream over the floor.
    const TR = -0.035, M = 46;
    const a = [sans('The machine', P.burgundy)];
    const b = [sans('has no', P.burgundy)];
    // Second sentence: stacked on the empty wall at left, clear of the tray.
    const c = [sans('It was hoping', P.burgundy)];
    const d = [sans('you\u2019d bring', P.burgundy)];
    const e2 = [ital('some.', P.burgundy, { tracking: -0.01 })];
    const sa = fitRuns(a, W - M * 2, TR), sb = fitRuns(b, W * 0.37, TR);
    const colW = 470;
    const sc = fitRuns(c, colW, TR), sd = fitRuns(d, colW, TR), se = fitRuns(e2, colW * 0.62, -0.01);
    const rows = [
      { runs: a, s: sa, at: 0.05 }, { runs: b, s: sb, at: 0.17 },
      { runs: c, s: sc, at: 2.58 }, { runs: d, s: sd, at: 2.7 }, { runs: e2, s: se, at: 2.82, tr: -0.01 },
    ];
    rows.forEach((r) => { r.m = measureRuns(r.runs, r.s, r.tr ?? TR); });
    rows[0].y = 70;
    rows[1].y = rows[0].y + rows[0].m.asc + rows[0].m.desc + 10;
    rows[2].y = 520;
    rows[3].y = rows[2].y + rows[2].m.asc + rows[2].m.desc + 12;
    rows[4].y = rows[3].y + rows[3].m.asc + rows[3].m.desc + 4;
    for (const r of rows) {
      const k = ease.outExpo(prog(lt, r.at, r.at + 0.4));
      if (k <= 0) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, r.y - 10, W, r.m.asc + r.m.desc + 30);
      ctx.clip();
      ctx.shadowColor = 'rgba(40,6,16,0.35)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 5;
      drawRuns(ctx, r.runs, r.s, M - r.m.left, r.y + r.m.asc + (1 - k) * (r.m.asc + r.m.desc + 20), r.tr ?? TR);
      ctx.restore();
    }
  },
};
