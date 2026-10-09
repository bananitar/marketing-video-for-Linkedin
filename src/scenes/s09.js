// 9 — "It just had supervision."  CAM01 again: the same room, colourful, in order.
import { W, H, C, ital, measureRuns, drawRuns, fitRuns, ease, prog } from '../lib.js';
import * as THREE from 'three';
import { glossyRoom } from './s08.js';
import { paintScreens } from '../room/room.js';
import { cctvShot } from '../room/cctv.js';

const T0 = 34;
let set;
export default {
  start: 34,
  end: 37,
  draw(ctx, t, frame) {
    if (!set) {
      const { room } = glossyRoom();
      const cam = new THREE.PerspectiveCamera(74, W / H, 5, 5000);
      cam.position.set(360, 315, 322);
      cam.lookAt(-30, 118, -40);
      set = { scene: room.scene, cam, room };
    }
    const lt = t - T0;
    paintScreens(set.room.shell, t);
    const second = t >= 35.6;
    if (!second) { set.cam.position.set(360, 315, 322); set.cam.lookAt(-30, 118, -40); }
    else { set.cam.position.set(-350, 305, 315); set.cam.lookAt(40, 60, -40); }
    set.cam.updateMatrixWorld();
    cctvShot(ctx, set, { label: second ? 'CAM04' : 'CAM01', t, frame });
    const run = [ital('It just had supervision.', C.white)];
    const s = fitRuns(run, W - 100, -0.005);
    const m = measureRuns(run, s, -0.005);
    const y = H - 150 - m.desc;
    const e = ease.outExpo(prog(lt, 0.2, 0.7));
    ctx.save(); ctx.beginPath(); ctx.rect(0, y - m.asc - 10, W, m.asc + m.desc + 30); ctx.clip();
    ctx.shadowColor = 'rgba(40,6,16,0.5)'; ctx.shadowBlur = 28; ctx.shadowOffsetY = 5;
    drawRuns(ctx, run, s, (W - m.width) / 2 - m.left, y + (1 - e) * (m.asc + m.desc + 20), -0.005);
    ctx.restore();
  },
};
