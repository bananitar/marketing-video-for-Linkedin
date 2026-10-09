// Tiny deterministic sphere physics: equal-radius balls, gravity, ball-ball
// contacts (spatial hash), static colliders, rolling spin. The whole run is
// precomputed and sampled per frame, so every render process gets identical motion.
import * as THREE from 'three';

const G = -980; // cm/s²

export class BallSim {
  constructor({ R = 10, restitution = 0.3, friction = 0.18, rolling = 0.9, hz = 240 } = {}) {
    Object.assign(this, { R, e: restitution, mu: friction, roll: rolling, dt: 1 / hz });
    this.p = []; this.v = []; this.q = []; this.born = []; this.alive = [];
    this.colliders = []; // functions (pos, R, t) -> [nx, ny, nz, depth] | null
    this.forces = [];    // functions (i, pos, vel, t) -> mutate vel (accel * dt applied by caller)
    this.spawns = [];    // [time, x, y, z, vx, vy, vz]
    this.t = 0;
  }
  add(x, y, z, vx = 0, vy = 0, vz = 0, t = -Infinity) {
    if (t > -Infinity) { this.spawns.push([t, x, y, z, vx, vy, vz]); return; }
    this.p.push(new THREE.Vector3(x, y, z)); this.v.push(new THREE.Vector3(vx, vy, vz));
    this.q.push(new THREE.Quaternion()); this.born.push(-Infinity); this.alive.push(true);
  }
  // Solid axis-aligned box.
  box(min, max, when = () => true) {
    const c = new THREE.Vector3();
    this.colliders.push((p, R, t) => {
      if (!when(t)) return null;
      c.set(Math.max(min[0], Math.min(p.x, max[0])), Math.max(min[1], Math.min(p.y, max[1])), Math.max(min[2], Math.min(p.z, max[2])));
      const dx = p.x - c.x, dy = p.y - c.y, dz = p.z - c.z, d = Math.hypot(dx, dy, dz);
      if (d >= R) return null;
      if (d > 1e-6) return [dx / d, dy / d, dz / d, R - d];
      // centre inside: push out along the shallowest face
      const pen = [[p.x - min[0], -1, 0, 0], [max[0] - p.x, 1, 0, 0], [p.y - min[1], 0, -1, 0], [max[1] - p.y, 0, 1, 0], [p.z - min[2], 0, 0, -1], [max[2] - p.z, 0, 0, 1]];
      pen.sort((a, b) => a[0] - b[0]);
      return [pen[0][1], pen[0][2], pen[0][3], pen[0][0] + R];
    });
  }
  // Half-space n·p >= d (n normalised), optionally limited to a region.
  plane(n, d, region = () => true) {
    this.colliders.push((p, R, t) => {
      if (!region(p, t)) return null;
      const s = n[0] * p.x + n[1] * p.y + n[2] * p.z - d;
      return s < R && s > -3 * R ? [n[0], n[1], n[2], R - s] : null;
    });
  }

