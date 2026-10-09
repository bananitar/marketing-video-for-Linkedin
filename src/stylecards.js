// Same room, five render styles, each with its own font pairing.
import { W, H, C, loadFonts, initGrain, grain, vignette, fitRuns, measureRuns, drawRuns } from './lib.js';
import * as THREE from 'three';
import { renderShot } from './gl.js';
import { buildRoom, scatterSpheres, paintScreens, P } from './room/room.js';
import { meltedGeometry } from './sets/kit.js';
import { applyStyle, pixelate } from './room/styles.js';

const X = { anton: 'Anton', fraunces: 'Fraunces', brico: 'Bricolage Grotesque', dm: 'DM Serif Display', plex: 'IBM Plex Mono', news: 'Newsreader', inter: 'Inter Tight', mono: 'Space Mono' };
async function extraFonts() {
  for (const [f, file, d] of [[X.anton, 'anton-latin-400-normal', {}], [X.fraunces, 'fraunces-latin-400-italic', { style: 'italic' }], [X.brico, 'bricolage-grotesque-latin-800-normal', { weight: '800' }], [X.dm, 'dm-serif-display-latin-400-italic', { style: 'italic' }], [X.plex, 'ibm-plex-mono-latin-500-normal', { weight: '500' }]])
    document.fonts.add(await new FontFace(f, `url(/assets/fonts/${file}.woff2)`, d).load());
}
const R = (text, color, family, o = {}) => ({ text, color, family, ...o });

const CARDS = {
  toon: { cam: [[340, 250, 360], [-30, 95, -30]], lines: (c) => [[R('Everyone’s', c, X.anton)], [R('saying it.', c, X.anton)], [R('And ', c, X.anton), R('they’re right.', c, X.fraunces, { italic: true, scale: 1.15 })]], color: C.white, split: 2 },
  clay: { cam: [[-250, 110, 300], [10, 100, -60]], door: 1.3, lines: (c) => [[R('AI made it ', c, X.brico, { weight: 800 }), R('fast.', c, X.dm, { italic: true, scale: 1.2 })], [R('Nobody made', c, X.brico, { weight: 800 })], [R('it ', c, X.brico, { weight: 800 }), R('good.', c, X.dm, { italic: true, scale: 1.2 })]], color: P.cream, split: 1 },
  blueprint: { cam: [[260, 200, 330], [0, 110, -60]], lines: (c) => [[R('That’s not artificial', c, X.plex, { weight: 500 })], [R('intelligence.', c, X.plex, { weight: 500 })], [R('That’s a shortage of the', c, X.plex, { weight: 500 })], [R('regular', P.orange, X.news, { italic: true, scale: 1.25 }), R(' kind.', c, X.plex, { weight: 500 })]], color: P.ice, split: 2 },
  pixel: { cam: [[60, 40, 260], [0, 40, 60]], lines: (c) => [[R('SIX FINGERS.', c, X.mono, { weight: 700 })], [R('DEAD EYES.', c, X.mono, { weight: 700 })]], color: P.cream, split: 1 },
  chrome: { cam: [[150, 60, 230], [0, 120, -70]], lines: (c) => [[R('This video?', c, X.inter, { weight: 900 })], [R('Made with AI.', c, X.inter, { weight: 900 })], [R('Every frame.', c, X.news, { italic: true })]], color: C.orange, split: 1 },
};

function typeset(ctx, lines, split) {
  const M = 48, TR = -0.02;
  const rows = lines.map((runs) => ({ runs }));
  const ref = Math.min(...rows.map((r) => fitRuns(r.runs, W - M * 2, TR)));
  rows.forEach((r) => { r.s = ref; r.m = measureRuns(r.runs, ref, TR); });
  let y = 70;
  rows.forEach((r, i) => {
    if (i === split) { // the rest sits at the bottom
      const rest = rows.slice(i).reduce((a, q) => a + q.m.asc + q.m.desc + 8, 0);
      y = H - 70 - rest;
    }
    ctx.save(); ctx.shadowColor = 'rgba(30,4,12,0.45)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 5;
    drawRuns(ctx, r.runs, r.s, M - r.m.left, y + r.m.asc, TR); ctx.restore();
    y += r.m.asc + r.m.desc + 8;
  });
}

const stage = document.getElementById('stage');
const ctx = stage.getContext('2d');
window.renderAt = (i) => {
  const style = Object.keys(CARDS)[Math.round(i) - 1];
  const card = CARDS[style];
  const room = buildRoom();
  scatterSpheres(room.scene, 22, 7, { area: [[-240, 240], [40, 290]], melted: 0.3, geoFor: (m, s) => meltedGeometry(10, s, m) });
  room.shell.hinge.rotation.y = card.door || 0;
  paintScreens(room.shell, 3);
  applyStyle(room.scene, style === 'pixel' ? 'toon' : style);
  const cam = new THREE.PerspectiveCamera(style === 'pixel' ? 60 : 50, W / H, 2, 5000);
  cam.position.set(...card.cam[0]); cam.lookAt(...card.cam[1]); cam.updateMatrixWorld();
  ctx.imageSmoothingQuality = 'high';
  const dof = style === 'chrome' ? { aperture: 0.00003, maxblur: 0.01 } : { aperture: 0 };
  ctx.drawImage(renderShot({ scene: room.scene, cam }, { focus: cam.position.distanceTo(new THREE.Vector3(...card.cam[1])), ...dof }), 0, 0, W, H);
  if (style !== 'blueprint') vignette(ctx, 0.2);
  typeset(ctx, card.lines(card.color), card.split);
  if (style === 'pixel') pixelate(ctx, W, H, 7);
  else grain(ctx, 2, style === 'clay' ? 0.04 : 0.06);
};
window.__ready = (async () => { await loadFonts(); await extraFonts(); initGrain(); return true; })();
