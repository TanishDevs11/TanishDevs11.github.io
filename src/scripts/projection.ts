/** Rotation and camera maths shared by both structure views and by the browser tests. No DOM, no Three.js. */
export type Vec = readonly [number, number, number];
/** A camera on the z axis, looking at the origin. `f` turns Å at distance 1 into pixels. */
export interface View { w: number; h: number; dist: number; f: number; round: number }

export const FOV = 26;

/**
 * Move back until a sphere of this radius fits, with `pad` px kept free above and below. A sphere looks the
 * same from every side, so nothing is cut off at any angle. `round` is its radius on screen.
 */
export function fitView(w: number, h: number, radius: number, pad = 0): View {
  const f = h / 2 / Math.tan((FOV * Math.PI) / 360);
  const round = Math.max(1, Math.min(w / 2, h / 2 - pad));
  return { w, h, dist: radius / Math.sin(Math.atan(round / f)), f, round };
}

/** Orientation as a unit quaternion, x y z w. There are no angles in it, so there are no poles to get stuck at. */
export type Quat = readonly [number, number, number, number];
export const UPRIGHT: Quat = [0, 0, 0, 1];

/** Turn an orientation further, by `angle` about an axis fixed to the screen (x right, y up, z towards you). */
export function turnBy(q: Quat, axis: Vec, angle: number): Quat {
  const n = Math.hypot(...axis);
  if (!n || !angle) return q;
  const s = Math.sin(angle / 2) / n;
  const [ax, ay, az, aw] = [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
  const [bx, by, bz, bw] = q;
  // The new turn goes in front of the old one. That is what keeps "drag up" meaning "turn up".
  const r = [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz];
  const len = Math.hypot(...r);
  return [r[0]! / len, r[1]! / len, r[2]! / len, r[3]! / len];
}

/** Part of the way from one orientation to another, by the shortest route. */
export function between(a: Quat, b: Quat, t: number): Quat {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const sign = d < 0 ? -1 : 1;
  d = Math.min(1, Math.abs(d));
  const angle = Math.acos(d);
  const s = Math.sin(angle);
  const [p, q] = s < 1e-5 ? [1 - t, t * sign] : [Math.sin((1 - t) * angle) / s, (Math.sin(t * angle) / s) * sign];
  return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q, a[3] * p + b[3] * q];
}

/** Turn a point by an orientation. */
export function turn(p: Vec, [x, y, z, w]: Quat): [number, number, number] {
  const [cx, cy, cz] = [2 * (y * p[2] - z * p[1]), 2 * (z * p[0] - x * p[2]), 2 * (x * p[1] - y * p[0])];
  return [p[0] + w * cx + y * cz - z * cy, p[1] + w * cy + z * cx - x * cz, p[2] + w * cz + x * cy - y * cx];
}

/** The orientation that brings a point round to the front, by the shortest turn from where things are now. */
export function facing(p: Vec, q: Quat): Quat {
  const [x, y, z] = turn(p, q);
  const side = Math.hypot(x, y);
  return side < 1e-6 && z >= 0 ? q : turnBy(q, side < 1e-6 ? [0, 1, 0] : [y, -x, 0], Math.atan2(side, z));
}

/** Smallest sphere around some points: step towards the farthest one, by less each time. */
export function enclose(points: Vec[]) {
  let c: Vec = [0, 0, 0];
  const far = () => points.reduce((best, p) => (gap(p, c) > gap(best, c) ? p : best));
  const gap = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (let i = 2; i < 3000; i++) { const f = far(); c = [c[0] + (f[0] - c[0]) / i, c[1] + (f[1] - c[1]) / i, c[2] + (f[2] - c[2]) / i]; }
  return { centre: c, radius: gap(far(), c) };
}

/** Turned point to pixels, with y down. `scale` is pixels per Å at that depth. */
export function toScreen(p: Vec, v: View) {
  const scale = v.f / (v.dist - p[2]);
  return { x: v.w / 2 + p[0] * scale, y: v.h / 2 - p[1] * scale, z: p[2], scale };
}

/** A smooth line through a Cα trace, `per` points for each residue. */
export function smooth(ca: Vec[], per = 5): Vec[] {
  const out: Vec[] = [];
  for (let i = 0; i < ca.length - 1; i++) {
    const [a, b, c, d] = [ca[i - 1] ?? ca[i]!, ca[i]!, ca[i + 1]!, ca[i + 2] ?? ca[i + 1]!];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const at = (n: 0 | 1 | 2) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3);
      out.push([at(0), at(1), at(2)]);
    }
  }
  if (ca.length) out.push(ca.at(-1)!);
  return out;
}

export interface Ball { p: Vec; r: number }

/** How much of a ball the camera can see past everything solid in front of it, from 0 to 1. */
export function seen(ball: Ball, solids: Ball[], q: Quat, v: View): number {
  const c = turn(ball.p, q);
  const near = solids.flatMap((s) => {
    const dx = s.p[0] - ball.p[0], dy = s.p[1] - ball.p[1], dz = s.p[2] - ball.p[2];
    if (dx * dx + dy * dy + dz * dz < (ball.r + 0.4) ** 2) return []; // its own stretch of chain
    const t = turn(s.p, q);
    return t[2] > c[2] ? [{ q: t, r: s.r }] : [];
  });
  let open = 0;
  for (let i = 0; i < 7; i++) {
    const a = (i * Math.PI) / 3;
    const k = i === 6 ? 0 : 0.65 * ball.r;
    const ray = [c[0] + Math.cos(a) * k, c[1] + Math.sin(a) * k, c[2] - v.dist] as const;
    const len2 = ray[0] ** 2 + ray[1] ** 2 + ray[2] ** 2;
    const blocked = near.some(({ q, r }) => {
      const z = q[2] - v.dist;
      const t = (q[0] * ray[0] + q[1] * ray[1] + z * ray[2]) / len2;
      return (q[0] - t * ray[0]) ** 2 + (q[1] - t * ray[1]) ** 2 + (z - t * ray[2]) ** 2 < r * r;
    });
    if (!blocked) open++;
  }
  return open / 7;
}
