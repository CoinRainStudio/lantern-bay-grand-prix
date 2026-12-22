// The Lantern Bay circuit: a closed Catmull-Rom spline around a harbour
// island, pre-rendered once to an offscreen canvas. Also owns surface
// queries (asphalt / dirt shortcut / grass) and arc-length lookups.
export const W = 1280, H = 720;
export const TRACK_HALF = 47;                 // half the asphalt width, px
const CONTROL = [
  [330, 596], [620, 614], [905, 592], [1052, 498], [1078, 356],
  [982, 232], [806, 182], [648, 252], [472, 168], [302, 142],
  [172, 224], [152, 386], [212, 524],
];
// Dirt shortcut cutting the harbour hairpin (top right). Slower surface,
// shorter line: worth it on a boost, a trap without one.
export const SHORTCUT = { a: [1018, 408], b: [852, 196], half: 30 };

function catmull(p0, p1, p2, p3, u) {
  const u2 = u * u, u3 = u2 * u;
  return [0, 1].map(i => 0.5 * ((2 * p1[i]) + (-p0[i] + p2[i]) * u +
    (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * u2 +
    (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * u3));
}

export const SAMPLES = [];   // {x,y,tx,ty,nx,ny,s} s = arc length from start line
export let TRACK_LEN = 0;
export let START_S = 0;

(function buildSpline() {
  const pts = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i],
          p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < 60; j++) pts.push(catmull(p0, p1, p2, p3, j / 60));
  }
  let acc = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i], [qx, qy] = pts[(i + 1) % pts.length];
    if (i > 0) acc += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]);
    const dx = qx - x, dy = qy - y, d = Math.hypot(dx, dy) || 1;
    SAMPLES.push({ x, y, tx: dx / d, ty: dy / d, nx: -dy / d, ny: dx / d, s: acc });
  }
  TRACK_LEN = acc + Math.hypot(pts[0][0] - pts[pts.length - 1][0],
                               pts[0][1] - pts[pts.length - 1][1]);
  // Start/finish line sits on the bottom straight, near x=620.
  let best = 1e9;
  SAMPLES.forEach((p, i) => {
    const d = Math.hypot(p.x - 620, p.y - 614);
    if (d < best) { best = d; START_S = p.s; }
  });
})();

export function wrapS(s) { return ((s % TRACK_LEN) + TRACK_LEN) % TRACK_LEN; }
// Point at arc length s (measured from the start line), offset laterally.
export function pointAt(s, lateral = 0) {
  const target = wrapS(START_S + s);
  let lo = 0, hi = SAMPLES.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; (SAMPLES[mid].s < target) ? lo = mid + 1 : hi = mid; }
  const p = SAMPLES[lo % SAMPLES.length];
  return { x: p.x + p.nx * lateral, y: p.y + p.ny * lateral,
           angle: Math.atan2(p.ty, p.tx), tx: p.tx, ty: p.ty, nx: p.nx, ny: p.ny, idx: lo };
}
// Nearest centreline sample near a hint index; returns s-from-start + distance.
export function nearestS(x, y, hintIdx) {
  let bestI = hintIdx, bestD = 1e18;
  for (let k = -70; k <= 70; k++) {
    const i = (hintIdx + k + SAMPLES.length) % SAMPLES.length;
    const p = SAMPLES[i], d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bestD) { bestD = d; bestI = i; }
  }
  return { s: wrapS(SAMPLES[bestI].s - START_S), dist: Math.sqrt(bestD), idx: bestI };
}
function distToSegment(x, y, a, b) {
  const vx = b[0] - a[0], vy = b[1] - a[1];
  const u = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(x - (a[0] + u * vx), y - (a[1] + u * vy));
}
export function surfaceAt(x, y, centreDist) {
  if (centreDist <= TRACK_HALF) return 'asphalt';
  if (distToSegment(x, y, SHORTCUT.a, SHORTCUT.b) <= SHORTCUT.half) return 'dirt';
  return 'grass';
}

