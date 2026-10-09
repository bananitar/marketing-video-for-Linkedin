// Typography as planes in the 3D set.
import { measureRuns, drawRuns } from './lib.js';
import { textPlane, placeTL } from './gl.js';

const PAD = 24;

// A plane holding a run list, cropped to its ink box (+padding).
export function runsPlane(runs, size, tracking = 0, opts = {}) {
  const m = measureRuns(runs, size, tracking);
  const w = m.width + PAD * 2, h = m.asc + m.desc + PAD * 2;
  const mesh = textPlane((g) => drawRuns(g, runs, size, PAD - m.left, PAD + m.asc, tracking), w, h, opts);
  mesh.userData.m = m;
  return mesh;
}

// Put the plane's ink top-left at frame pixel (x, y), depth z.
export function placeInk(mesh, x, y, z = 0) {
  return placeTL(mesh, x - PAD, y - PAD, z);
}
