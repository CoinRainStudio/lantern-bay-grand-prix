// All drawing: karts, item crates, oil, paper planes, particles, the HUD
// (lap counter, position, item slot, standings) and the title/results cards.
import { W, H, SHORTCUT } from './track.js';
import { t, fmtTime } from './i18n.js';
import { ITEM_ICON } from './items.js';
import { lapOf, speedOf, TOTAL_LAPS } from './karts.js';

export const BUTTONS = {
  start: { x: 490, y: 468, w: 300, h: 62 },
  lang: { x: 1136, y: 14, w: 128, h: 40 },
};
const ORDINAL = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(10,32,46,${alpha})`;
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 2; ctx.stroke();
}

export function drawKart(ctx, k, time) {
  ctx.save(); ctx.translate(k.x, k.y);
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(3, 6, 19, 11, 0, 0, 7); ctx.fill();
  ctx.rotate(k.angle);
  if (k.boost > 0) {                                   // boost flames
    const fl = 22 + Math.sin(time * 42 + k.i) * 7;
    const grad = ctx.createLinearGradient(-16, 0, -16 - fl, 0);
    grad.addColorStop(0, '#fff3b0'); grad.addColorStop(0.4, '#ff9f1c');
    grad.addColorStop(1, 'rgba(239,71,111,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(-15, -6); ctx.lineTo(-16 - fl, 0); ctx.lineTo(-15, 6);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#191c20';                           // wheels
  [[11, -13], [11, 9], [-13, -13], [-13, 9]].forEach(([x, y]) => {
    roundRect(ctx, x - 5, y, 11, 6, 2); ctx.fill();
  });
  ctx.fillStyle = k.dark;                              // rear wing
  roundRect(ctx, -19, -14, 7, 28, 3); ctx.fill();
  ctx.fillStyle = k.color;                             // body + nose
  roundRect(ctx, -16, -11, 30, 22, 8); ctx.fill();
  ctx.beginPath(); ctx.moveTo(12, -8); ctx.lineTo(24, 0); ctx.lineTo(12, 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';           // racing stripe
  ctx.fillRect(-14, -2.5, 30, 5);
  ctx.fillStyle = '#23272e';                           // seat
  ctx.beginPath(); ctx.ellipse(-3, 0, 9, 8, 0, 0, 7); ctx.fill();
  ctx.fillStyle = k.helmet;                            // driver helmet
  ctx.beginPath(); ctx.arc(-2, 0, 7.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#173a4d';                           // visor
  ctx.beginPath(); ctx.ellipse(2.5, 0, 4, 5.5, 0, 0, 7); ctx.fill();
  ctx.restore();
  if (k.shield > 0) {
    ctx.strokeStyle = 'rgba(140,220,255,0.9)'; ctx.lineWidth = 2.5;
    ctx.fillStyle = 'rgba(140,220,255,0.16)';
    ctx.beginPath(); ctx.arc(k.x, k.y, 27 + Math.sin(time * 6) * 2, 0, 7);
    ctx.fill(); ctx.stroke();
  }
  if (k.spin > 0) {
    ctx.font = '15px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('💫', k.x, k.y - 26 + Math.sin(time * 9) * 3);
  }
  if (k.isPlayer) {                                    // YOU marker
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(k.x, k.y - 23 + Math.sin(time * 5) * 2.5);
    ctx.lineTo(k.x - 7, k.y - 34 + Math.sin(time * 5) * 2.5);
    ctx.lineTo(k.x + 7, k.y - 34 + Math.sin(time * 5) * 2.5);
    ctx.closePath(); ctx.fill();
    ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 3;
    ctx.strokeText(t().you, k.x, k.y - 39); ctx.fillText(t().you, k.x, k.y - 39);
  }
}

export function drawWorld(ctx, state) {
  ctx.drawImage(state.staticCanvas, 0, 0);
  const time = state.time;
  // shortcut sign
  ctx.save();
  ctx.translate((SHORTCUT.a[0] + SHORTCUT.b[0]) / 2 + 44, (SHORTCUT.a[1] + SHORTCUT.b[1]) / 2);
  ctx.rotate(-0.42);
  ctx.fillStyle = '#6b4a2b'; roundRect(ctx, -52, -13, 104, 26, 6); ctx.fill();
  ctx.fillStyle = '#ffe9b8'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('↖ ' + t().shortcut, 0, 5);
  ctx.restore();
  for (const o of state.world.oils) {
    ctx.fillStyle = 'rgba(18,16,24,0.82)';
    ctx.beginPath(); ctx.ellipse(o.x, o.y, 17, 12, o.x % 3, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(120,90,200,0.35)';
    ctx.beginPath(); ctx.ellipse(o.x - 4, o.y - 3, 7, 4, 0, 0, 7); ctx.fill();
  }
  for (const box of state.world.boxes) {
    if (!box.active) continue;
    const bob = Math.sin(time * 3.4 + box.phase) * 3;
    ctx.save(); ctx.translate(box.x, box.y + bob);
    ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 14;
    const g = ctx.createLinearGradient(-13, -13, 13, 13);
    g.addColorStop(0, '#ffe29a'); g.addColorStop(1, '#ff9f1c');
    ctx.fillStyle = g; roundRect(ctx, -13, -13, 26, 26, 6); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#7a3b06'; ctx.font = 'bold 19px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('★', 0, 7);
    ctx.restore();
  }
  for (const p of state.world.planes) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-11, -9); ctx.lineTo(-5, 0); ctx.lineTo(-11, 9);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#9db8c6'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();
  }
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  [...state.karts].sort((a, b) => a.y - b.y).forEach(k => drawKart(ctx, k, time));
}

export function drawHUD(ctx, state) {
  const L = t(), p = state.karts[0];
  panel(ctx, 14, 12, 470, 64, 0.72);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(L.lap, 32, 38); ctx.fillText(L.pos, 150, 38); ctx.fillText(L.time, 272, 38);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`${lapOf(p)}/${TOTAL_LAPS}`, 32, 70);
  ctx.fillText(ORDINAL[p.place - 1], 150, 70);
  ctx.font = 'bold 27px sans-serif';
  ctx.fillText(fmtTime(state.raceTime), 272, 68);
  ctx.font = '13px sans-serif'; ctx.fillStyle = '#bfe3f2';
  ctx.fillText(`${L.best} ${fmtTime(p.bestLap)}`, 392, 68);
  // standings
  panel(ctx, 14, 88, 148, 196, 0.62);
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 13px sans-serif';
  ctx.fillText(L.standings, 26, 110);
  state.order.forEach((k, i) => {
    const y = 132 + i * 19;
    ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(32, y - 4, 6, 0, 7); ctx.fill();
    ctx.fillStyle = k.isPlayer ? '#ffd166' : '#eaf6fb';
    ctx.font = (k.isPlayer ? 'bold ' : '') + '14px sans-serif';
    ctx.fillText(`${i + 1}. ${k.isPlayer ? L.you : k.name}`, 46, y);
    if (k.finished) { ctx.fillStyle = '#80ed99'; ctx.fillText('🏁', 132, y); }
  });
  // item slot
  panel(ctx, 1052, 88, 214, 92, 0.72);
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(L.item, 1159, 112);
  ctx.font = '38px sans-serif';
  const icon = p.roulette > 0 ? ['🌶', '🫧', '🛢', '✈'][Math.floor(state.time * 14) % 4]
             : p.item ? ITEM_ICON[p.item] : '·';
  ctx.fillText(icon, 1159, 152);
  ctx.font = 'bold 15px sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText(p.item ? L.items[p.item] : L.empty, 1159, 174);
  if (p.item) {
    ctx.font = '12px sans-serif'; ctx.fillStyle = '#bfe3f2';
    ctx.fillText(L.itemHint, 1159, 196 - 4);
  }
  // speed
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px sans-serif';
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 5;
  const kmh = String(Math.round(speedOf(p) * 0.62));
  ctx.strokeText(kmh, 1210, 692); ctx.fillText(kmh, 1210, 692);
  ctx.font = 'bold 15px sans-serif'; ctx.fillStyle = '#ffd166';
  ctx.fillText(L.speed, 1262, 692);
  drawLangButton(ctx);
  if (state.message && state.time < state.messageUntil) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 64px sans-serif';
    ctx.strokeStyle = 'rgba(8,30,44,0.85)'; ctx.lineWidth = 10;
    ctx.strokeText(state.message, W / 2, 300);
    ctx.fillStyle = '#ffd166'; ctx.fillText(state.message, W / 2, 300);
  }
}
export function drawLangButton(ctx) {
  const b = BUTTONS.lang;
  panel(ctx, b.x, b.y, b.w, b.h, 0.72);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('🌐 ' + t().langBtn, b.x + b.w / 2, b.y + 27);
}
export function drawTitle(ctx, state) {
  const L = t();
  ctx.fillStyle = 'rgba(6,26,38,0.42)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 330, 118, 620, 452, 0.88);
  ctx.textAlign = 'center';
  ctx.font = '44px sans-serif'; ctx.fillText('🏮', 640, 186);
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 62px sans-serif';
  ctx.fillText(L.title, 640, 252);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 44px sans-serif';
  ctx.fillText(L.title2, 640, 306);
  ctx.fillStyle = '#bfe3f2'; ctx.font = '19px sans-serif';
  ctx.fillText(L.subtitle, 640, 344);
  ctx.font = '15.5px sans-serif'; ctx.fillStyle = '#eaf6fb';
  ctx.fillText(L.controls, 640, 392);
  ctx.fillText(L.controls2, 640, 420);
  const b = BUTTONS.start;
  const g = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
  g.addColorStop(0, '#ffb703'); g.addColorStop(1, '#fb8500');
  ctx.fillStyle = g; roundRect(ctx, b.x, b.y, b.w, b.h, 16); ctx.fill();
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#43260a'; ctx.font = 'bold 30px sans-serif';
  ctx.fillText('🏁 ' + L.start, 640, b.y + 42);
  drawLangButton(ctx);
}
export function drawResults(ctx, state) {
  const L = t(), p = state.karts[0];
  ctx.fillStyle = 'rgba(6,26,38,0.45)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 380, 96, 520, 528, 0.92);
  ctx.textAlign = 'center';
  ctx.font = '46px sans-serif'; ctx.fillText(p.place === 1 ? '🏆' : '🏁', 640, 162);
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 40px sans-serif';
  ctx.fillText(L.results, 640, 212);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 21px sans-serif';
  ctx.fillText(p.place === 1 ? L.winner : L.placed(p.place), 640, 248);
  state.order.forEach((k, i) => {
    const y = 292 + i * 34;
    if (k.isPlayer) { ctx.fillStyle = 'rgba(255,209,102,0.20)'; roundRect(ctx, 430, y - 24, 420, 32, 8); ctx.fill(); }
    ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(468, y - 6, 10, 0, 7); ctx.fill();
    ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff'; ctx.font = 'bold 20px sans-serif';
    ctx.fillText(`${ORDINAL[i]}  ${k.isPlayer ? L.you : k.name}`, 492, y);
    ctx.textAlign = 'right'; ctx.font = '18px sans-serif'; ctx.fillStyle = '#bfe3f2';
    ctx.fillText(k.finishTime != null ? fmtTime(k.finishTime) : fmtTime(state.raceTime) + '+', 838, y);
    ctx.textAlign = 'center';
  });
  const b = BUTTONS.start;
  const g = ctx.createLinearGradient(b.x, b.y + 84, b.x, b.y + 146);
  g.addColorStop(0, '#ffb703'); g.addColorStop(1, '#fb8500');
  ctx.fillStyle = g; roundRect(ctx, b.x, b.y + 84, b.w, b.h, 16); ctx.fill();
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#43260a'; ctx.font = 'bold 28px sans-serif';
  ctx.fillText('↻ ' + L.again, 640, b.y + 126);
  drawLangButton(ctx);
}
export { ORDINAL };
