// Keyboard + mouse input, translated into logical 1280x800 coordinates.
import { W, H } from './config.js';

export class Input {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.hooks = hooks;
    this.keys = new Set();
    this.mouse = { x: W * 0.72, y: H / 2, down: false };

    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!e.repeat) {
        this.keys.add(e.code);
        hooks.onKey?.(e.code);
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; });

    canvas.addEventListener('pointermove', (e) => this.track(e));
    canvas.addEventListener('pointerdown', (e) => {
      this.track(e);
      this.mouse.down = true;
      canvas.setPointerCapture?.(e.pointerId);
      hooks.onPress?.();
    });
    const release = (e) => {
      if (!this.mouse.down) return;
      this.mouse.down = false;
      hooks.onRelease?.();
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
  }

  track(e) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.x = (e.clientX - rect.left) / rect.width * W;
    this.mouse.y = (e.clientY - rect.top) / rect.height * H;
  }

  get charging() { return this.mouse.down || this.keys.has('Space'); }
}