// ---- static scenery, drawn once -------------------------------------------
function strokePath(ctx, width, style, dash = null) {
  ctx.beginPath();
  SAMPLES.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath();
  ctx.lineWidth = width; ctx.strokeStyle = style; ctx.lineJoin = 'round';
  ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]);
}
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export function renderStatic() {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  // sunset sea
  const sea = ctx.createLinearGradient(0, 0, 0, H);
  sea.addColorStop(0, '#1d6f8e'); sea.addColorStop(0.55, '#155e7d'); sea.addColorStop(1, '#0e4a66');
  ctx.fillStyle = sea; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,214,150,0.20)'; ctx.lineWidth = 2;
  for (let i = 0; i < 90; i++) {                       // sun glitter on water
    const x = rnd() * W, y = rnd() * H, l = 8 + rnd() * 26;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l, y); ctx.stroke();
  }
  // island: sand rim, then grass
  const island = (inset, style) => {
    ctx.beginPath();
    SAMPLES.forEach((p, i) => {
      const x = p.x + p.nx * 0, y = p.y; // centreline scaled toward middle below
      const mx = 620 + (x - 620) * inset, my = 380 + (y - 380) * inset;
      i ? ctx.lineTo(mx, my) : ctx.moveTo(mx, my);
    });
    ctx.closePath(); ctx.fillStyle = style; ctx.fill();
  };
  island(1.16, '#e8cf9a'); island(1.10, '#7db35c'); island(1.045, '#86bd63');
  // dirt shortcut under the asphalt edges
  ctx.beginPath(); ctx.moveTo(...SHORTCUT.a); ctx.lineTo(...SHORTCUT.b);
  ctx.lineWidth = SHORTCUT.half * 2; ctx.strokeStyle = '#b98a56';
  ctx.lineCap = 'round'; ctx.stroke();
  ctx.lineWidth = SHORTCUT.half * 2 - 14; ctx.strokeStyle = '#c79a63'; ctx.stroke();
  // kerbs, asphalt, edges, centre dashes
  strokePath(ctx, TRACK_HALF * 2 + 16, '#d64541');
  strokePath(ctx, TRACK_HALF * 2 + 16, '#f4f1e8', [26, 26]);
  strokePath(ctx, TRACK_HALF * 2, '#3c4148');
  strokePath(ctx, TRACK_HALF * 2 - 6, '#454b54');
  strokePath(ctx, 3, 'rgba(255,255,255,0.55)', [4, 30]);
  // tyre marks on the racing line
  ctx.globalAlpha = 0.10; strokePath(ctx, 26, '#14161a'); ctx.globalAlpha = 1;
  // start/finish chequers + grid slots
  const st = pointAt(0);
  ctx.save(); ctx.translate(st.x, st.y); ctx.rotate(st.angle);
  for (let r = 0; r < 8; r++) for (let q = 0; q < 2; q++) {
    ctx.fillStyle = (r + q) % 2 ? '#f8f8f8' : '#16181c';
    ctx.fillRect(q * 9 - 9, -TRACK_HALF + r * (TRACK_HALF * 2 / 8), 9, TRACK_HALF * 2 / 8);
  }
  ctx.restore();
  for (let i = 0; i < 8; i++) {                        // grid boxes behind the line
    const row = Math.floor(i / 2), col = i % 2;
    const g = pointAt(-42 - row * 54, col ? 25 : -25);
    ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.angle);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2.5;
    ctx.strokeRect(-17, -13, 34, 26); ctx.restore();
  }
  // grandstand + banner on the infield of the bottom straight
  ctx.fillStyle = '#8a4b3a'; ctx.fillRect(500, 512, 240, 34);
  ctx.fillStyle = '#a85f49'; ctx.fillRect(500, 512, 240, 10);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = ['#ffd166', '#ef476f', '#8ecae6', '#f4f1e8'][i % 4];
    ctx.beginPath(); ctx.arc(508 + (i % 30) * 7.8, 530 + Math.floor(i / 30) * 10, 2.6, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#173a4d'; ctx.fillRect(470, 478, 300, 26);
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('★ LANTERN BAY GRAND PRIX ★', 620, 497);
  // lantern strings across the infield
  const lantern = (x, y, col) => {
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, 6, 8, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,150,0.35)';
    ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); ctx.fill();
  };
  [[300, 300, 760, 330], [380, 430, 880, 420], [250, 250, 560, 470]].forEach(([x1, y1, x2, y2]) => {
    ctx.strokeStyle = 'rgba(30,30,30,0.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + 42, x2, y2); ctx.stroke();
    for (let i = 1; i < 12; i++) {
      const u = i / 12, mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + 42;
      const x = (1 - u) ** 2 * x1 + 2 * (1 - u) * u * mx + u * u * x2;
      const y = (1 - u) ** 2 * y1 + 2 * (1 - u) * u * my + u * u * y2;
      lantern(x, y + 9, ['#ff5964', '#ffd166', '#ff9f68'][i % 3]);
    }
  });
  // trees, rocks, boats, umbrellas
  for (let i = 0; i < 64; i++) {
    const p = SAMPLES[Math.floor(rnd() * SAMPLES.length)];
    // trees grow on the island infield only: offset toward its centre
    const cx = 620 - p.x, cy = 380 - p.y, cd = Math.hypot(cx, cy) || 1;
    const off = TRACK_HALF + 24 + rnd() * 86;
    const x = p.x + cx / cd * off, y = p.y + cy / cd * off;
    if (x < 24 || x > W - 24 || y < 70 || y > H - 24) continue;
    if (x > 450 && x < 790 && y > 462 && y < 562) continue;   // banner + grandstand
    if (distToSegment(x, y, SHORTCUT.a, SHORTCUT.b) < 56) continue;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(x + 4, y + 6, 15, 6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = ['#2e7d46', '#359155', '#27804f'][i % 3];
    ctx.beginPath(); ctx.arc(x, y, 13 + rnd() * 7, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.arc(x - 4, y - 5, 7, 0, 7); ctx.fill();
  }
  [[64, 330], [1216, 330]].forEach(([x, y], i) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(i * 0.9 + 0.4);
    ctx.fillStyle = '#f4f1e8'; ctx.beginPath();
    ctx.moveTo(-22, 0); ctx.lineTo(22, 0); ctx.lineTo(12, 10); ctx.lineTo(-12, 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = ['#ef476f', '#ffd166', '#8ecae6', '#ff9f68'][i];
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(0, 0); ctx.lineTo(16, 0);
    ctx.closePath(); ctx.fill(); ctx.restore();
  });
  return c;
}
