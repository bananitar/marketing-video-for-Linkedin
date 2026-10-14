// 7 — "The machine has no taste. It was hoping you'd bring some."
// Side-on, slow push-in. The machine has sputtered to a stop, tray empty.
// The glossy pink "taste." comes down from above on a cable, swinging gently
// into the open hopper, wobbling like jelly.
import { TX, panCamera, shotAt, makeNoise, F, W, H, C, sans, ital, fitRuns, measureRuns, drawRuns, ease, prog, grain, vignette } from '../lib.js';
import * as THREE from 'three';
import { renderShot, puffyGlyph, glossyPink } from '../gl.js';
import { buildRoom, scatterSpheres, paintScreens, A, P, MACHINE, mat } from '../room/room.js';
import { meltedGeometry } from '../sets/kit.js';

const T0 = 24;
export const DROP_AT = 25.0;
const STYLE = new URLSearchParams(location.search).get('taste') || 'serif'; // letters arrive; release into the hopper later
let set, rig, letters;

function plasticBag(bb) {
  const size = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
  const rx = size.x / 2 + 8, rz = size.z / 2 + 12, h = size.y + 40, top = c.y + size.y / 2 + 24;
  // Lathe profile (unit radius): rounded bottom, full body, neck to a twist.
  const prof = [];
  for (let i = 0; i <= 40; i++) {
    const v = i / 40; // 0 bottom .. 1 top
    let r;
    if (v < 0.1) r = Math.sin((v / 0.1) * Math.PI / 2) * 0.96;
    else if (v < 0.5) r = 0.96 + 0.04 * Math.sin(((v - 0.1) / 0.4) * Math.PI);
    else r = Math.max(0.02, 0.96 * Math.cos(((v - 0.5) / 0.5) * Math.PI / 2) ** 2.2);
    prof.push(new THREE.Vector2(r, v));
  }
  const geo = new THREE.LatheGeometry(prof, 96);
  const n = makeNoise(51);
  const p = geo.attributes.position, v3 = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v3.fromBufferAttribute(p, i);
    const ang = Math.atan2(v3.z, v3.x), y = v3.y;
    // Creases run up toward the twist; stretched smooth over the letters.
    const crease = (n(ang * 5, y * 2.2, 3) - 0.5) * (0.18 + 0.5 * Math.max(0, y - 0.55));
    const k = 1 + crease;
    p.setXYZ(i, v3.x * k * rx, (top - h) + y * h + (n(ang * 3 + 9, y * 4) - 0.5) * 3, v3.z * k * rz);
  }
  geo.computeVertexNormals();
  const bag = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({
    color: 0xffffff, transparent: true, opacity: 0.2, roughness: 0.08, metalness: 0,
    clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 2.4, side: THREE.DoubleSide, depthWrite: false,
  }));
  bag.position.set(0, 0, c.z);
  bag.renderOrder = 2;
  // The twist and a tag of tape at the neck.
  const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(2.4, 1.1, 48, 8, 2, 3), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, roughness: 0.1, clearcoat: 1 }));
  knot.position.set(0, top + 1, c.z);
  const g = new THREE.Group(); g.add(bag, knot);
  return g;
}

