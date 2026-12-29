window.Isotope = window.Isotope || {};

(function (ns) {
  "use strict";

  function hexToRgba(hex, alpha) {
    const clean = (hex || "#00e5ff").replace("#", "");
    const full = clean.length === 3
      ? clean.split("").map((c) => c + c).join("")
      : clean;
    const num = parseInt(full, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.width = 0;
      this.height = 0;
      this.dpr = 1;
      this.time = 0;
      this.parallaxX = 0;
      this.parallaxY = 0;

      // Persistent cyclotron beam particles spiraling outward
      this.beamParticles = [];
      this._initBeamParticles();
    }

    _initBeamParticles() {
      this.beamParticles = [];
      const count = 42;
      for (let i = 0; i < count; i += 1) {
        this.beamParticles.push({
          phase: i / count,
          speed: 0.14 + (i % 7) * 0.018,
          turns: 3.6 + (i % 3) * 0.5,
          size: 1.5 + (i % 4) * 0.65,
          trail: 0.045 + (i % 3) * 0.014,
          hueShift: i % 3, // 0: accent, 1: green, 2: white
        });
      }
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
      const isMenuView = scene.state === ns.STATES.MENU || scene.state === ns.STATES.LEVELS;
      const accent = (scene.level && scene.level.accent) || ns.CONFIG.palette.cyan;

      // Smooth subtle pointer parallax on menu / level screens
      let targetPx = 0;
      let targetPy = 0;
      if (isMenuView && scene.input.pointer.active && width > 0 && height > 0) {
        targetPx = ((scene.input.pointer.x / width) - 0.5) * 26;
        targetPy = ((scene.input.pointer.y / height) - 0.5) * 18;
      }
      this.parallaxX += (targetPx - this.parallaxX) * Math.min(1, dt * 4.5);
      this.parallaxY += (targetPy - this.parallaxY) * Math.min(1, dt * 4.5);

      ctx.save();

      // Screen shake on damage or breach
      if (scene.shake > 0.01) {
        const sx = (Math.random() - 0.5) * scene.shake * 14;
        const sy = (Math.random() - 0.5) * scene.shake * 14;
        ctx.translate(sx, sy);
      }

      this._drawBackground(ctx, width, height, accent, isMenuView);
      this._drawCyclotron(ctx, width, height, scene.state, accent, isMenuView, dt);
      this._drawDust(ctx, scene.particles.dust);
      this._drawPulseWave(ctx, scene.player);
      this._drawIsotopes(ctx, scene.isotopes);
      if (!isMenuView) {
        this._drawPlayer(ctx, scene.player);
      }
      this._drawParticles(ctx, scene.particles.particles);
      this._drawPopups(ctx, scene.particles.popups);

      if (scene.state === ns.STATES.PLAYING && scene.input.pointer.active) {
        this._drawReticle(ctx, scene.input.pointer.x, scene.input.pointer.y);
      }

      ctx.restore();
    }

    _drawBackground(ctx, width, height, accent, isMenuView) {
      const cx = width * 0.5 + this.parallaxX * 0.35;
      const cy = height * 0.5 + this.parallaxY * 0.35;
      const outerR = Math.max(width, height) * 0.78;
      const grad = ctx.createRadialGradient(cx, cy, 18, cx, cy, outerR);
      grad.addColorStop(0, hexToRgba(accent, isMenuView ? 0.16 : 0.08));
      grad.addColorStop(0.28, "#0b1a2e");
      grad.addColorStop(0.65, "#060d18");
      grad.addColorStop(1, ns.CONFIG.palette.bgOuter);

      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Subtle tactical grid
      const step = 48;
      ctx.strokeStyle = isMenuView ? hexToRgba(accent, 0.055) : ns.CONFIG.palette.grid;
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
      ctx.strokeStyle = hexToRgba(accent, 0.18);
      ctx.lineWidth = 1;
      ctx.strokeRect(10.5, 10.5, width - 21, height - 21);
    }

    _drawCyclotron(ctx, width, height, state, accent, isMenuView, dt) {
      const cx = width * 0.5 + this.parallaxX;
      const cy = height * 0.5 + this.parallaxY;
      const maxR = Math.min(width, height) * (isMenuView ? 0.44 : 0.38);
      const intensity = isMenuView ? 1.0 : 0.42;
      const breach = state === ns.STATES.GAME_OVER;
      const primary = breach ? ns.CONFIG.palette.danger : accent;
      const secondary = breach ? "#ff8844" : ns.CONFIG.palette.green;

      ctx.save();
      ctx.translate(cx, cy);

      // Outer magnetic containment yoke segments
      ctx.save();
      ctx.rotate(this.time * 0.055);
      ctx.lineWidth = isMenuView ? 3.5 : 2;
      const yokeCount = 6;
      const yokeGap = 0.24;
      const yokeArc = (Math.PI * 2) / yokeCount - yokeGap;
      for (let i = 0; i < yokeCount; i += 1) {
        const start = i * (Math.PI * 2 / yokeCount);
        ctx.strokeStyle = hexToRgba(primary, 0.24 * intensity);
        ctx.beginPath();
        ctx.arc(0, 0, maxR * 1.08, start, start + yokeArc);
        ctx.stroke();

        // Outer glowing coil caps
        ctx.strokeStyle = hexToRgba(primary, 0.55 * intensity);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, maxR * 1.11, start + 0.08, start + 0.3);
        ctx.stroke();
        ctx.lineWidth = isMenuView ? 3.5 : 2;
      }
      ctx.restore();

      // Rotating radar/accelerator scanner wedge
      ctx.save();
      ctx.rotate(this.time * 0.42);
      const sweepGrad = ctx.createRadialGradient(0, 0, maxR * 0.06, 0, 0, maxR);
      sweepGrad.addColorStop(0, hexToRgba(primary, 0));
      sweepGrad.addColorStop(1, hexToRgba(primary, 0.14 * intensity));
      ctx.fillStyle = sweepGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, maxR, -0.38, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Dual D-shaped "Dee" accelerator electrodes with center RF gap
      const deeGap = Math.max(8, maxR * 0.055);
      const deeR = maxR * 0.86;
      const rfPulse = 0.5 + 0.5 * Math.sin(this.time * 5.2);

      ctx.save();
      ctx.rotate(-0.18 + Math.sin(this.time * 0.15) * 0.04);

      for (const side of [-1, 1]) {
        const glowColor = side === -1 ? primary : secondary;
        ctx.save();
        ctx.beginPath();
        if (side === -1) {
          ctx.arc(-deeGap * 0.5, 0, deeR, Math.PI * 0.5, Math.PI * 1.5);
        } else {
          ctx.arc(deeGap * 0.5, 0, deeR, -Math.PI * 0.5, Math.PI * 0.5);
        }
        ctx.closePath();

        const deeFill = ctx.createRadialGradient(0, 0, maxR * 0.08, 0, 0, deeR);
        deeFill.addColorStop(0, hexToRgba(glowColor, (0.04 + rfPulse * 0.05) * intensity));
        deeFill.addColorStop(0.7, hexToRgba(glowColor, 0.07 * intensity));
        deeFill.addColorStop(1, hexToRgba(glowColor, 0.16 * intensity));
        ctx.fillStyle = deeFill;
        ctx.fill();

        ctx.strokeStyle = hexToRgba(glowColor, (0.28 + rfPulse * 0.18) * intensity);
        ctx.lineWidth = isMenuView ? 1.8 : 1.1;
        ctx.stroke();
        ctx.restore();
      }

      // Alternating electric field lines sparking across the center dee gap
      ctx.save();
      const sparkCount = isMenuView ? 7 : 4;
      for (let i = 0; i < sparkCount; i += 1) {
        const yOff = ((i / (sparkCount - 1)) - 0.5) * deeR * 1.72;
        const wave = Math.sin(this.time * 8 + i * 1.7);
        const alpha = (0.22 + 0.35 * Math.abs(wave)) * intensity;
        ctx.strokeStyle = hexToRgba("#e8f7ff", alpha);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-deeGap * 0.5, yOff);
        ctx.lineTo(0, yOff + wave * 3.5);
        ctx.lineTo(deeGap * 0.5, yOff);
        ctx.stroke();
      }
      ctx.restore();

      ctx.restore();

      // Concentric dashed magnetic flux rings (counter-rotating)
      const ringSpecs = [
        { r: 0.96, dash: [14, 10], speed: 0.09, alpha: 0.34, color: primary, lw: 1.5 },
        { r: 0.72, dash: [6, 8], speed: -0.17, alpha: 0.28, color: secondary, lw: 1.3 },
        { r: 0.5, dash: [20, 12], speed: 0.26, alpha: 0.32, color: primary, lw: 1.5 },
        { r: 0.28, dash: [5, 5], speed: -0.42, alpha: 0.44, color: "#e8f7ff", lw: 1.2 },
      ];
      for (let i = 0; i < ringSpecs.length; i += 1) {
        const spec = ringSpecs[i];
        ctx.save();
        ctx.rotate(this.time * spec.speed);
        ctx.strokeStyle = hexToRgba(spec.color, spec.alpha * intensity);
        ctx.lineWidth = spec.lw;
        ctx.setLineDash(spec.dash);
        ctx.beginPath();
        ctx.arc(0, 0, maxR * spec.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Calibration tick marks around the perimeter
      ctx.save();
      ctx.rotate(-this.time * 0.045);
      const ticks = 48;
      for (let i = 0; i < ticks; i += 1) {
        const a = (Math.PI * 2 * i) / ticks;
        const major = i % 4 === 0;
        const inner = maxR * (major ? 0.91 : 0.95);
        const outer = maxR * 1.01;
        ctx.strokeStyle = hexToRgba(primary, (major ? 0.5 : 0.2) * intensity);
        ctx.lineWidth = major ? 1.8 : 1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
        ctx.stroke();
      }
      ctx.restore();

      // Continuous glowing spiral track line
      ctx.save();
      ctx.rotate(this.time * 0.14);
      ctx.strokeStyle = hexToRgba(primary, 0.18 * intensity);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      const spiralSteps = 140;
      const spiralTurns = 3.8;
      for (let i = 0; i <= spiralSteps; i += 1) {
        const t = i / spiralSteps;
        const r = maxR * (0.08 + t * 0.84);
        const a = t * Math.PI * 2 * spiralTurns;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();

      // Accelerated charged particles spiraling outward along the cyclotron
      const speedMult = isMenuView ? 1 : 0.7;
      for (let i = 0; i < this.beamParticles.length; i += 1) {
        const bp = this.beamParticles[i];
        bp.phase = (bp.phase + dt * bp.speed * speedMult) % 1;

        const color = bp.hueShift === 0 ? primary : bp.hueShift === 1 ? secondary : "#e8f7ff";
        const headT = bp.phase;
        const tailT = Math.max(0, headT - bp.trail);
        const fade = Math.sin(headT * Math.PI);

        // Glowing plasma arc trail
        ctx.strokeStyle = hexToRgba(color, 0.55 * fade * intensity);
        ctx.lineWidth = bp.size * 0.9;
        ctx.beginPath();
        const segs = 10;
        for (let s = 0; s <= segs; s += 1) {
          const t = tailT + ((headT - tailT) * s) / segs;
          const r = maxR * (0.07 + t * 0.86);
          const a = t * Math.PI * 2 * bp.turns + this.time * 0.14;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // Bright particle head
        const hr = maxR * (0.07 + headT * 0.86);
        const ha = headT * Math.PI * 2 * bp.turns + this.time * 0.14;
        const hx = Math.cos(ha) * hr;
        const hy = Math.sin(ha) * hr;

        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = isMenuView ? 14 : 6;
        ctx.fillStyle = hexToRgba("#ffffff", 0.85 * fade * intensity);
        ctx.beginPath();
        ctx.arc(hx, hy, bp.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Tangential extraction beam line when menu is visible
      if (isMenuView) {
        ctx.save();
        const beamAngle = -0.35;
        const bx = Math.cos(beamAngle) * (maxR * 0.92);
        const by = Math.sin(beamAngle) * (maxR * 0.92);
        const tx = -Math.sin(beamAngle);
        const ty = Math.cos(beamAngle);
        const beamLen = Math.max(width, height) * 0.7;
        const beamGrad = ctx.createLinearGradient(bx, by, bx + tx * beamLen, by + ty * beamLen);
        beamGrad.addColorStop(0, hexToRgba(primary, 0.55));
        beamGrad.addColorStop(0.25, hexToRgba(secondary, 0.25));
        beamGrad.addColorStop(1, hexToRgba(primary, 0));
        ctx.strokeStyle = beamGrad;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + tx * beamLen, by + ty * beamLen);
        ctx.stroke();
        ctx.restore();
      }

      // Pulsing ion-source core in the exact center
      const corePulse = 1 + Math.sin(this.time * 4) * 0.14;
      const coreR = maxR * 0.18 * corePulse;
      const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, coreR * 1.9);
      coreGrad.addColorStop(0, hexToRgba("#ffffff", 0.65 * intensity));
      coreGrad.addColorStop(0.28, hexToRgba(primary, 0.45 * intensity));
      coreGrad.addColorStop(0.65, hexToRgba(secondary, 0.14 * intensity));
      coreGrad.addColorStop(1, hexToRgba(primary, 0));
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(0, 0, coreR * 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Core orbital crosshairs
      if (isMenuView) {
        ctx.save();
        ctx.strokeStyle = hexToRgba(primary, 0.35);
        ctx.lineWidth = 1;
        for (let i = 0; i < 4; i += 1) {
          const a = (i * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * (maxR * 0.16), Math.sin(a) * (maxR * 0.16));
          ctx.lineTo(Math.cos(a) * (maxR * 0.27), Math.sin(a) * (maxR * 0.27));
          ctx.stroke();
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

      ctx.strokeStyle = "rgba(0, 229, 255, 0.38)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, player.radius + 7, 0, Math.PI * 2);
      ctx.stroke();

      ctx.rotate(player.angle);
      ctx.shadowColor = ns.CONFIG.palette.cyan;
      ctx.shadowBlur = 16;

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
