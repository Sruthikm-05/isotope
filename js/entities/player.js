window.Isotope = window.Isotope || {};

(function (ns) {
  "use strict";

  const { clamp } = ns.utils;

  class PlayerProbe {
    constructor(x, y) {
      const cfg = ns.CONFIG.player;
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.angle = -Math.PI / 2;
      this.radius = cfg.radius;
      this.pulseCooldown = 0;
      this.pulseActiveTimer = 0;
      this.pulseOriginX = x;
      this.pulseOriginY = y;
      this.invulnTimer = 0;
      this.trailTimer = 0;
    }

    reset(x, y) {
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.angle = -Math.PI / 2;
      this.pulseCooldown = 0;
      this.pulseActiveTimer = 0;
      this.invulnTimer = 0;
      this.trailTimer = 0;
    }

    update(dt, input, bounds, particles) {
      const cfg = ns.CONFIG.player;
      const move = input.getMoveVector();

      this.vx += move.x * cfg.accel * dt;
      this.vy += move.y * cfg.accel * dt;

      const damping = Math.pow(cfg.drag, dt * 60);
      this.vx *= damping;
      this.vy *= damping;

      const speed = Math.hypot(this.vx, this.vy);
      if (speed > cfg.maxSpeed) {
        this.vx = (this.vx / speed) * cfg.maxSpeed;
        this.vy = (this.vy / speed) * cfg.maxSpeed;
      }

      this.x += this.vx * dt;
      this.y += this.vy * dt;

      // Soft containment boundary bounce
      const pad = this.radius + 14;
      if (this.x < pad) {
        this.x = pad;
        this.vx = Math.abs(this.vx) * 0.45;
      } else if (this.x > bounds.width - pad) {
        this.x = bounds.width - pad;
        this.vx = -Math.abs(this.vx) * 0.45;
      }
      if (this.y < pad) {
        this.y = pad;
        this.vy = Math.abs(this.vy) * 0.45;
      } else if (this.y > bounds.height - pad) {
        this.y = bounds.height - pad;
        this.vy = -Math.abs(this.vy) * 0.45;
      }

      // Smooth facing toward pointer when active, else movement velocity
      if (input.pointer.active) {
        this.angle = Math.atan2(input.pointer.y - this.y, input.pointer.x - this.x);
      } else if (speed > 25) {
        this.angle = Math.atan2(this.vy, this.vx);
      }

      if (this.pulseCooldown > 0) this.pulseCooldown = Math.max(0, this.pulseCooldown - dt);
      if (this.pulseActiveTimer > 0) this.pulseActiveTimer = Math.max(0, this.pulseActiveTimer - dt);
      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

      this.trailTimer += dt;
      if (speed > 45 && this.trailTimer >= 0.03) {
        this.trailTimer = 0;
        const tailX = this.x - Math.cos(this.angle) * (this.radius * 0.8);
        const tailY = this.y - Math.sin(this.angle) * (this.radius * 0.8);
        particles.spawnTrail(tailX, tailY, ns.CONFIG.palette.cyan);
      }
    }

    triggerPulse() {
      if (this.pulseCooldown > 0) return false;
      const cfg = ns.CONFIG.player;
      this.pulseCooldown = cfg.pulseCooldown;
      this.pulseActiveTimer = cfg.pulseDuration;
      this.pulseOriginX = this.x;
      this.pulseOriginY = this.y;
      return true;
    }

    getPulseProgress() {
      if (this.pulseActiveTimer <= 0) return 0;
      return 1 - this.pulseActiveTimer / ns.CONFIG.player.pulseDuration;
    }

    getPulseCurrentRadius() {
      if (this.pulseActiveTimer <= 0) return 0;
      const t = this.getPulseProgress();
      const eased = 1 - Math.pow(1 - t, 3);
      return eased * ns.CONFIG.player.pulseRadius;
    }

    getPulseChargeRatio() {
      return clamp(1 - this.pulseCooldown / ns.CONFIG.player.pulseCooldown, 0, 1);
    }
  }

  ns.PlayerProbe = PlayerProbe;
})(window.Isotope);
