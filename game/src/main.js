// Lantern Bay Grand Prix — an original 8-kart, 5-lap harbour race.
// State machine (title -> countdown -> racing -> results), the fixed-step
// loop, particles, and staged screenshot scenes (?shot=grid|race|drift|finish).
import { renderStatic, pointAt, TRACK_LEN } from './track.js';
import { makeKart, stepKart, aiControl, collideKarts, rankKarts, speedOf, lapOf } from './karts.js';
import { makeItemBoxes, stepItems, useItem } from './items.js';
import { drawWorld, drawHUD, drawTitle, drawResults, BUTTONS } from './render.js';
import { initInput, playerControl, itemPressed, mouse } from './input.js';
import { t, toggleLang } from './i18n.js';
import { initAudio, engineSound, sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

const state = {
  phase: 'title', time: 0, raceTime: 0, countdown: 0, paused: false,
  karts: [], order: [], particles: [], message: '', messageUntil: 0,
  world: null, staticCanvas: renderStatic(), finishAt: null, frozen: false,
};
function burst(k, kind) {
  const conf = { flame: ['#ffb703', '#fb8500', '#fff3b0'], stars: ['#ffd166', '#ffffff'],
                 bubble: ['#aee7ff', '#ffffff'] }[kind] || ['#ffffff'];
  for (let i = 0; i < 22; i++) {
    const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 130;
    state.particles.push({ x: k.x, y: k.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.55, max: 0.55, r: 2.5 + Math.random() * 3.5,
      color: conf[i % conf.length] });
  }
}
function resetRace() {
  state.karts = Array.from({ length: 8 }, (_, i) => makeKart(i));
  state.world = { boxes: makeItemBoxes(), oils: [], planes: [], burst };
  state.particles = []; state.raceTime = 0; state.finishAt = null;
  state.order = rankKarts(state.karts);
}
resetRace();

function say(msg, secs = 1.6) { state.message = msg; state.messageUntil = state.time + secs; }
function startCountdown() {
  resetRace(); state.phase = 'countdown'; state.countdown = 3.4; state._beep = 4;
}
const inBtn = (b, yOff = 0) => mouse.x >= b.x && mouse.x <= b.x + b.w &&
                               mouse.y >= b.y + yOff && mouse.y <= b.y + yOff + b.h;

initInput(canvas, code => {
  initAudio();
  if (code === 'KeyL') toggleLang();
  if (code === 'KeyM') setMuted(!isMuted());
  if (code === 'KeyP' || code === 'Escape') {
    if (state.phase === 'racing' || state.phase === 'countdown') state.paused = !state.paused;
  }
  if (code === 'KeyR' && state.phase !== 'title') startCountdown();
  if ((code === 'Enter' || code === 'Space') && state.phase === 'title') startCountdown();
  else if ((code === 'Enter' || code === 'Space') && state.phase === 'results') startCountdown();
});

function handleClick() {
  if (!mouse.clicked) return;
  mouse.clicked = false;
  initAudio();
  if (inBtn(BUTTONS.lang)) { toggleLang(); sfx.click(); return; }
  if (state.phase === 'title' && inBtn(BUTTONS.start)) { sfx.click(); startCountdown(); }
  else if (state.phase === 'results' && inBtn(BUTTONS.start, 84)) { sfx.click(); startCountdown(); }
  else if (state.phase === 'racing') {           // click also fires the item
    if (useItem(state.karts[0], state.karts, state.world)) sfx.boost();
  }
}

function step(dt) {
  state.time += dt;
  handleClick();
  if (state.paused || state.frozen) return;
  const player = state.karts[0];

  if (state.phase === 'countdown') {
    state.countdown -= dt;
    const n = Math.ceil(state.countdown - 0.4);
    if (n !== state._beep && n >= 0) { state._beep = n; sfx.count(n === 0); }
    say(state.countdown > 0.4 ? String(Math.max(1, n)) : t().go, 0.5);
    if (state.countdown <= 0) { state.phase = 'racing'; say(t().go, 0.9); }
    return;
  }
  if (state.phase !== 'racing' && state.phase !== 'results') return;

  if (state.phase === 'racing') state.raceTime += dt;
  const events = [];
  for (const k of state.karts) {
    let ctrl;
    if (k.finished) ctrl = { throttle: 0.55, steer: 0, drift: false };   // victory cruise
    else if (k.isPlayer) {
      ctrl = state.phase === 'racing' ? playerControl(k) : { throttle: 0, steer: 0, drift: false };
      if (state.phase === 'racing' && itemPressed() && useItem(k, state.karts, state.world)) {
        sfx.boost();
      }
    } else {
      ctrl = aiControl(k, player, dt, state.time);
      if (k.item) {
        k.itemTimer -= dt;
        if (k.itemTimer <= 0) { useItem(k, state.karts, state.world); k.itemTimer = 2 + Math.random() * 3; }
      } else k.itemTimer = 1.2 + Math.random() * 2.6;
    }
    const wasBoost = k.boost > 0;
    stepKart(k, ctrl, dt, state.phase === 'racing' ? state.raceTime : null);
    if (k.isPlayer && !wasBoost && k.boost > 0) sfx.boost();
    if (k.justLapped != null) {
      const lap = k.justLapped + 1; k.justLapped = null;
      if (lap === 5) { say(t().finalLap, 1.8); sfx.lap(); }
      else if (lap >= 2) { say(t().lapMsg(lap), 1.5); sfx.lap(); }
    }
    // tyre smoke / dirt spray
    if ((k.drifting || k.surface !== 'asphalt') && speedOf(k) > 90 && Math.random() < 0.55) {
      state.particles.push({ x: k.x - Math.cos(k.angle) * 14, y: k.y - Math.sin(k.angle) * 14,
        vx: -k.vx * 0.15 + (Math.random() - 0.5) * 30, vy: -k.vy * 0.15 + (Math.random() - 0.5) * 30,
        life: 0.5, max: 0.5, r: 3 + Math.random() * 4,
        color: k.surface === 'grass' ? '#7db35c' : k.surface === 'dirt' ? '#c79a63' : '#e8e8e8' });
    }
  }
  collideKarts(state.karts);
  stepItems(state.world, state.karts, dt, events);
  for (const e of events) {
    if (e.kart.isPlayer && e.type === 'pickup') sfx.pickup();
    if (e.kart.isPlayer && e.type === 'item') sfx.item();
    if (e.type === 'hit' && (e.kart.isPlayer || Math.hypot(e.kart.x - player.x, e.kart.y - player.y) < 320)) sfx.hit();
  }
  state.order = rankKarts(state.karts);
  state.particles = state.particles.filter(p => {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.life > 0;
  });
  engineSound(Math.min(1, speedOf(player) / 330), state.phase === 'racing');

  if (state.phase === 'racing' && player.finished) {
    if (state.finishAt == null) { state.finishAt = state.time; say(t().finish, 2.2); sfx.finish(); }
    if (state.time - state.finishAt > 2.4) state.phase = 'results';
  }
}

function draw() {
  drawWorld(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  else {
    drawHUD(ctx, state);
    if (state.phase === 'results') drawResults(ctx, state);
    if (state.paused) {
      ctx.fillStyle = 'rgba(6,26,38,0.55)'; ctx.fillRect(0, 0, 1280, 720);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 42px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(t().paused, 640, 370);
    }
  }
}

// ---- staged screenshot scenes (real renders, frozen mid-action) -----------
function place(k, total, lane, speed = 210) {
  const p = pointAt(total, lane);
  k.x = p.x; k.y = p.y; k.angle = p.angle; k.sIdx = p.idx; k.total = total;
  k.vx = p.tx * speed; k.vy = p.ty * speed;
}
function stageShot(name) {
  state.frozen = true; state.time = 12.3;
  const [p, ...ai] = state.karts;
  if (name === 'grid') {
    state.phase = 'countdown'; say('3', 99);
  } else if (name === 'race') {
    state.phase = 'racing'; state.raceTime = 12.8;
    place(p, TRACK_LEN + 430, -14); p.item = 'chili'; p.bestLap = 10.1; p.boost = 0.8;
    ai.forEach((k, i) => place(k, TRACK_LEN + 430 + [150, 95, 40, -70, -150, -240, -330][i],
                               [-22, 18, -4, 24, -18, 10, -26][i]));
    state.world.oils.push({ x: p.x + 130, y: p.y - 46, owner: 1, age: 2 });
    say(t().lapMsg(2), 99);
  } else if (name === 'drift') {
    state.phase = 'racing'; state.raceTime = 46.8;
    const at = TRACK_LEN * 4 + 840;                     // final lap, harbour curve
    place(p, at, 16); p.angle += 0.5; p.drifting = true; p.boost = 1.0;
    p.item = 'plane'; p.bestLap = 9.4;
    ai.forEach((k, i) => place(k, at + [120, 55, -60, -140, -230, -320, -420][i],
                               [-16, 20, -24, 8, 26, -10, 14][i]));
    for (let i = 0; i < 26; i++) burst(p, i % 2 ? 'flame' : 'stars');
    say(t().finalLap, 99);
  } else if (name === 'finish') {
    state.phase = 'racing'; state.raceTime = 54.6;
    place(p, TRACK_LEN * 5 + 26, -6, 240);
    p.finished = true; p.finishTime = 54.6; p.bestLap = 9.1;
    ai.forEach((k, i) => place(k, TRACK_LEN * 5 - [90, 170, 260, 380, 520, 690, 880][i],
                               [20, -18, 8, -26, 16, -8, 24][i]));
    for (let i = 0; i < 3; i++) burst(p, 'stars');
    say(t().finish, 99);
  }
  state.order = rankKarts(state.karts);
}
if (params.get('shot')) stageShot(params.get('shot'));
if (params.get('lang') === 'zh') toggleLang();

let last = performance.now(), acc = 0;
function frame(now) {
  acc += Math.min(0.1, (now - last) / 1000); last = now;
  const dt = 1 / 120;
  while (acc >= dt) { step(dt); acc -= dt; }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__lanternBay = { state, startCountdown, lapOf };   // playtest hook