  step() {
    const { R, dt } = this, D = 2 * R, t = this.t;
    while (this.spawns.length && this.spawns[0][0] <= t) {
      const [, x, y, z, vx, vy, vz] = this.spawns.shift();
      this.p.push(new THREE.Vector3(x, y, z)); this.v.push(new THREE.Vector3(vx, vy, vz));
      this.q.push(new THREE.Quaternion()); this.born.push(t); this.alive.push(true);
    }
    const n = this.p.length, P = this.p, V = this.v;
    for (let i = 0; i < n; i++) {
      V[i].y += G * dt;
      for (const f of this.forces) f(i, P[i], V[i], t, dt);
      P[i].addScaledVector(V[i], dt);
    }
    // Ball-ball contacts via spatial hash (2 passes).
    for (let pass = 0; pass < 2; pass++) {
      const grid = new Map();
      const key = (x, y, z) => `${x},${y},${z}`;
      for (let i = 0; i < n; i++) {
        const k = key(Math.floor(P[i].x / D), Math.floor(P[i].y / D), Math.floor(P[i].z / D));
        (grid.get(k) || grid.set(k, []).get(k)).push(i);
      }
      for (let i = 0; i < n; i++) {
        const cx = Math.floor(P[i].x / D), cy = Math.floor(P[i].y / D), cz = Math.floor(P[i].z / D);
        for (let ax = -1; ax <= 1; ax++) for (let ay = -1; ay <= 1; ay++) for (let az = -1; az <= 1; az++) {
          const cell = grid.get(key(cx + ax, cy + ay, cz + az));
          if (!cell) continue;
          for (const j of cell) {
            if (j <= i) continue;
            const dx = P[j].x - P[i].x, dy = P[j].y - P[i].y, dz = P[j].z - P[i].z;
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 >= D * D || d2 < 1e-9) continue;
            const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d, pen = (D - d) * 0.5;
            P[i].x -= nx * pen; P[i].y -= ny * pen; P[i].z -= nz * pen;
            P[j].x += nx * pen; P[j].y += ny * pen; P[j].z += nz * pen;
            const rv = (V[j].x - V[i].x) * nx + (V[j].y - V[i].y) * ny + (V[j].z - V[i].z) * nz;
            if (rv < 0) {
              const jn = -(1 + this.e) * rv * 0.5;
              V[i].x -= jn * nx; V[i].y -= jn * ny; V[i].z -= jn * nz;
              V[j].x += jn * nx; V[j].y += jn * ny; V[j].z += jn * nz;
              // tangential damping (friction between balls)
              const tx = (V[j].x - V[i].x) - rv * nx, ty = (V[j].y - V[i].y) - rv * ny, tz = (V[j].z - V[i].z) - rv * nz;
              const k = this.mu * 0.5;
              V[i].x += tx * k; V[i].y += ty * k; V[i].z += tz * k;
              V[j].x -= tx * k; V[j].y -= ty * k; V[j].z -= tz * k;
            }
          }
        }
      }
    }
    // Static colliders.
    for (let i = 0; i < n; i++) {
      for (const c of this.colliders) {
        const hit = c(P[i], R, t);
        if (!hit) continue;
        const [nx, ny, nz, depth] = hit;
        P[i].x += nx * depth; P[i].y += ny * depth; P[i].z += nz * depth;
        const vn = V[i].x * nx + V[i].y * ny + V[i].z * nz;
        if (vn < 0) {
          V[i].x -= (1 + this.e) * vn * nx; V[i].y -= (1 + this.e) * vn * ny; V[i].z -= (1 + this.e) * vn * nz;
          // friction / rolling resistance on the contact surface
          const f = Math.max(0, 1 - this.roll * dt * (ny > 0.5 ? 1 : 0.3));
          const vt = new THREE.Vector3(V[i].x - (V[i].x * nx + V[i].y * ny + V[i].z * nz) * nx, 0, 0);
          V[i].x *= f; V[i].z *= f;
          if (ny > 0.5 && Math.abs(V[i].y) < 25) V[i].y = 0; // settle, don't jitter
        }
      }
    }
    // Rolling spin from horizontal motion.
    const ax = new THREE.Vector3(), dq = new THREE.Quaternion();
    for (let i = 0; i < n; i++) {
      const sp = Math.hypot(V[i].x, V[i].z);
      if (sp < 1e-3) continue;
      ax.set(V[i].z / sp, 0, -V[i].x / sp);
      dq.setFromAxisAngle(ax, (sp * dt) / R);
      this.q[i].premultiply(dq);
    }
    this.t += dt;
  }

  // Run from t0 to t1, recording every 1/fps. Returns a sampler.
  record(t0, t1, fps = 30) {
    this.t = t0;
    this.spawns.sort((a, b) => a[0] - b[0]);
    const frames = [];
    let next = t0;
    while (this.t <= t1 + 1e-9) {
      if (this.t >= next - 1e-9) {
        frames.push({ t: this.t, p: this.p.map((v) => v.clone()), q: this.q.map((q) => q.clone()) });
        next += 1 / fps;
      }
      this.step();
    }
    return {
      total: () => frames[frames.length - 1].p.length,
      at: (t) => {
        const f = (t - t0) * fps;
        const a = Math.max(0, Math.min(frames.length - 1, Math.floor(f))), b = Math.min(frames.length - 1, a + 1), u = Math.min(1, Math.max(0, f - a));
        return { A: frames[a], B: frames[b], u };
      },
    };
  }
}

// Write a sampled frame into an InstancedMesh (balls not yet born are hidden).
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _z = new THREE.Vector3(0, 0, 0);
export function applyToInstances(inst, sample, offset = 0) {
  const { A, B, u } = sample;
  for (let i = 0; i < inst.count; i++) {
    const k = i + offset;
    if (k >= B.p.length) { inst.setMatrixAt(i, _m.compose(_p.set(0, -9999, 0), _q.identity(), _z)); continue; }
    if (k >= A.p.length) { _p.copy(B.p[k]); _q.copy(B.q[k]); }
    else { _p.lerpVectors(A.p[k], B.p[k], u); _q.slerpQuaternions(A.q[k], B.q[k], u); }
    inst.setMatrixAt(i, _m.compose(_p, _q, _s));
  }
  inst.instanceMatrix.needsUpdate = true;
}
