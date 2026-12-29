window.Isotope = window.Isotope || {};

(function (ns) {
  "use strict";

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.width = 0;
      this.height = 0;
      this.dpr = 1;
      this.time = 0;
    }

    resize(cssWidth, cssHeight) {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = Math.max(1, Math.floor(cssWidth));
      this.height = Math.max(1, Math.floor(cssHeight));
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    render(scene, dt) {
      this.time += dt;
      const ctx = this.ctx;
      const { width, height } = this;

      ctx.save();

      // Screen shake on damage or breach
      if (scene.shake > 0.01) {
        const sx = (Math.random() - 0.5) * scene.shake * 14;
        const sy = (Math.random() - 0.5) * scene.shake * 14;
        ctx.translate(sx, sy);
      }

      this._drawBackground(ctx, width, height);
      this._drawReactorRings(ctx, width, height, scene.state);
      this._drawDust(ctx, scene.particles.dust);
      this._drawPulseWave(ctx, scene.player);
      this._drawIsotopes(ctx, scene.isotopes);
      if (scene.state !== ns.STATES.MENU) {
        this._drawPlayer(ctx, scene.player);
      }
      this._drawParticles(ctx, scene.particles.particles);
      this._drawPopups(ctx, scene.particles.popups);

      if (scene.state === ns.STATES.PLAYING && scene.input.pointer.active) {
        this._drawReticle(ctx, scene.input.pointer.x, scene.input.pointer.y);
      }

      ctx.restore();
    }

    _drawBackground(ctx, width, height) {
      const cx = width * 0.5;
      const cy = height * 0.5;
      const outerR = Math.max(width, height) * 0.7;
      const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, outerR);
      grad.addColorStop(0, ns.CONFIG.palette.bgInner);
      grad.addColorStop(0.55, "#07101c");
      grad.addColorStop(1, ns.CONFIG.palette.bgOuter);

      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Subtle tactical grid
      const step = 48;
      ctx.strokeStyle = ns.CONFIG.palette.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = step; x < width; x += step) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, height);
      }
      for (let y = step; y < height; y += step) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(width, y + 0.5);
      }
      ctx.stroke();

      // Inner chamber frame outline
      ctx.strokeStyle = "rgba(0, 229, 255, 0.14)";
      ctx.lineWidth = 1;
      ctx.strokeRect(10.5, 10.5, width - 21, height - 21);
    }

    _drawReactorRings(ctx, width, height, state) {
      const cx = width * 0.5;
      const cy = height * 0.5;
      const base = Math.min(width, height) * 0.34;
      const pulse = Math.sin(this.time * 1.8) * 6;

      ctx.save();
      ctx.translate(cx, cy);

      // Outer dashed containment ring
      ctx.save();
      ctx.rotate(this.time * 0.08);
      ctx.strokeStyle = "rgba(0, 229, 255, 0.14)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, base + 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Middle glowing calibration ring
      ctx.strokeStyle = state === ns.STATES.GAME_OVER
        ? "rgba(255, 59, 92, 0.25)"
        : "rgba(57, 255, 136, 0.12)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, base * 0.68 + pulse * 0.5, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating tick marks
      ctx.save();
      ctx.rotate(-this.time * 0.12);
      ctx.strokeStyle = "rgba(0, 229, 255, 0.22)";
      ctx.lineWidth = 1.5;
      const ticks = 24;
      for (let i = 0; i < ticks; i += 1) {
        const a = (Math.PI * 2 * i) / ticks;
        const inner = base + (i % 3 === 0 ? 4 : 10);
        const outer = base + 18;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
        ctx.stroke();
      }
      ctx.restore();

      // Subtle core halo
      const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, base * 0.42);
      coreGrad.addColorStop(0, "rgba(0, 229, 255, 0.14)");
      coreGrad.addColorStop(1, "rgba(0, 229, 255, 0)");
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(0, 0, base * 0.42, 0, Math.PI * 2);
      ctx.fill();

      // Menu centerpiece orbiting atom
      if (state === ns.STATES.MENU) {
        ctx.save();
        ctx.globalAlpha = 0.55;
        for (let i = 0; i < 3; i += 1) {
          ctx.save();
          ctx.rotate(this.time * 0.28 + (i * Math.PI) / 3);
          ctx.strokeStyle = i === 1 ? "rgba(57, 255, 136, 0.5)" : "rgba(0, 229, 255, 0.45)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(0, 0, base * 0.56, base * 0.22, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }

      ctx.restore();
    }

    _drawDust(ctx, dust) {
      for (let i = 0; i < dust.length; i += 1) {
        const d = dust[i];
        const flicker = 0.65 + 0.35 * Math.sin(d.phase);
        ctx.fillStyle = `rgba(140, 232, 255, ${d.alpha * flicker})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawPulseWave(ctx, player) {
      if (player.pulseActiveTimer <= 0) return;
      const progress = player.getPulseProgress();
      const radius = player.getPulseCurrentRadius();
      const alpha = 1 - progress;

      ctx.save();
      ctx.strokeStyle = `rgba(0, 229, 255, ${alpha * 0.9})`;
      ctx.lineWidth = 3.5 * alpha + 1;
      ctx.shadowColor = ns.CONFIG.palette.cyan;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(player.pulseOriginX, player.pulseOriginY, radius, 0, Math.PI * 2);
      ctx.stroke();

      const fillGrad = ctx.createRadialGradient(
        player.pulseOriginX,
        player.pulseOriginY,
        Math.max(0, radius - 26),
        player.pulseOriginX,
        player.pulseOriginY,
        radius
      );
      fillGrad.addColorStop(0, "rgba(0, 229, 255, 0)");
      fillGrad.addColorStop(1, `rgba(57, 255, 136, ${alpha * 0.22})`);
      ctx.fillStyle = fillGrad;
      ctx.beginPath();
      ctx.arc(player.pulseOriginX, player.pulseOriginY, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawIsotopes(ctx, isotopes) {
      for (let i = 0; i < isotopes.length; i += 1) {
        const node = isotopes[i];
        const color = node.getColor();
        const danger = node.getDangerRatio();
        const pulse = 1 + Math.sin(node.pulsePhase * (1 + danger * 1.8)) * (0.06 + danger * 0.08);
        const r = node.radius * node.spawnScale * pulse;

        ctx.save();
        ctx.translate(node.x, node.y);

        // Countdown ring
        const lifeRatio = Math.max(0, 1 - danger);
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.72;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, r + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lifeRatio);
        ctx.stroke();

        // Orbital paths & electrons
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1;
        for (let e = 0; e < node.electrons; e += 1) {
          const rot = node.orbitAngle * 0.35 + (e * Math.PI) / node.electrons;
          ctx.save();
          ctx.rotate(rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, r + 4, r * 0.45, 0, 0, Math.PI * 2);
          ctx.stroke();

          const ea = node.orbitAngle + e * 2.1;
          const ex = Math.cos(ea) * (r + 4);
          const ey = Math.sin(ea) * (r * 0.45);
          ctx.fillStyle = "#e8f7ff";
          ctx.beginPath();
          ctx.arc(ex, ey, 2.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Glow nucleus
        ctx.globalAlpha = 1;
        ctx.shadowColor = color;
        ctx.shadowBlur = 16;
        const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 2, 0, 0, r);
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(0.42, color);
        grad.addColorStop(1, "rgba(0, 0, 0, 0.15)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    _drawPlayer(ctx, player) {
      const blink = player.invulnTimer > 0 && Math.floor(player.invulnTimer * 18) % 2 === 0;
      if (blink) return;

      ctx.save();
      ctx.translate(player.x, player.y);

      // Soft outer energy ring
      ctx.strokeStyle = "rgba(0, 229, 255, 0.38)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, player.radius + 7, 0, Math.PI * 2);
      ctx.stroke();

      // Rotate toward aim angle
      ctx.rotate(player.angle);
      ctx.shadowColor = ns.CONFIG.palette.cyan;
      ctx.shadowBlur = 16;

      // Angular sci-fi containment probe hull
      ctx.fillStyle = "rgba(0, 229, 255, 0.24)";
      ctx.strokeStyle = ns.CONFIG.palette.cyan;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(player.radius + 4, 0);
      ctx.lineTo(-player.radius * 0.75, -player.radius * 0.78);
      ctx.lineTo(-player.radius * 0.35, 0);
      ctx.lineTo(-player.radius * 0.75, player.radius * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Core node
      ctx.fillStyle = ns.CONFIG.palette.white;
      ctx.beginPath();
      ctx.arc(2, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    _drawParticles(ctx, particles) {
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha + 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    _drawPopups(ctx, popups) {
      ctx.save();
      ctx.font = '700 13px "Orbitron", "Share Tech Mono", sans-serif';
      ctx.textAlign = "center";
      for (let i = 0; i < popups.length; i += 1) {
        const pop = popups[i];
        const alpha = Math.max(0, pop.life / pop.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pop.color;
        ctx.shadowColor = pop.color;
        ctx.shadowBlur = 8;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.restore();
    }

    _drawReticle(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = "rgba(0, 229, 255, 0.55)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.moveTo(-15, 0);
      ctx.lineTo(-6, 0);
      ctx.moveTo(6, 0);
      ctx.lineTo(15, 0);
      ctx.moveTo(0, -15);
      ctx.lineTo(0, -6);
      ctx.moveTo(0, 6);
      ctx.lineTo(0, 15);
      ctx.stroke();
      ctx.restore();
    }
  }

  ns.Renderer = Renderer;
})(window.Isotope);
