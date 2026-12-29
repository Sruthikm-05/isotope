window.Isotope = window.Isotope || {};

(function (ns) {
  "use strict";

  const { rand } = ns.utils;

  class ParticleSystem {
    constructor() {
      this.particles = [];
      this.popups = [];
      this.dust = [];
    }

    initAmbient(width, height, count) {
      this.dust = [];
      for (let i = 0; i < count; i += 1) {
        this.dust.push({
          x: rand(0, width),
          y: rand(0, height),
          vx: rand(-10, 10),
          vy: rand(-12, 8),
          size: rand(1, 2.4),
          alpha: rand(0.12, 0.45),
          phase: rand(0, Math.PI * 2),
        });
      }
    }

    reset() {
      this.particles = [];
      this.popups = [];
    }

    spawnBurst(x, y, color, count = 14, speedMin = 60, speedMax = 210) {
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + rand(-0.25, 0.25);
        const speed = rand(speedMin, speedMax);
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: rand(1.8, 4.2),
          life: rand(0.28, 0.65),
          maxLife: 0.65,
          color,
        });
      }
    }

    spawnTrail(x, y, color) {
      if (this.particles.length > 220) {
        this.particles.shift();
      }
      this.particles.push({
        x: x + rand(-3, 3),
        y: y + rand(-3, 3),
        vx: rand(-16, 16),
        vy: rand(-16, 16),
        size: rand(1.4, 3.0),
        life: 0.26,
        maxLife: 0.26,
        color,
      });
    }

    spawnPopup(x, y, text, color) {
      this.popups.push({
        x,
        y,
        vy: -42,
        text,
        color,
        life: 0.78,
        maxLife: 0.78,
      });
    }

    update(dt, width, height) {
      for (let i = 0; i < this.dust.length; i += 1) {
        const d = this.dust[i];
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.phase += dt * 1.4;
        if (d.x < -10) d.x = width + 10;
        if (d.x > width + 10) d.x = -10;
        if (d.y < -10) d.y = height + 10;
        if (d.y > height + 10) d.y = -10;
      }

      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
        }
      }

      for (let i = this.popups.length - 1; i >= 0; i -= 1) {
        const pop = this.popups[i];
        pop.y += pop.vy * dt;
        pop.vy *= 0.96;
        pop.life -= dt;
        if (pop.life <= 0) {
          this.popups.splice(i, 1);
        }
      }
    }

    get count() {
      return this.particles.length + this.popups.length;
    }
  }

  ns.ParticleSystem = ParticleSystem;
})(window.Isotope);
