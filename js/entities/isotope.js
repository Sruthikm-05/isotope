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

  /**
   * Moving decaying obstacle particles orbiting cyclotron rings at different
   * directions & speeds with even angular spacing to keep routes passable.
   */
  class RingObstacleSystem {
    constructor() {
      this.obstacles = [];
    }

    build(levelId, width, height) {
      this.obstacles = [];
      const maxR = Math.min(width, height) * 0.34;
      const ringSpecs =
        levelId === 1
          ? [
              { r: maxR * 0.52, count: 2, speed: 0.68, dir: 1 },
              { r: maxR * 0.84, count: 2, speed: 0.5, dir: -1 },
            ]
          : [
              { r: maxR * 0.42, count: 3, speed: 1.15, dir: 1 },
              { r: maxR * 0.68, count: 3, speed: 0.9, dir: -1 },
              { r: maxR * 0.92, count: 4, speed: 0.72, dir: 1 },
            ];

      for (let rIdx = 0; rIdx < ringSpecs.length; rIdx += 1) {
        const spec = ringSpecs[rIdx];
        const spacing = (Math.PI * 2) / spec.count;
        for (let i = 0; i < spec.count; i += 1) {
          this.obstacles.push({
            ringRadius: spec.r,
            angle: i * spacing + rIdx * 0.45,
            speed: spec.speed * spec.dir,
            radius: levelId === 1 ? 10 : 12,
            x: width * 0.5,
            y: height * 0.5,
            trailTimer: 0,
            energy: 1.0,
            pulsePhase: rand(0, Math.PI * 2),
            hitCooldown: 0,
          });
        }
      }
    }

    update(dt, width, height, particles) {
      const cx = width * 0.5;
      const cy = height * 0.5;

      for (let i = 0; i < this.obstacles.length; i += 1) {
        const ob = this.obstacles[i];
        ob.angle += ob.speed * dt;
        ob.pulsePhase += dt * 6;
        ob.energy = 0.55 + 0.45 * Math.abs(Math.sin(ob.pulsePhase * 0.5));
        ob.x = cx + Math.cos(ob.angle) * ob.ringRadius;
        ob.y = cy + Math.sin(ob.angle) * ob.ringRadius;

        if (ob.hitCooldown > 0) {
          ob.hitCooldown = Math.max(0, ob.hitCooldown - dt);
        }

        if (particles) {
          ob.trailTimer += dt;
          if (ob.trailTimer >= 0.05) {
            ob.trailTimer = 0;
            particles.spawnTrail(ob.x, ob.y, ob.speed > 0 ? ns.CONFIG.palette.amber : ns.CONFIG.palette.danger);
          }
        }
      }
    }

    /**
     * Checks collision between a pointer (e.g., pantograph drawing pointer D)
     * and any ring obstacle. Returns the colliding obstacle or null.
     */
    checkCollision(px, py, pointerRadius = 10) {
      for (let i = 0; i < this.obstacles.length; i += 1) {
        const ob = this.obstacles[i];
        if (ob.hitCooldown > 0) continue;
        const d = Math.hypot(px - ob.x, py - ob.y);
        if (d <= ob.radius + pointerRadius) {
          ob.hitCooldown = 0.65;
          return ob;
        }
      }
      return null;
    }
  }

  ns.RingObstacleSystem = RingObstacleSystem;
})(window.Isotope);
