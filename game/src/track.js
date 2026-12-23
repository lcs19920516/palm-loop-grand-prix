// Palm Loop circuit: a closed Catmull-Rom spline sampled into a racing line.
// Every kart's race progress is its arc length along this line, which drives
// lap counting, live positions and the AI's steering targets.

export const ROAD_HALF = 96;          // half the asphalt width, world units
export const TOTAL_LAPS = 3;

const CONTROL = [
  [0, -1764], [936, -1692], [1584, -1260], [1692, -540], [1260, -108],
  [1548, 540], [1260, 1152], [540, 1368], [-144, 1116], [-468, 1620],
  [-1260, 1548], [-1764, 936], [-1548, 216], [-1944, -468], [-1476, -1224],
  [-756, -1368],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const pts = [];
  const n = CONTROL.length;
  const per = 48;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < per; j++) pts.push(catmull(p0, p1, p2, p3, j / per));
  }
  const samples = [];
  let length = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[(i + 1) % pts.length];
    const dx = nx - x, dy = ny - y;
    const seg = Math.hypot(dx, dy) || 1;
    samples.push({ x, y, tx: dx / seg, ty: dy / seg, s: length, seg });
    length += seg;
  }
  return { samples, length };
}

export const TRACK = buildTrack();

// Point at arc length s (wraps), offset sideways by lane (-1..1 of half road).
export function pointAt(s, lane = 0) {
  const { samples, length } = TRACK;
  let w = ((s % length) + length) % length;
  let lo = 0, hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (samples[mid].s <= w) lo = mid; else hi = mid - 1;
  }
  const a = samples[lo], b = samples[(lo + 1) % samples.length];
  const f = Math.min(1, (w - a.s) / a.seg);
  const x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f;
  const tx = a.tx + (b.tx - a.tx) * f, ty = a.ty + (b.ty - a.ty) * f;
  const m = Math.hypot(tx, ty) || 1;
  const ux = tx / m, uy = ty / m;
  return { x: x - uy * lane * ROAD_HALF * 0.72, y: y + ux * lane * ROAD_HALF * 0.72, tx: ux, ty: uy, angle: Math.atan2(uy, ux) };
}

// Nearest sample near a kart's last known index: returns arc length and
// signed distance from the centre line (positive = right of travel).
export function locate(x, y, hint) {
  const { samples, length } = TRACK;
  const N = samples.length;
  let best = hint, bestD = Infinity;
  for (let k = -70; k <= 130; k++) {
    const i = ((hint + k) % N + N) % N;
    const dx = x - samples[i].x, dy = y - samples[i].y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  const a = samples[best];
  const rx = x - a.x, ry = y - a.y;
  const along = rx * a.tx + ry * a.ty;
  const side = -rx * a.ty + ry * a.tx;
  return { index: best, s: (a.s + along + length) % length, side, dist: Math.sqrt(bestD) };
}

// The sandy shortcut: a chord cutting the eastern hairpin. Slower surface,
// shorter line, one boost pad at its exit — worth it if you commit.
export const SHORTCUT = (() => {
  const a = pointAt(TRACK.length * 0.205, 0.55);
  const b = pointAt(TRACK.length * 0.315, -0.4);
  const mid = { x: (a.x + b.x) / 2 + 60, y: (a.y + b.y) / 2 };
  return { a, b, mid };
})();

export function onShortcut(x, y) {
  const { a, b, mid } = SHORTCUT;
  const d = (p, q) => Math.hypot(x - p.x, y - p.y) + Math.hypot(x - q.x, y - q.y);
  return Math.min(d(a, mid), d(mid, b)) < Math.hypot(a.x - mid.x, a.y - mid.y) + 95
      || Math.min(d(a, mid), d(mid, b)) < Math.hypot(mid.x - b.x, mid.y - b.y) + 95;
}

// Boost pads sit on the racing line at three corners and the shortcut exit.
export const BOOST_PADS = [0.115, 0.47, 0.72, 0.93].map((f, i) => {
  const p = pointAt(TRACK.length * f, i % 2 ? -0.35 : 0.35);
  return { ...p, s: TRACK.length * f };
});

// Item crate rows: five across the road, respawning after a pickup.
export const ITEM_ROWS = [0.06, 0.27, 0.52, 0.78].map((f) => TRACK.length * f);

export function gridSlot(i) {
  // Two columns behind the start line, player starts fourth.
  const row = Math.floor(i / 2), col = i % 2;
  const p = pointAt(-76 - row * 98, col === 0 ? -0.45 : 0.45);
  return p;
}