function build() {
  const room = buildRoom();
  room.machine.lamp.material = mat.emissive('#6b2a22'); // lamp off: it has stopped
  room.shell.panel.visible = false; // would sit in the lens here
  room.shell.fixtures.forEach((f) => { f.visible = false; }); // keep the macro background clean
  room.scene.traverse((o) => { if (o.isPointLight) o.intensity *= 0.35; });
  room.shell.ceil.material = room.shell.ceil.material.clone(); room.shell.ceil.material.color.set('#C9B9AE');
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
  const S = STYLE === 'serif' ? 0.11 : 0.145;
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
  // Delivered in a clear plastic bag: letters jostle inside, bag gathered
  // into a twist at the hook. (Replaces the spreader bar and wires.)
  rig.children.forEach((c) => { if (c !== word && c.geometry?.type === 'BoxGeometry') c.visible = false; });
  word.children.forEach((c) => { if (c.geometry?.type === 'CylinderGeometry') c.visible = false; });
  rig.updateMatrixWorld(true);
  // Size the word so the bagged letters pass through the hopper mouth (~93 cm).
  const raw = new THREE.Box3().setFromObject(word).getSize(new THREE.Vector3());
  word.scale.multiplyScalar(66 / Math.max(raw.x, raw.z));
  rig.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(word);
  rig.userData.bagBottom = bb.min.y - 14; // bag hangs a little below the letters
  rig.userData.bagH = bb.max.y - bb.min.y + 50;
  rig.add(plasticBag(bb));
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
    // Hover with the bag just clear of the rim, then lower it into the hopper.
    const hover = A.hopperTop.y + 6 - rig.userData.bagBottom;
    const sink = ease.inOutCubic(prog(t, 27.3, 28.5)) * 28; // nestles into the mouth
    const y = THREE.MathUtils.lerp(hover + 220, hover, e) - sink;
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
    // Macro on the bag above the hopper; slow push-in, slightly below, looking up.
    const sh = shotAt(t, [24, 25.6, 27.4], 29), q = sh.q;
    if (sh.i === 0) { cam.position.set(700 - 40 * q, 190, MACHINE.z + 70 - 30 * q); cam.lookAt(0, 175, MACHINE.z + 20); }
    else if (sh.i === 1) { cam.position.set(470 - 50 * q, A.hopperTop.y + 10, MACHINE.z + 20 + 30 * q); cam.lookAt(0, A.hopperTop.y + 30, MACHINE.z + 6); }
    else { cam.position.set(150 - 20 * q, A.hopperTop.y + 190 - 20 * q, MACHINE.z + 150 - 15 * q); cam.lookAt(0, A.hopperTop.y + 5, MACHINE.z); }
    cam.updateMatrixWorld();
    panCamera(cam, TX.shift);
    { const kn = rig.children[rig.children.length - 1].children[1]; const v = kn.getWorldPosition(new THREE.Vector3()).project(cam);
      TX.marks.knot = { cx: (v.x + 1) / 2 * W, cy: (1 - v.y) / 2 * H, w: 34, h: 34, r: 17, rot: 0, color: [143, 141, 137] }; }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(renderShot(set, { focus: cam.position.x, aperture: 0.00006, maxblur: 0.012 }), 0, 0, W, H);
    vignette(ctx, 0.2);
    grain(ctx, frame, 0.05);

    // Type floated in front: burgundy over the wall, cream over the floor.
    const TR = -0.035, M = 46;
    const a = [sans('The machine', P.burgundy)];
    const b = [sans('has no', P.burgundy)];
    // Second sentence: stacked on the empty wall at left, clear of the tray.
    const c = [sans('It was hoping', C.white)];
    const d = [sans('you\u2019d bring', C.white)];
    const e2 = [ital('some', C.white, { tracking: -0.01 }), ital('.', C.white, { tracking: -0.01 })];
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
    rows[4].y = H - 70 - rows[4].m.asc - rows[4].m.desc;
    rows[3].y = rows[4].y - 4 - rows[3].m.asc - rows[3].m.desc;
    rows[2].y = rows[3].y - 12 - rows[2].m.asc - rows[2].m.desc;
    ctx.save(); ctx.translate(TX.shift, 0);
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
      const yy = r.y + r.m.asc + (1 - k) * (r.m.asc + r.m.desc + 20);
      if (r.runs === e2) {
        // the full stop is its own glyph so a match cut can take it
        const word = measureRuns([e2[0]], r.s, r.tr), dot = measureRuns([e2[1]], r.s, r.tr);
        const x0 = M - r.m.left;
        drawRuns(ctx, [e2[0]], r.s, x0, yy, r.tr);
        const dx = x0 + word.advance;
        if (!TX.hide.dot) drawRuns(ctx, [e2[1]], r.s, dx, yy, r.tr);
        TX.marks.dot = { x: dx + TX.shift + (dot.right + dot.left) / 2, y: yy - dot.asc / 2, r: (dot.right - dot.left) / 2, color: C.white };
      } else drawRuns(ctx, r.runs, r.s, M - r.m.left, yy, r.tr ?? TR);
      ctx.restore();
    }
    ctx.restore();
  },
};
