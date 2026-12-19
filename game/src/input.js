// Aurora Rings — keyboard, mouse and touch input.
export class Input {
  constructor(canvas, hooks) {
    this.keys = new Set();
    this.mouseSteer = 0;    // -1..1 roll from mouse position
    this.mousePitch = 0;    // -1..1 pitch from mouse position
    this.mouseActiveUntil = 0;
    this.touch = { left: false, right: false, up: false, down: false, boost: false };
    this.hooks = hooks;

    window.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(key);
      hooks.onKey(key);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const rect = canvas.getBoundingClientRect();
      this.mouseSteer = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mousePitch = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      this.mouseActiveUntil = performance.now() + 2600;
    });
    canvas.addEventListener('pointerdown', (e) => {
      hooks.onPointer(e);
      if (e.pointerType === 'touch') this.touchZone(e, canvas, true);
    });
    const release = (e) => { if (e.pointerType === 'touch') this.touchZone(e, canvas, false); };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
  }

  touchZone(e, canvas, down) {
    const rect = canvas.getBoundingClientRect();
    const fx = (e.clientX - rect.left) / rect.width;
    const fy = (e.clientY - rect.top) / rect.height;
    if (fx < 0.22) this.touch.left = down;
    else if (fx > 0.78) this.touch.right = down;
    else if (fy < 0.4) this.touch.up = down;
    else if (fy > 0.75) this.touch.down = down;
    else this.touch.boost = down;
  }

  has(...names) { return names.some((n) => this.keys.has(n)); }

  // Normalised control axes for this frame.
  axes() {
    let roll = 0, pitch = 0, throttle = 0;
    if (this.has('arrowleft', 'a') || this.touch.left) roll -= 1;
    if (this.has('arrowright', 'd') || this.touch.right) roll += 1;
    if (this.has('arrowup') || this.touch.up) pitch += 1;
    if (this.has('arrowdown') || this.touch.down) pitch -= 1;
    if (this.has('w', 'shift')) throttle += 1;
    if (this.has('s', 'control')) throttle -= 1;
    // Mouse steering blends in when the mouse moved recently and no
    // keyboard roll/pitch is held. Moving the mouse up climbs.
    if (performance.now() < this.mouseActiveUntil) {
      if (roll === 0 && Math.abs(this.mouseSteer) > 0.14) {
        roll = Math.max(-1, Math.min(1, this.mouseSteer * 1.25));
      }
      if (pitch === 0 && Math.abs(this.mousePitch) > 0.16) {
        pitch = Math.max(-1, Math.min(1, -this.mousePitch * 1.15));
      }
    }
    return {
      roll, pitch, throttle,
      boost: this.has(' ') || this.touch.boost,
    };
  }
}
