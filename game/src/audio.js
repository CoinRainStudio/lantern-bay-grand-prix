// Synthesized sound: engine hum that follows speed, countdown beeps,
// pickup chime, boost whoosh, spin thud and a finish jingle. No audio files.
let ctx = null, engine = null, engineGain = null, muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 55;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
  } catch { ctx = null; }
}
export function setMuted(m) { muted = m; if (engineGain) engineGain.gain.value = 0; }
export const isMuted = () => muted;
export function engineSound(speedRatio, racing) {
  if (!ctx || muted) return;
  engine.frequency.setTargetAtTime(52 + speedRatio * 165, ctx.currentTime, 0.06);
  engineGain.gain.setTargetAtTime(racing ? 0.028 + speedRatio * 0.03 : 0, ctx.currentTime, 0.09);
}
function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + dur + 0.02);
}
export const sfx = {
  count: last => tone(last ? 880 : 440, last ? 0.42 : 0.18, 'square', 0.09),
  pickup: () => { tone(920, 0.09, 'sine', 0.1); tone(1380, 0.12, 'sine', 0.1, null, 0.07); },
  item: () => tone(660, 0.16, 'triangle', 0.12, 990),
  boost: () => tone(220, 0.45, 'sawtooth', 0.07, 720),
  hit: () => tone(160, 0.3, 'square', 0.1, 60),
  lap: () => { tone(740, 0.12, 'triangle', 0.11); tone(1108, 0.2, 'triangle', 0.11, null, 0.1); },
  finish: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.13, null, i * 0.14)),
  click: () => tone(700, 0.06, 'sine', 0.07),
};
