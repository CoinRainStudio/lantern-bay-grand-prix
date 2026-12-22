// Kart physics and rival AI. A kart is a velocity-vector body: the engine
// pushes along its nose, tyres kill sideways slide (less while drifting),
// and surfaces cap its speed. AI karts chase a point on the centreline.
import { pointAt, nearestS, surfaceAt, TRACK_LEN, TRACK_HALF } from './track.js';

export const RACERS = [
  { name: 'YOU',   color: '#ffd166', dark: '#c99327', helmet: '#ef476f' },
  { name: 'Momo',  color: '#ef476f', dark: '#b92f52', helmet: '#f4f1e8' },
  { name: 'Pico',  color: '#4cc9f0', dark: '#2b8fb5', helmet: '#173a4d' },
  { name: 'Suki',  color: '#80ed99', dark: '#4cae63', helmet: '#ef476f' },
  { name: 'Bruno', color: '#ff9f68', dark: '#c96f3d', helmet: '#3c4148' },
  { name: 'Alba',  color: '#c77dff', dark: '#9256c9', helmet: '#ffd166' },
  { name: 'Kiko',  color: '#f4f1e8', dark: '#b9b3a4', helmet: '#4cc9f0' },
  { name: 'Taro',  color: '#2ec4b6', dark: '#1d8f84', helmet: '#ff9f68' },
];
export const TOTAL_LAPS = 5;
const BASE_TOP = 252;            // px/s on asphalt
const SURFACE = { asphalt: 1, dirt: 0.72, grass: 0.42 };

export function makeKart(i) {
  const row = Math.floor(i / 2), col = i % 2;
  const g = pointAt(-42 - row * 54, col ? 25 : -25);
  return {
    i, ...RACERS[i], isPlayer: i === 0,
    x: g.x, y: g.y, angle: g.angle, vx: 0, vy: 0,
    sIdx: g.idx, total: -42 - row * 54, lapStart: null, bestLap: null,
    item: null, roulette: 0, boost: 0, shield: 0, spin: 0, finished: false,
    finishTime: null, place: i + 1, driftCharge: 0, drifting: false,
    skill: 1, baseSkill: i === 0 ? 1 : 0.88 + ((i * 37) % 10) * 0.012,   // 0.88 .. 0.988
    lane: (col ? 1 : -1) * (8 + (i % 3) * 9), lanePhase: i * 1.7,
    itemTimer: 0, surface: 'asphalt', steerVis: 0,
  };
}
export const speedOf = k => Math.hypot(k.vx, k.vy);
export const lapOf = k => Math.max(1, Math.min(TOTAL_LAPS, Math.floor(k.total / TRACK_LEN) + 1));

function angleLerp(a, b, u) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * u;
}

