// Keyboard + mouse input. WASD/arrows drive, SHIFT drifts, SPACE fires the
// item; holding the mouse steers the kart toward the pointer instead.
export const keys = {};
export const mouse = { x: 640, y: 360, down: false, clicked: false };
const HANDLED = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];

export function initInput(canvas, onKey) {
  addEventListener('keydown', e => {
    if (HANDLED.includes(e.code)) e.preventDefault();
    if (!e.repeat) onKey(e.code);
    keys[e.code] = true;
  });
  addEventListener('keyup', e => keys[e.code] = false);
  const toGame = e => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / r.width * 1280;
    mouse.y = (e.clientY - r.top) / r.height * 720;
  };
  canvas.addEventListener('pointermove', toGame);
  canvas.addEventListener('pointerdown', e => { toGame(e); mouse.down = true; mouse.clicked = true; });
  addEventListener('pointerup', () => mouse.down = false);
}
export function playerControl(kart) {
  let steer = 0, throttle = 0;
  if (keys.KeyA || keys.ArrowLeft) steer -= 1;
  if (keys.KeyD || keys.ArrowRight) steer += 1;
  if (keys.KeyW || keys.ArrowUp) throttle = 1;
  if (keys.KeyS || keys.ArrowDown) throttle = -1;
  if (mouse.down && kart) {
    const want = Math.atan2(mouse.y - kart.y, mouse.x - kart.x);
    let d = (want - kart.angle) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    steer = Math.max(-1, Math.min(1, d * 2.2));
    if (!throttle) throttle = 1;
  }
  return { throttle, steer, drift: !!(keys.ShiftLeft || keys.ShiftRight) };
}
export const itemPressed = () => !!(keys.Space || keys.KeyE);
