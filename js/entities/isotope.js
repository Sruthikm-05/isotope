window.Isotope = window.Isotope || {};

(function (ns) {
  "use strict";

  const { rand, clamp } = ns.utils;

  class IsotopeNode {
    constructor(x, y, sector, isVolatile = false, levelConfig = null) {
      this.x = x;
      this.y = y;
      this.isVolatile = isVolatile;
      this.radius = isVolatile ? rand(17, 21) : rand(13, 17);

      const levelSpeed = levelConfig ? levelConfig.speedScale : 1;
      const levelDecay = levelConfig ? levelConfig.decayScale : 1;
      const speedScale = (1 + (sector - 1) * 0.1) * levelSpeed;
      const angle = rand(0, Math.PI * 2);
      const speed = rand(38, 86) * speedScale * (isVolatile ? 1.25 : 1);
      this.vx = Math.cos(angle) * speed;
      this.vy = Math.sin(angle) * speed;

      this.orbitAngle = rand(0, Math.PI * 2);
      this.orbitSpeed = rand(1.6, 3.2) * (Math.random() < 0.5 ? -1 : 1);
      this.electrons = isVolatile ? 3 : 2;

      const baseLife = isVolatile
        ? Math.max(4.6, 7.6 - sector * 0.3)
        : Math.max(6.2, 10.2 - sector * 0.35);
      this.maxLifetime = Math.max(3.2, baseLife * levelDecay);
      this.lifetime = this.maxLifetime;
      this.halfLife = this.maxLifetime * 0.5;
      this.elapsed = 0;
      this.energy = 1.0;
      this.chargeBrightness = 0.5;
      this.trailTimer = 0;
      this.pulsePhase = rand(0, Math.PI * 2);
      this.spawnScale = 0.05;
    }

    update(dt, bounds, particles = null) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.orbitAngle += this.orbitSpeed * dt;
      this.pulsePhase += dt * 5;
      this.elapsed += dt;
      this.lifetime -= dt;
      this.spawnScale = clamp(this.spawnScale + dt * 5.2, 0.05, 1);

      // Exponential half-life energy decay: E(t) = 0.5^(t / halfLife)
      this.energy = clamp(Math.pow(0.5, this.elapsed / this.halfLife), 0, 1);
      // Charging brightness increases as the isotope approaches critical decay
      const danger = this.getDangerRatio();
      this.chargeBrightness = clamp(0.45 + danger * 0.55 + Math.sin(this.pulsePhase) * 0.15, 0.2, 1.2);

      // Generate particle trail as the isotope drifts
      if (particles) {
        const trailInterval = danger > 0.6 ? 0.045 : 0.09;
        this.trailTimer += dt;
        if (this.trailTimer >= trailInterval) {
          this.trailTimer = 0;
          particles.spawnTrail(this.x, this.y, this.getColor());
        }
      }

      const pad = this.radius + 16;
      if (this.x < pad) {
        this.x = pad;
        this.vx = Math.abs(this.vx);
      } else if (this.x > bounds.width - pad) {
        this.x = bounds.width - pad;
        this.vx = -Math.abs(this.vx);
      }
      if (this.y < pad) {
        this.y = pad;
        this.vy = Math.abs(this.vy);
      } else if (this.y > bounds.height - pad) {
        this.y = bounds.height - pad;
        this.vy = -Math.abs(this.vy);
      }
    }

    getDangerRatio() {
      return clamp(1 - this.lifetime / this.maxLifetime, 0, 1);
    }

    getColor() {
      const ratio = this.getDangerRatio();
      if (this.isVolatile || ratio > 0.72) return ns.CONFIG.palette.danger;
      if (ratio > 0.44) return ns.CONFIG.palette.amber;
      return ns.CONFIG.palette.green;
    }
  }

  ns.IsotopeNode = IsotopeNode;
})(window.Isotope);
