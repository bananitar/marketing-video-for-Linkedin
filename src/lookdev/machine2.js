// The ad machine, redesigned: calm industrial-design object (satin cream body,
// graphite base, one orange accent) with visible working parts:
// gears turning behind smoked glass, a knurled dial, keys that press,
// a scrolling status display, a side fan and a conveyor that carries the
// grey spheres out. Call update(t) every frame. Units: cm, floor at y = 0.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { F, font, rng } from '../lib.js';
import { BallSim } from '../physics.js';

export const COL = { body: '#ECE6DC', graphite: '#2A2A2D', orange: '#E4472A', metal: '#C8C5BF', rubber: '#1B1B1D', sphere: '#8F8D89' };
const satin = (c, r = 0.42) => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(c), roughness: r, clearcoat: 0.35, clearcoatRoughness: 0.35 });
const gloss = (c, r = 0.18) => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(c), roughness: r, clearcoat: 1, clearcoatRoughness: 0.06 });
const metal = (c = COL.metal, r = 0.28) => new THREE.MeshStandardMaterial({ color: new THREE.Color(c), metalness: 1, roughness: r });
const sh = (m) => { m.castShadow = m.receiveShadow = true; return m; };
const box = (w, h, d, r, mat) => sh(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 5, r), mat));
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

function gearGeometry(R, teeth, depth, hole = 0.25) {
  const s = new THREE.Shape(), inner = R * 0.86, n = teeth * 4;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, ph = i % 4, r = ph === 1 || ph === 2 ? R : inner;
    i === 0 ? s.moveTo(Math.cos(a) * r, Math.sin(a) * r) : s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const hp = new THREE.Path(); hp.absarc(0, 0, R * hole, 0, Math.PI * 2, true); s.holes.push(hp);
  // lightening holes
  for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2, c = R * 0.58; const p = new THREE.Path(); p.absarc(Math.cos(a) * c, Math.sin(a) * c, R * 0.13, 0, Math.PI * 2, true); s.holes.push(p); }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.4, bevelThickness: 0.4, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -depth / 2);
  return g;
}

// Conveyor-local simulation (x along the belt, floor at y = -34).
function simulateConveyor(c, V) {
  const R = 7, L = c.L, top = 3.6, FL = -34;
  const sim = new BallSim({ R, restitution: 0.3, friction: 0.06, rolling: 2.4, hz: 240 });
  sim.plane([0, 1, 0], FL);                                         // floor
  sim.box([-L / 2, -2.5, -13], [L / 2, top, 13]);                   // belt bed
  for (const x of [-L / 2 + 56, L / 2 - 12]) for (const z of [-10, 10]) sim.box([x - 2, FL, z - 2], [x + 2, -2.5, z + 2]); // legs
  sim.box([-L / 2 - 120, FL, -80], [-L / 2 + 30, -2.5, 80]);        // the machine below the belt
  sim.box([-L / 2 - 4, top + 18, -20], [-L / 2 + 37, top + 30, 20]);  // tunnel roof
  for (const sz of [-1, 1]) sim.box([-L / 2 - 4, top, sz > 0 ? 15 : -20], [-L / 2 + 37, top + 22, sz > 0 ? 20 : -15]); // tunnel walls
  // the moving belt drags whatever rests on it
  sim.forces.push((i, p, v, t, dt) => {
    if (p.y < top + R + 1.5 && p.y > top && Math.abs(p.x) < L / 2 - 1 && Math.abs(p.z) < 13) {
      const k = Math.min(1, 14 * dt); v.x += (V - v.x) * k; v.z *= 1 - 6 * dt;
    }
  });
  const r = rng(91);
  c.riders.forEach((s) => sim.add(-L / 2 + 9, top + R + 0.3, (r() - 0.5) * 1.2, V, 0, (r() - 0.5) * 4, s.userData.t0));
  return sim.record(-14, 9, 30);
}

