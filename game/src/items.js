// Item boxes and the five Lantern Bay items. Trailing racers draw stronger
// items, so a race is never decided on lap one: comebacks are built in.
import { pointAt } from './track.js';

export const ITEM_ICON = { chili: '🌶', triple: '🌶🌶', bubble: '🫧', oil: '🛢', plane: '✈' };
// rows of glowing crates across the track, plus two on the dirt shortcut
const BOX_SPOTS = [];
[380, 800, 1220, 1640, 2060].forEach(s => [-26, 0, 26].forEach(lat => BOX_SPOTS.push([s, lat])));
export function makeItemBoxes() {
  return BOX_SPOTS.map(([s, lat], i) => {
    const p = pointAt(s, lat);
    return { x: p.x, y: p.y, s, active: true, timer: 0, phase: i * 0.7 };
  });
}
export function drawItem(place) {
  const r = Math.random();
  if (place <= 2) return r < 0.45 ? 'oil' : r < 0.8 ? 'bubble' : 'chili';
  if (place <= 5) return r < 0.4 ? 'chili' : r < 0.65 ? 'plane' : r < 0.85 ? 'bubble' : 'oil';
  return r < 0.35 ? 'triple' : r < 0.7 ? 'plane' : 'chili';
}

// world: {oils:[{x,y,owner,age}], planes:[{x,y,angle,target,owner}], burst(k,kind)}
export function useItem(k, karts, world) {
  if (!k.item || k.spin > 0 || k.finished) return false;
  const item = k.item;
  if (item === 'chili' || item === 'triple') {
    k.boost = Math.max(k.boost, 1.25);
    world.burst(k, 'flame');
    if (item === 'triple') { k.item = 'chili'; k._chilisLeft = 2; }  // two more in hand
    else if (k._chilisLeft > 1) { k._chilisLeft--; k.item = 'chili'; }
    else { k._chilisLeft = 0; k.item = null; }
  } else if (item === 'bubble') {
    k.shield = 9; k.item = null; world.burst(k, 'bubble');
  } else if (item === 'oil') {
    world.oils.push({ x: k.x - Math.cos(k.angle) * 26, y: k.y - Math.sin(k.angle) * 26,
                      owner: k.i, age: 0 });
    k.item = null;
  } else if (item === 'plane') {
    const ahead = karts.filter(o => o !== k && !o.finished && o.total > k.total)
                       .sort((a, b) => a.total - b.total)[0];
    world.planes.push({ x: k.x, y: k.y, angle: k.angle, target: ahead || null,
                        owner: k.i, age: 0 });
    k.item = null;
  }
  return true;
}

export function hitKart(k, world) {
  if (k.shield > 0) { k.shield = 0; world.burst(k, 'bubble'); return 'blocked'; }
  if (k.spin <= 0) { k.spin = 1.15; k.vx *= 0.25; k.vy *= 0.25; k.boost = 0; world.burst(k, 'stars'); }
  return 'spun';
}

export function stepItems(world, karts, dt, events) {
  for (const box of world.boxes) {
    if (!box.active) { box.timer -= dt; if (box.timer <= 0) box.active = true; continue; }
    for (const k of karts) {
      if (k.finished || k.item || k.roulette > 0) continue;
      if (Math.hypot(k.x - box.x, k.y - box.y) < 26) {
        box.active = false; box.timer = 6;
        k.roulette = 0.85; k._pendingItem = drawItem(k.place);
        events.push({ type: 'pickup', kart: k });
        break;
      }
    }
  }
  for (const k of karts) {
    if (k.roulette > 0) {
      k.roulette -= dt;
      if (k.roulette <= 0) { k.item = k._pendingItem; events.push({ type: 'item', kart: k }); }
    }
  }
  world.oils = world.oils.filter(o => (o.age += dt) < 26);
  for (const o of world.oils) {
    if (o.age < 0.7) continue;
    for (const k of karts) {
      if (k.i === o.owner && o.age < 3) continue;
      if (!k.finished && Math.hypot(k.x - o.x, k.y - o.y) < 21) {
        events.push({ type: 'hit', kart: k, result: hitKart(k, world) });
        o.age = 99;
      }
    }
  }
  world.planes = world.planes.filter(p => (p.age += dt) < 7);
  for (const p of world.planes) {
    const t = p.target;
    if (t && !t.finished) {
      const want = Math.atan2(t.y - p.y, t.x - p.x);
      let d = (want - p.angle) % (Math.PI * 2);
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      p.angle += Math.max(-3.4 * dt, Math.min(3.4 * dt, d));
      if (Math.hypot(t.x - p.x, t.y - p.y) < 24) {
        events.push({ type: 'hit', kart: t, result: hitKart(t, world) });
        p.age = 99;
      }
    }
    p.x += Math.cos(p.angle) * 330 * dt;
    p.y += Math.sin(p.angle) * 330 * dt;
  }
}