// ctrl: {throttle -1..1, steer -1..1, drift bool}
export function stepKart(k, ctrl, dt, raceTime) {
  const near = nearestS(k.x, k.y, k.sIdx);
  k.sIdx = near.idx;
  // unwrap arc length into total race distance
  const prevS = ((k.total % TRACK_LEN) + TRACK_LEN) % TRACK_LEN;
  let delta = near.s - prevS;
  if (delta > TRACK_LEN / 2) delta -= TRACK_LEN;
  if (delta < -TRACK_LEN / 2) delta += TRACK_LEN;
  if (Math.abs(delta) < 60) k.total += delta;
  k.surface = surfaceAt(k.x, k.y, near.dist);

  if (k.spin > 0) {
    k.spin -= dt; k.angle += dt * 11; ctrl = { throttle: 0, steer: 0, drift: false };
  }
  const fwd = { x: Math.cos(k.angle), y: Math.sin(k.angle) };
  const fSpeed = k.vx * fwd.x + k.vy * fwd.y;
  const boosting = k.boost > 0;
  if (boosting) k.boost -= dt;
  if (k.shield > 0) k.shield -= dt;

  // steering: sharper while drifting, scaled by speed so karts can't pirouette
  const steerAuthority = Math.min(1, Math.abs(fSpeed) / 90) * (fSpeed < 0 ? -1 : 1);
  const turnRate = (ctrl.drift && Math.abs(fSpeed) > 120) ? 3.1 : 2.25;
  k.angle += ctrl.steer * turnRate * steerAuthority * dt;
  k.steerVis = ctrl.steer;

  // drift charge -> release boost (blue at 0.7s, orange at 1.5s)
  const wantDrift = ctrl.drift && Math.abs(ctrl.steer) > 0.25 && fSpeed > 130 && k.spin <= 0;
  if (wantDrift) { k.drifting = true; k.driftCharge += dt; }
  else {
    if (k.drifting && k.driftCharge > 0.7) k.boost = Math.max(k.boost, k.driftCharge > 1.5 ? 1.15 : 0.55);
    k.drifting = false; k.driftCharge = 0;
  }

  // engine + surface cap; boost lifts the cap and adds shove
  const cap = BASE_TOP * k.skill * SURFACE[k.surface] * (boosting ? 1.42 : 1);
  const accel = boosting ? 340 : 215;
  if (ctrl.throttle > 0 && fSpeed < cap) {
    k.vx += fwd.x * accel * ctrl.throttle * dt;
    k.vy += fwd.y * accel * ctrl.throttle * dt;
  } else if (ctrl.throttle < 0) {
    const brake = fSpeed > 12 ? 330 : 150;
    if (fSpeed > -85) { k.vx -= fwd.x * brake * dt; k.vy -= fwd.y * brake * dt; }
  }
  // grip: kill lateral velocity (drift keeps some slide), plus rolling drag
  const nf = { x: Math.cos(k.angle), y: Math.sin(k.angle) };
  const lat = { x: -nf.y, y: nf.x };
  const vF = k.vx * nf.x + k.vy * nf.y, vL = k.vx * lat.x + k.vy * lat.y;
  const grip = k.drifting ? 2.1 : 8.5;
  const keepL = Math.exp(-grip * dt);
  const drag = Math.exp(-(k.surface === 'grass' ? 0.9 : 0.22) * dt);
  const over = Math.max(0, vF - cap);
  const vF2 = (vF - over * Math.min(1, 2.2 * dt)) * (ctrl.throttle > 0 ? 1 : drag);
  k.vx = nf.x * vF2 + lat.x * vL * keepL;
  k.vy = nf.y * vF2 + lat.y * vL * keepL;
  k.x += k.vx * dt; k.y += k.vy * dt;
  k.x = Math.max(18, Math.min(1262, k.x));
  k.y = Math.max(66, Math.min(702, k.y));

  // lap timing / finish
  if (!k.finished && raceTime != null) {
    const lapIdx = Math.floor(k.total / TRACK_LEN);
    if (k.lapStart == null && k.total >= 0) k.lapStart = raceTime;
    if (k._lapIdx == null) k._lapIdx = lapIdx;
    if (lapIdx > k._lapIdx) {
      if (k.lapStart != null && lapIdx >= 1) {
        const lt = raceTime - k.lapStart;
        if (k.bestLap == null || lt < k.bestLap) k.bestLap = lt;
        k.lapStart = raceTime;
      }
      k._lapIdx = lapIdx;
      if (k.isPlayer) k.justLapped = lapIdx;
    }
    if (k.total >= TOTAL_LAPS * TRACK_LEN) {
      k.finished = true; k.finishTime = raceTime;
    }
  }
}

export function collideKarts(karts) {
  for (let a = 0; a < karts.length; a++) for (let b = a + 1; b < karts.length; b++) {
    const A = karts[a], B = karts[b];
    const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy);
    if (d > 0.01 && d < 30) {
      const push = (30 - d) / 2, ux = dx / d, uy = dy / d;
      A.x -= ux * push; A.y -= uy * push; B.x += ux * push; B.y += uy * push;
      const rel = (B.vx - A.vx) * ux + (B.vy - A.vy) * uy;
      if (rel < 0) {
        A.vx += ux * rel * 0.55; A.vy += uy * rel * 0.55;
        B.vx -= ux * rel * 0.55; B.vy -= uy * rel * 0.55;
      }
    }
  }
}

// Rival brain: chase a lookahead point, brake for curvature, mild rubber-band.
export function aiControl(k, player, dt, time) {
  const gap = player.total - k.total;                    // >0: AI behind player
  const band = Math.max(-0.05, Math.min(0.07, gap / 9000));
  k.skill = k.baseSkill * (1 + band);
  const look = 52 + speedOf(k) * 0.42;
  const lane = Math.sin(time * 0.35 + k.lanePhase) * 17 + k.lane * 0.4;
  const target = pointAt(k.total + look, Math.max(-TRACK_HALF + 12, Math.min(TRACK_HALF - 12, lane)));
  const want = Math.atan2(target.y - k.y, target.x - k.x);
  let diff = (want - k.angle) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  // curvature ahead decides braking
  const ahead = pointAt(k.total + 150);
  let bend = (ahead.angle - k.angle) % (Math.PI * 2);
  if (bend > Math.PI) bend -= Math.PI * 2;
  if (bend < -Math.PI) bend += Math.PI * 2;
  const brake = Math.abs(bend) > 0.95 && speedOf(k) > 165;
  return {
    throttle: brake ? -0.55 : 1,
    steer: Math.max(-1, Math.min(1, diff * 2.4)),
    drift: Math.abs(diff) > 0.62 && speedOf(k) > 170,
  };
}
export function rankKarts(karts) {
  const order = [...karts].sort((a, b) =>
    (b.finished - a.finished) ||
    (a.finished && b.finished ? a.finishTime - b.finishTime : b.total - a.total));
  order.forEach((k, idx) => k.place = idx + 1);
  return order;
}
export { angleLerp };