export function buildMachine2() {
  const g = new THREE.Group();
  const parts = {};
  const BW = 120, BH = 128, BD = 88, BASE = 12;

  // Base plinth + rubber feet
  g.add(at(box(BW + 10, BASE, BD + 10, 4, satin(COL.graphite, 0.5)), 0, BASE / 2 + 2, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const f = sh(new THREE.Mesh(new THREE.CylinderGeometry(5, 5.5, 3, 32), satin(COL.rubber, 0.8)));
    f.position.set(sx * (BW / 2 - 6), 1.5, sz * (BD / 2 - 6)); g.add(f);
  }
  // Body
  const bodyY = BASE + 2 + BH / 2;
  g.add(at(box(BW, BH, BD, 14, satin(COL.body, 0.38)), 0, bodyY, 0));
  // Smoked window with the gear train behind it
  const win = { w: 74, h: 50, y: bodyY + 22, z: BD / 2 + 17 }; // housing protrudes 12 cm from the face
  // the housing: a graphite tray standing proud of the body, open at the front
  const housing = box(win.w + 10, win.h + 10, 14, 6, satin(COL.graphite, 0.45));
  housing.position.set(0, win.y, BD / 2 + 4); g.add(housing);
  const cavity = new THREE.Mesh(new THREE.PlaneGeometry(win.w, win.h), new THREE.MeshStandardMaterial({ color: '#17171a', roughness: 0.85 }));
  cavity.position.set(0, win.y, BD / 2 + 11.2); g.add(cavity);
  const bezel = new THREE.Shape();
  bezel.moveTo(-win.w / 2 - 5, -win.h / 2 - 5); bezel.lineTo(win.w / 2 + 5, -win.h / 2 - 5); bezel.lineTo(win.w / 2 + 5, win.h / 2 + 5); bezel.lineTo(-win.w / 2 - 5, win.h / 2 + 5);
  const hole = new THREE.Path(); hole.absarc(0, 0, 0.01, 0, 0.01);
  const rr = new THREE.Path();
  const r = 8, ww = win.w / 2, hh = win.h / 2;
  rr.moveTo(-ww + r, -hh); rr.lineTo(ww - r, -hh); rr.quadraticCurveTo(ww, -hh, ww, -hh + r); rr.lineTo(ww, hh - r); rr.quadraticCurveTo(ww, hh, ww - r, hh); rr.lineTo(-ww + r, hh); rr.quadraticCurveTo(-ww, hh, -ww, hh - r); rr.lineTo(-ww, -hh + r); rr.quadraticCurveTo(-ww, -hh, -ww + r, -hh);
  bezel.holes.push(rr);
  const bz = sh(new THREE.Mesh(new THREE.ExtrudeGeometry(bezel, { depth: 6, bevelEnabled: true, bevelSize: 0.8, bevelThickness: 0.8, bevelSegments: 3 }), satin(COL.graphite, 0.45)));
  bz.position.set(0, win.y, win.z - 6.4); g.add(bz);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(win.w, win.h), new THREE.MeshPhysicalMaterial({ color: '#3a3836', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.12, clearcoat: 1, envMapIntensity: 1.2 }));
  glass.position.set(0, win.y, win.z + 0.2); g.add(glass);
  const gears = [
    { R: 15, t: 18, x: -18, y: 4, mat: metal('#E2DFD9', 0.3), speed: 1 },
    { R: 10, t: 12, x: 6.8, y: -6, mat: gloss(COL.orange, 0.25), speed: -1.5 },
    { R: 12, t: 15, x: 22, y: 10, mat: metal('#CFCBC4', 0.36), speed: 1.2 },
  ].map((d) => {
    const m = sh(new THREE.Mesh(gearGeometry(d.R, d.t, 3), d.mat));
    m.position.set(d.x, win.y + d.y, win.z - 4.2); g.add(m);
    const axle = sh(new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 10, 16), metal('#e0ddd8', 0.2)));
    axle.rotation.x = Math.PI / 2; axle.position.set(d.x, win.y + d.y, win.z - 4.2); axle.scale.y = 0.6; g.add(axle);
    return { m, ...d };
  });
  parts.gears = gears;
  // a warm work light inside the cavity so the gears read through the glass
  const lamp = new THREE.PointLight(0xffd9b0, 700, 70, 1.6); lamp.position.set(0, win.y + 20, win.z - 1); g.add(lamp);

  // Status display (scrolling text)
  const dc = document.createElement('canvas'); dc.width = 512; dc.height = 128;
  const dt = new THREE.CanvasTexture(dc); dt.colorSpace = THREE.SRGBColorSpace;
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(44, 11), new THREE.MeshBasicMaterial({ map: dt, toneMapped: false }));
  disp.position.set(-22, BASE + 2 + 18, BD / 2 + 0.3); g.add(disp);
  const dispFrame = box(48, 15, 2, 2, satin(COL.graphite, 0.4)); dispFrame.position.set(-22, BASE + 2 + 18, BD / 2 - 0.6); g.add(dispFrame);
  parts.display = { dc, dt };

  // Three keys that press in sequence
  parts.keys = ['#2A2A2D', '#ECE6DC', COL.orange].map((c, i) => {
    const k = box(9, 7, 9, 2, c === COL.orange ? gloss(c, 0.25) : satin(c, 0.4));
    k.position.set(18 + i * 11.5, BASE + 2 + 18, BD / 2 + 2); k.userData.z0 = k.position.z; g.add(k);
    return k;
  });

  // Knurled dial on the right side
  const dial = new THREE.Group();
  const dialBody = sh(new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 6, 64), gloss(COL.orange, 0.22)));
  dialBody.rotation.z = Math.PI / 2; dial.add(dialBody);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2, rib = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.9, 1.2), gloss(COL.orange, 0.3));
    rib.position.set(0, Math.cos(a) * 13.1, Math.sin(a) * 13.1); rib.rotation.x = a; dial.add(rib);
  }
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.8, 8, 1.6), new THREE.MeshStandardMaterial({ color: '#fff' }));
  mark.position.set(3.2, 6, 0); dial.add(mark);
  dial.position.set(BW / 2 + 3, bodyY + 18, 12); g.add(dial);
  parts.dial = dial;

  // Side fan behind a grille (left side)
  const fan = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const b = sh(new THREE.Mesh(new THREE.BoxGeometry(0.6, 14, 4.5), satin('#4a4a4e', 0.4)));
    b.position.y = 7; const piv = new THREE.Group(); piv.rotation.x = (i / 7) * Math.PI * 2; b.rotation.y = 0.5; piv.add(b); fan.add(piv);
  }
  fan.position.set(-BW / 2 - 0.4, bodyY + 4, 0); g.add(fan);
  const grille = new THREE.Group();
  for (let i = -6; i <= 6; i++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 34), satin(COL.graphite, 0.5)); bar.position.set(-BW / 2 - 1.2, bodyY + 4 + i * 2.6, 0); grille.add(bar); }
  g.add(grille);
  parts.fan = fan;

  // Hopper: a sleek turned bowl with a graphite lip, full of spheres
  const prof = [];
  for (let i = 0; i <= 20; i++) { const v = i / 20; prof.push(new THREE.Vector2(14 + 30 * Math.pow(v, 1.3), v * 34)); }
  prof.push(new THREE.Vector2(44, 35), new THREE.Vector2(42.5, 35));
  for (let i = 20; i >= 0; i--) { const v = i / 20; prof.push(new THREE.Vector2(12.5 + 30 * Math.pow(v, 1.3), v * 34 + 0.5)); }
  const hop = sh(new THREE.Mesh(new THREE.LatheGeometry(prof, 96), satin(COL.body, 0.36)));
  hop.position.y = BASE + 2 + BH - 4; g.add(hop);
  const lip = sh(new THREE.Mesh(new THREE.TorusGeometry(43.5, 1.4, 16, 96), satin(COL.graphite, 0.4)));
  lip.rotation.x = Math.PI / 2; lip.position.y = hop.position.y + 35; g.add(lip);
  const sm = new THREE.MeshStandardMaterial({ color: COL.sphere, roughness: 0.75 });
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996, rr2 = 34 * Math.sqrt((i + 0.5) / 26);
    const s = sh(new THREE.Mesh(new THREE.SphereGeometry(6.5, 32, 22), sm));
    s.position.set(Math.cos(a) * rr2, hop.position.y + 26 + (i % 3) * 2, Math.sin(a) * rr2); g.add(s);
  }

  // Conveyor out of the front-right, carrying spheres
  const conv = new THREE.Group();
  const L = 120;
  conv.position.set(BW / 2 + L / 2 - 30, 34, 14); // belt starts 30 cm inside the body
  g.add(conv);
  const frame = box(L, 5, 26, 1.5, satin(COL.graphite, 0.45)); frame.position.y = 0; conv.add(frame);
  const bc = document.createElement('canvas'); bc.width = 64; bc.height = 64;
  const bg = bc.getContext('2d'); bg.fillStyle = '#1e1e20'; bg.fillRect(0, 0, 64, 64); bg.fillStyle = '#2c2c2f'; for (let x = 0; x < 64; x += 8) bg.fillRect(x, 0, 3, 64);
  const btex = new THREE.CanvasTexture(bc); btex.wrapS = btex.wrapT = THREE.RepeatWrapping; btex.repeat.set(L / 8, 1);
  const belt = sh(new THREE.Mesh(new THREE.BoxGeometry(L - 6, 1.2, 22), new THREE.MeshStandardMaterial({ map: btex, roughness: 0.85 })));
  belt.position.y = 3; conv.add(belt);
  const rollers = [];
  for (const x of [-L / 2 + 4, L / 2 - 4]) { const ro = sh(new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 24, 32), metal('#d8d5d0', 0.2))); ro.rotation.x = Math.PI / 2; ro.position.set(x, 2, 0); conv.add(ro); rollers.push(ro); }
  for (const x of [-L / 2 + 56, L / 2 - 12]) for (const z of [-10, 10]) { const leg = box(4, 30, 4, 1, satin(COL.graphite, 0.5)); leg.position.set(x, -17, z); conv.add(leg); }
  const riders = [];
  // A pool of spheres, one ejected every 0.7 s. Each has a fixed spawn time, so
  // its position is a pure function of t (deterministic across render processes).
  for (let n = -19; n < 24; n++) { const s = sh(new THREE.Mesh(new THREE.SphereGeometry(7, 40, 28), sm)); s.userData.t0 = n * 0.7; s.userData.n = n; conv.add(s); riders.push(s); }
    // The output port: an opening in the right side of the body, framed by a
  // graphite collar and closed by a rubber strip curtain. The belt starts deep
  // inside the machine; spheres push the strips open on their way out.
  const FX = BW / 2 - conv.position.x, MX = FX + 6, HT = 3.6 + 18, HW = 15, hoodM = satin(COL.graphite, 0.42);
  const portHole = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, HT - 2), new THREE.MeshStandardMaterial({ color: '#0b0b0d', roughness: 0.95 }));
  portHole.rotation.y = Math.PI / 2; portHole.position.set(FX + 0.3, 2.6 + (HT - 2) / 2, 0); conv.add(portHole);
  const cl = MX - FX + 1;
  conv.add(at(box(cl, 4, HW * 2 + 7, 1.4, hoodM), FX + cl / 2 - 0.5, HT + 2, 0));
  for (const sz of [-1, 1]) conv.add(at(box(cl, HT + 2, 3.5, 1.2, hoodM), FX + cl / 2 - 0.5, (HT + 2) / 2 + 0.5, sz * (HW + 1.75)));
  conv.add(at(box(cl, 3, HW * 2 + 7, 1.2, hoodM), FX + cl / 2 - 0.5, 1.2, 0));
  const runLight = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, HW * 2 - 2), new THREE.MeshBasicMaterial({ color: COL.orange, toneMapped: false }));
  runLight.position.set(MX + 0.55, HT + 2, 0); conv.add(runLight);
  const curtain = [], NS = 6, sw = (HW * 2 - 1) / NS;
  for (let i = 0; i < NS; i++) {
    const piv = new THREE.Group(); piv.position.set(MX - 1, HT - 0.4, -HW + 0.5 + sw * (i + 0.5));
    const strip = sh(new THREE.Mesh(new RoundedBoxGeometry(0.7, HT - 4.4, sw - 0.5, 2, 0.3), satin(COL.rubber, 0.55)));
    strip.position.y = -(HT - 4.4) / 2; piv.add(strip); conv.add(piv); curtain.push(piv);
  }
  parts.conveyor = { conv, btex, rollers, riders, L, curtain, MX, runLight };

  // LED strip under the window
  parts.leds = [];
  for (let i = 0; i < 9; i++) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 8), new THREE.MeshBasicMaterial({ color: COL.orange, toneMapped: false }));
    l.position.set(-28 + i * 7, win.y - win.h / 2 - 9, BD / 2 + 0.6); g.add(l); parts.leds.push(l);
  }

  function update(t) {
    gears.forEach((d) => { d.m.rotation.z = t * d.speed * (18 / d.t) * 1.2; });
    parts.dial.rotation.x = t * 0.6;
    parts.fan.rotation.x = t * 9;
    parts.keys.forEach((k, i) => { const ph = (t * 1.6 - i * 0.33) % 1; k.position.z = k.userData.z0 - (ph < 0.12 ? Math.sin(ph / 0.12 * Math.PI) * 2.2 : 0); });
    parts.leds.forEach((l, i) => { l.visible = Math.sin(t * 6 - i * 0.7) > -0.2; });
    const c = parts.conveyor, v = 26; // cm/s
    c.btex.offset.x = -((t * v) / 8) % 1;
    c.rollers.forEach((ro) => { ro.rotation.y = -t * v / 3; });
    // Real physics: spheres ride the belt, tip off the end, bounce, roll and
    // knock into each other on the floor — the heap forms on its own.
    if (!c.track) c.track = simulateConveyor(c, v);
    const smp = c.track.at(t), q = new THREE.Quaternion();
    c.riders.forEach((s, i) => {
      if (i >= smp.B.p.length) { s.visible = false; return; }
      s.visible = true;
      const A = i < smp.A.p.length ? smp.A : smp.B;
      s.position.lerpVectors(A.p[i], smp.B.p[i], smp.u);
      s.quaternion.copy(q.slerpQuaternions(A.q[i], smp.B.q[i], smp.u));
    });
    // Curtain strips are pushed open by the sphere passing through, then flap shut.
    const R = 7;
    c.curtain.forEach((piv) => {
      let a = 0;
      c.riders.forEach((s) => {
        if (!s.visible) return;
        const dx = s.position.x - c.MX, dz = Math.abs(s.position.z - piv.position.z);
        const wz = Math.max(0, 1 - dz / (R + 3.5));
        if (wz <= 0 || dx < -R - 1) return;
        let k;
        if (dx < R * 0.8) k = Math.min(1, (dx + R + 1) / (R * 1.8 + 1));            // riding up the sphere
        else if (dx < R * 2.2) k = 1 - (dx - R * 0.8) / (R * 1.4);                   // sliding off its back
        else { const tau = (dx - R * 2.2) / v; k = -0.35 * Math.sin(tau * 15) * Math.exp(-tau * 5); } // flap
        if (Math.abs(k * wz) > Math.abs(a)) a = k * wz;
      });
      piv.rotation.z = a * 1.05;
    });
    const g2 = parts.display.dc.getContext('2d');
    g2.fillStyle = '#0d0d0f'; g2.fillRect(0, 0, 512, 128);
    g2.font = font(F.mono, 52, { weight: 700 }); g2.fillStyle = COL.orange; g2.textBaseline = 'middle';
    const pct = Math.min(99, Math.floor((t * 23) % 100));
    g2.fillText(`GENERATING ${String(pct).padStart(2, '0')}%`, 18, 66);
    parts.display.dt.needsUpdate = true;
  }
  return { group: g, parts, update, dims: { BW, BH, BD, top: BASE + 2 + BH } };
}
