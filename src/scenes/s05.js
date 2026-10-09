// 5 — "That's not artificial intelligence. That's a shortage of the regular kind."
// Low angle on the floor, looking up at the machine: its label ("AI") and the
// blinking panel. Orange type: Inter Tight Black, "regular" in Newsreader Italic.
import { W, H, C, grot, news, fitRuns, measureRuns, drawRuns, ease, prog, grain, vignette } from '../lib.js';
import * as THREE from 'three';
import { renderShot } from '../gl.js';
import { buildRoom, scatterSpheres, paintScreens, MACHINE, P } from '../room/room.js';
import { meltedGeometry } from '../sets/kit.js';

const T0 = 15;
let set;
function build() {
  const room = buildRoom();
  const cam = new THREE.PerspectiveCamera(52, W / H, 2, 5000);
  set = { scene: room.scene, cam, room };
  scatterSpheres(room.scene, 14, 5, { area: [[-200, 200], [40, 250]], melted: 0.3, geoFor: (m, s) => meltedGeometry(10, s, m) });
}
export default {
  start: 15,
  end: 20,
  draw(ctx, t, frame) {
    if (!set) build();
    const lt = t - T0, p = lt / 5;
    paintScreens(set.room.shell, t);
    set.room.machine.leds.forEach((l, i) => { l.visible = Math.floor(t * 4 + i * 1.7) % 3 !== 0; });
    const cam = set.cam;
    cam.position.set(-70 + 20 * p, 14, 225 - 20 * p);
    cam.lookAt(-10, 150, MACHINE.z);
    cam.rotateZ(-0.03 + 0.02 * p);
    cam.updateMatrixWorld();
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(renderShot(set, { focus: cam.position.distanceTo(new THREE.Vector3(-28, 96, MACHINE.z + 60)), aperture: 0.00002, maxblur: 0.01 }), 0, 0, W, H);
    vignette(ctx, 0.26);
    grain(ctx, frame, 0.05);
    const TR = -0.018, M = 46, O = C.orange;
    const rows = [
      { runs: [grot('That’s not', O)], at: 0.05 },
      { runs: [grot('artificial', O)], at: 0.15 },
      { runs: [grot('intelligence.', O)], at: 0.25 },
      { runs: [grot('That’s a shortage of the', C.white)], at: 2.3, w: W - M * 2 },
      { runs: [news('regular', C.white, { tracking: -0.01 }), grot(' kind.', C.white)], at: 2.5 },
    ];
    const big = fitRuns(rows[2].runs, W - M * 2, TR);
    rows.forEach((r, i) => { r.s = i < 3 ? big : fitRuns(r.runs, W - M * 2, TR); r.m = measureRuns(r.runs, r.s, TR); });
    rows[0].y = 60;
    rows[1].y = rows[0].y + rows[0].m.asc + rows[0].m.desc + 4;
    rows[2].y = rows[1].y + rows[1].m.asc + rows[1].m.desc + 4;
    rows[4].y = H - 64 - rows[4].m.asc - rows[4].m.desc;
    rows[3].y = rows[4].y - 10 - rows[3].m.asc - rows[3].m.desc;
    for (const r of rows) {
      const e = ease.outExpo(prog(lt, r.at, r.at + 0.35));
      if (e <= 0) continue;
      ctx.save(); ctx.beginPath(); ctx.rect(0, r.y - 10, W, r.m.asc + r.m.desc + 30); ctx.clip();
      ctx.shadowColor = 'rgba(40,6,16,0.4)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 5;
      drawRuns(ctx, r.runs, r.s, M - r.m.left, r.y + r.m.asc + (1 - e) * (r.m.asc + r.m.desc + 20), TR);
      ctx.restore();
    }
  },
};
