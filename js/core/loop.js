window.Isotope = window.Isotope || {};

(function (ns) {
  "use strict";

  /**
   * Fixed-timestep game loop using requestAnimationFrame.
   * Clamps frame deltas to prevent physics instability after tab switches.
   */
  class GameLoop {
    constructor({ fixedStep = 1 / 60, maxDelta = 0.1, update, render }) {
      this.fixedStep = fixedStep;
      this.maxDelta = maxDelta;
      this.update = update;
      this.render = render;

      this.rafId = null;
      this.running = false;
      this.lastTime = 0;
      this.accumulator = 0;

      // Smoothed telemetry
      this.fps = 60;
      this.frameTimeMs = 16.67;
      this._tick = this._tick.bind(this);
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.lastTime = performance.now();
      this.accumulator = 0;
      this.rafId = window.requestAnimationFrame(this._tick);
    }

    stop() {
      this.running = false;
      if (this.rafId !== null) {
        window.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    _tick(now) {
      if (!this.running) return;

      const rawMs = now - this.lastTime;
      this.lastTime = now;
      const clampedDelta = Math.min(Math.max(rawMs / 1000, 0), this.maxDelta);

      if (rawMs > 0) {
        const instantFps = 1000 / rawMs;
        this.fps = this.fps * 0.9 + instantFps * 0.1;
        this.frameTimeMs = this.frameTimeMs * 0.9 + rawMs * 0.1;
      }

      this.accumulator += clampedDelta;
      while (this.accumulator >= this.fixedStep) {
        this.update(this.fixedStep);
        this.accumulator -= this.fixedStep;
      }

      const alpha = this.accumulator / this.fixedStep;
      this.render(alpha);

      this.rafId = window.requestAnimationFrame(this._tick);
    }
  }

  ns.GameLoop = GameLoop;
})(window.Isotope);
