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
      this._drawLabEnvironment(ctx, width, height, accent, isMenuView);
      this._drawCyclotron(ctx, width, height, scene.state, accent, isMenuView, dt);
      if (scene.state === ns.STATES.PLAYING && typeof scene.pressure === "number") {
        this._drawPressureGauge(ctx, width, height, scene.pressure);
      }
      this._drawDust(ctx, scene.particles.dust);
      if (scene.blueprint && scene.state === ns.STATES.PLAYING) {
        this._drawBlueprintPattern(ctx, scene.blueprint, accent);
      }
      if (scene.pantograph) {
        this._drawPantograph(ctx, scene.pantograph, accent, isMenuView);
      }
      this._drawPulseWave(ctx, scene.player);
      this._drawIsotopes(ctx, scene.isotopes);
      if (scene.ringObstacles && scene.state === ns.STATES.PLAYING) {
        this._drawRingObstacles(ctx, scene.ringObstacles);
      }
      if (!isMenuView) {
        this._drawPlayer(ctx, scene.player);
      }
      this._drawParticles(ctx, scene.particles.particles);
      this._drawPopups(ctx, scene.particles.popups);

      if (scene.state === ns.STATES.PLAYING && scene.input.pointer.active) {
        this._drawReticle(ctx, scene.input.pointer.x, scene.input.pointer.y);
      }

      // High-pressure red alert vignette pulse for Level 2 / critical pressure
      if (scene.state === ns.STATES.PLAYING && scene.pressure >= 65) {
        const severity = Math.min(1, (scene.pressure - 65) / 35);
        const pulse = 0.55 + 0.45 * Math.sin(this.time * (6 + severity * 8));
        const alertGrad = ctx.createRadialGradient(
          width * 0.5,
          height * 0.5,
          Math.min(width, height) * 0.28,
          width * 0.5,
          height * 0.5,
          Math.max(width, height) * 0.65
        );
        alertGrad.addColorStop(0, "rgba(255, 59, 92, 0)");
        alertGrad.addColorStop(1, `rgba(255, 59, 92, ${0.28 * severity * pulse})`);
        ctx.fillStyle = alertGrad;
        ctx.fillRect(0, 0, width, height);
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

    _drawLabEnvironment(ctx, width, height, accent, isMenuView) {
      const alphaScale = isMenuView ? 1.0 : 0.45;
      const wallMarginX = Math.max(24, width * 0.04);
      const wallTop = Math.max(18, height * 0.06);
      const floorY = height - Math.max(28, height * 0.1);
      const px = this.parallaxX * 0.45;
      const py = this.parallaxY * 0.45;

      ctx.save();
      ctx.translate(px, py);

      // 1. Futuristic laboratory side & back bulkhead walls
      ctx.fillStyle = `rgba(6, 13, 24, ${0.72 * alphaScale})`;
      ctx.fillRect(-30, -30, width + 60, floorY + 30);

      // Angled steel wall panels
      const panelCount = 6;
      const panelW = width / panelCount;
      ctx.strokeStyle = hexToRgba(accent, 0.12 * alphaScale);
      ctx.lineWidth = 1.2;
      for (let i = 0; i <= panelCount; i += 1) {
        const x = i * panelW;
        ctx.beginPath();
        ctx.moveTo(x, wallTop);
        ctx.lineTo(x, floorY);
        ctx.stroke();

        // Corner bevel seam ticks
        ctx.strokeStyle = hexToRgba(accent, 0.2 * alphaScale);
        ctx.beginPath();
        ctx.moveTo(x - 6, wallTop + 14);
        ctx.lineTo(x + 6, wallTop + 14);
        ctx.stroke();
        ctx.strokeStyle = hexToRgba(accent, 0.12 * alphaScale);
      }

      // Recessed horizontal beam trim
      ctx.fillStyle = `rgba(10, 22, 38, ${0.8 * alphaScale})`;
      ctx.fillRect(0, wallTop - 4, width, 10);
      ctx.fillRect(0, floorY - 6, width, height - floorY + 36);

      // 2. Overhead glowing light strips & soft volumetric light cones
      const lampCount = 4;
      for (let i = 0; i < lampCount; i += 1) {
        const lx = width * ((i + 0.5) / lampCount);
        const lw = Math.min(110, width * 0.12);
        const flicker = 0.85 + 0.15 * Math.sin(this.time * 2.4 + i * 1.9);

        // Downward light cone
        const coneGrad = ctx.createLinearGradient(lx, wallTop + 6, lx, floorY * 0.82);
        coneGrad.addColorStop(0, hexToRgba(accent, 0.12 * flicker * alphaScale));
        coneGrad.addColorStop(1, hexToRgba(accent, 0));
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.moveTo(lx - lw * 0.45, wallTop + 6);
        ctx.lineTo(lx + lw * 0.45, wallTop + 6);
        ctx.lineTo(lx + lw * 1.35, floorY * 0.82);
        ctx.lineTo(lx - lw * 1.35, floorY * 0.82);
        ctx.closePath();
        ctx.fill();

        // Glowing LED bar
        ctx.save();
        ctx.shadowColor = accent;
        ctx.shadowBlur = 14 * alphaScale;
        ctx.fillStyle = hexToRgba("#e8f7ff", 0.72 * flicker * alphaScale);
        ctx.fillRect(lx - lw * 0.45, wallTop + 2, lw * 0.9, 4);
        ctx.restore();
      }

      // 3. Giant backlit Blueprint Wall (upper-left to center-left back wall)
      const bpW = Math.min(340, width * 0.28);
      const bpH = Math.min(200, height * 0.3);
      const bpX = wallMarginX + Math.max(46, width * 0.055);
      const bpY = wallTop + Math.max(26, height * 0.06);

      if (width > 520) {
        ctx.save();
        ctx.fillStyle = `rgba(4, 24, 42, ${0.58 * alphaScale})`;
        ctx.strokeStyle = hexToRgba(accent, 0.42 * alphaScale);
        ctx.lineWidth = 1.4;
        ctx.fillRect(bpX, bpY, bpW, bpH);
        ctx.strokeRect(bpX, bpY, bpW, bpH);

        // Blueprint inner grid
        ctx.strokeStyle = hexToRgba(accent, 0.14 * alphaScale);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        for (let gx = bpX + 20; gx < bpX + bpW; gx += 20) {
          ctx.moveTo(gx, bpY);
          ctx.lineTo(gx, bpY + bpH);
        }
        for (let gy = bpY + 20; gy < bpY + bpH; gy += 20) {
          ctx.moveTo(bpX, gy);
          ctx.lineTo(bpX + bpW, gy);
        }
        ctx.stroke();

        // Wireframe cyclotron schematic inside blueprint
        const scX = bpX + bpW * 0.42;
        const scY = bpY + bpH * 0.54;
        const scR = Math.min(bpW, bpH) * 0.28;
        ctx.strokeStyle = hexToRgba("#c8f7ff", 0.48 * alphaScale);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(scX, scY, scR, 0, Math.PI * 2);
        ctx.arc(scX, scY, scR * 0.62, 0, Math.PI * 2);
        ctx.moveTo(scX - scR * 1.25, scY);
        ctx.lineTo(scX + scR * 1.25, scY);
        ctx.moveTo(scX, scY - scR * 1.25);
        ctx.lineTo(scX, scY + scR * 1.25);
        ctx.stroke();

        // Callout lines & header bar
        ctx.fillStyle = hexToRgba(accent, 0.22 * alphaScale);
        ctx.fillRect(bpX, bpY, bpW, 18);
        ctx.fillStyle = hexToRgba("#e8f7ff", 0.62 * alphaScale);
        ctx.font = '700 9px "Share Tech Mono", monospace';
        ctx.fillText("SCHEMATIC // CYCLOTRON MK-IV", bpX + 8, bpY + 12);

        // Mini schematic bars on right side of blueprint
        for (let b = 0; b < 5; b += 1) {
          const barW = (bpW * 0.28) * (0.45 + 0.5 * Math.sin(this.time * 1.6 + b));
          ctx.fillStyle = hexToRgba(b === 0 ? ns.CONFIG.palette.green : accent, 0.38 * alphaScale);
          ctx.fillRect(bpX + bpW * 0.68, bpY + 38 + b * 16, Math.max(12, barW), 6);
        }
        ctx.restore();
      }

      // 4. Right-side scientific oscilloscope / telemetry monitor
      if (width > 640) {
        const monW = Math.min(200, width * 0.16);
        const monH = Math.min(115, height * 0.18);
        const monX = width - wallMarginX - monW - Math.max(40, width * 0.05);
        const monY = wallTop + Math.max(32, height * 0.07);

        ctx.save();
        ctx.fillStyle = `rgba(4, 18, 28, ${0.65 * alphaScale})`;
        ctx.strokeStyle = hexToRgba(ns.CONFIG.palette.green, 0.42 * alphaScale);
        ctx.lineWidth = 1.4;
        ctx.fillRect(monX, monY, monW, monH);
        ctx.strokeRect(monX, monY, monW, monH);

        // Live animated sine waveform
        ctx.strokeStyle = hexToRgba(ns.CONFIG.palette.green, 0.78 * alphaScale);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let sx = 8; sx < monW - 8; sx += 4) {
          const t = (sx / monW) * Math.PI * 4 + this.time * 4.2;
          const sy = monY + monH * 0.52 + Math.sin(t) * (monH * 0.2) * Math.cos(this.time * 1.2);
          if (sx === 8) ctx.moveTo(monX + sx, sy);
          else ctx.lineTo(monX + sx, sy);
        }
        ctx.stroke();

        ctx.fillStyle = hexToRgba(ns.CONFIG.palette.green, 0.65 * alphaScale);
        ctx.font = '700 8px "Share Tech Mono", monospace';
        ctx.fillText("FLUX HARMONICS", monX + 8, monY + 14);
        ctx.restore();
      }

      // 5. Left & right cryo/plasma containment canisters with animated rising bubbles
      const tankW = Math.min(34, Math.max(22, width * 0.028));
      const tankH = Math.min(180, height * 0.28);
      const tankY = floorY - tankH - 8;
      const tankPositions = [wallMarginX + 8, width - wallMarginX - tankW - 8];

      tankPositions.forEach((tx, idx) => {
        const tankColor = idx === 0 ? accent : ns.CONFIG.palette.green;
        ctx.save();
        // Conduit pipe to ceiling
        ctx.strokeStyle = hexToRgba(tankColor, 0.26 * alphaScale);
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(tx + tankW * 0.5, wallTop + 6);
        ctx.lineTo(tx + tankW * 0.5, tankY);
        ctx.stroke();

        // Glass cylinder body
        ctx.fillStyle = `rgba(6, 18, 28, ${0.72 * alphaScale})`;
        ctx.strokeStyle = hexToRgba(tankColor, 0.5 * alphaScale);
        ctx.lineWidth = 1.5;
        ctx.fillRect(tx, tankY, tankW, tankH);
        ctx.strokeRect(tx, tankY, tankW, tankH);

        // Glowing fluid fill
        const level = 0.62 + 0.1 * Math.sin(this.time * 1.5 + idx * 2.1);
        const fillH = tankH * level;
        const fluidGrad = ctx.createLinearGradient(tx, tankY + tankH - fillH, tx, tankY + tankH);
        fluidGrad.addColorStop(0, hexToRgba(tankColor, 0.55 * alphaScale));
        fluidGrad.addColorStop(1, hexToRgba(tankColor, 0.16 * alphaScale));
        ctx.fillStyle = fluidGrad;
        ctx.fillRect(tx + 2, tankY + tankH - fillH, tankW - 4, fillH - 2);

        // Animated rising plasma bubbles
        ctx.fillStyle = hexToRgba("#e8f7ff", 0.68 * alphaScale);
        for (let b = 0; b < 4; b += 1) {
          const bp = ((this.time * (0.28 + b * 0.08) + b * 0.27 + idx * 0.4) % 1);
          const bx = tx + 6 + ((b * 7) % (tankW - 12));
          const by = tankY + tankH - 6 - bp * (fillH - 12);
          ctx.beginPath();
          ctx.arc(bx, by, 1.6 + (b % 2) * 0.8, 0, Math.PI * 2);
          ctx.fill();
        }

        // Steel top & bottom caps
        ctx.fillStyle = `rgba(18, 34, 52, ${0.95 * alphaScale})`;
        ctx.fillRect(tx - 3, tankY - 6, tankW + 6, 8);
        ctx.fillRect(tx - 3, tankY + tankH - 2, tankW + 6, 10);
        ctx.restore();
      });

      // 6. Operating / containment console table along lower perimeter
      const tableW = Math.min(250, width * 0.24);
      const tableH = 26;
      const tableX = wallMarginX + tankW + 28;
      const tableY = floorY - tableH;
      if (width > 580) {
        ctx.save();
        ctx.fillStyle = `rgba(10, 22, 36, ${0.86 * alphaScale})`;
        ctx.strokeStyle = hexToRgba(accent, 0.36 * alphaScale);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(tableX, floorY);
        ctx.lineTo(tableX + 14, tableY);
        ctx.lineTo(tableX + tableW - 14, tableY);
        ctx.lineTo(tableX + tableW, floorY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Glowing console status LEDs
        for (let led = 0; led < 7; led += 1) {
          const on = Math.sin(this.time * 3.5 + led * 1.1) > -0.2;
          ctx.fillStyle = on
            ? hexToRgba(led % 3 === 0 ? ns.CONFIG.palette.green : accent, 0.82 * alphaScale)
            : hexToRgba("#334e68", 0.5 * alphaScale);
          ctx.fillRect(tableX + 28 + led * 24, tableY + 9, 12, 4);
        }
        ctx.restore();
      }

      // 7. Floor hazard-stripe trim line
      ctx.save();
      ctx.strokeStyle = hexToRgba(accent, 0.3 * alphaScale);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, floorY);
      ctx.lineTo(width, floorY);
      ctx.stroke();

      ctx.fillStyle = hexToRgba(ns.CONFIG.palette.amber, 0.16 * alphaScale);
      for (let hx = 16; hx < width - 16; hx += 36) {
        ctx.beginPath();
        ctx.moveTo(hx, floorY + 2);
        ctx.lineTo(hx + 16, floorY + 2);
        ctx.lineTo(hx + 10, floorY + 9);
        ctx.lineTo(hx - 6, floorY + 9);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      ctx.restore();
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

    _drawBlueprintPattern(ctx, bp, accent) {
      if (!bp.segments.length) return;
      ctx.save();

      // 1. Giant scaled tracking path in the cyclotron chamber
      for (let i = 0; i < bp.segments.length; i += 1) {
        const seg = bp.segments[i];
        const isActive = i === bp.activeIndex && !bp.completed;

        // Base guide line
        ctx.save();
        ctx.setLineDash(seg.done ? [] : [8, 6]);
        ctx.strokeStyle = seg.done
          ? hexToRgba(ns.CONFIG.palette.green, 0.85)
          : isActive
            ? hexToRgba(accent, 0.65)
            : hexToRgba(accent, 0.22);
        ctx.lineWidth = seg.done ? 3 : isActive ? 2.4 : 1.5;
        ctx.beginPath();
        ctx.moveTo(seg.a.x, seg.a.y);
        ctx.lineTo(seg.b.x, seg.b.y);
        ctx.stroke();
        ctx.restore();

        // Active partial progress highlight
        if (isActive && seg.progress > 0) {
          const px = seg.a.x + (seg.b.x - seg.a.x) * seg.progress;
          const py = seg.a.y + (seg.b.y - seg.a.y) * seg.progress;
          ctx.strokeStyle = hexToRgba(ns.CONFIG.palette.green, 0.9);
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(seg.a.x, seg.a.y);
          ctx.lineTo(px, py);
          ctx.stroke();
        }
      }

      // Active target waypoint beacon on giant path
      if (!bp.completed && bp.activeIndex < bp.segments.length) {
        const target = bp.segments[bp.activeIndex].b;
        const pulse = 8 + Math.sin(this.time * 6) * 3;
        ctx.strokeStyle = hexToRgba(ns.CONFIG.palette.amber, 0.85);
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(target.x, target.y, pulse, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 2. Miniature blueprint pattern in the pantograph's miniature workspace
      for (let i = 0; i < bp.segments.length; i += 1) {
        const seg = bp.segments[i];
        const isActive = i === bp.activeIndex && !bp.completed;
        ctx.strokeStyle = seg.done
          ? hexToRgba(ns.CONFIG.palette.green, 0.9)
          : isActive
            ? hexToRgba(ns.CONFIG.palette.amber, 0.85)
            : hexToRgba(accent, 0.35);
        ctx.lineWidth = seg.done ? 2 : 1.4;
        ctx.beginPath();
        ctx.moveTo(seg.miniA.x, seg.miniA.y);
        ctx.lineTo(seg.miniB.x, seg.miniB.y);
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawPantograph(ctx, panto, accent, isMenuView) {
      const alpha = isMenuView ? 0.34 : 0.72;
      const { anchor, jointA, jointB, jointE, mini, draw, trace } = panto;

      ctx.save();

      // Glowing trace path left by drawing pointer
      if (trace.length > 1) {
        for (let i = 1; i < trace.length; i += 1) {
          const prev = trace[i - 1];
          const curr = trace[i];
          ctx.strokeStyle = hexToRgba(ns.CONFIG.palette.amber, curr.life * 0.45 * alpha);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.stroke();
        }
      }

      // Faint collinearity alignment ray O -> M -> D
      ctx.save();
      ctx.setLineDash([4, 6]);
      ctx.strokeStyle = hexToRgba(accent, 0.18 * alpha);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(anchor.x, anchor.y);
      ctx.lineTo(draw.x, draw.y);
      ctx.stroke();
      ctx.restore();

      // Helper for metallic mechanical linkage arm
      const drawArm = (x1, y1, x2, y2, width, color) => {
        ctx.strokeStyle = `rgba(14, 28, 44, ${0.85 * alpha})`;
        ctx.lineWidth = width + 3;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.strokeStyle = hexToRgba(color, 0.78 * alpha);
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      };

      // Outer 2-link arm: O -> A -> D
      drawArm(anchor.x, anchor.y, jointA.x, jointA.y, 4.5, accent);
      drawArm(jointA.x, jointA.y, draw.x, draw.y, 4.0, accent);

      // Inner parallelogram arms: O -> B -> M and cross-link E -> M
      drawArm(anchor.x, anchor.y, jointB.x, jointB.y, 2.8, ns.CONFIG.palette.green);
      drawArm(jointB.x, jointB.y, mini.x, mini.y, 2.6, ns.CONFIG.palette.green);
      drawArm(jointE.x, jointE.y, mini.x, mini.y, 2.4, "#8fb4cc");

      // Pivot joints
      const drawPivot = (x, y, r, color) => {
        ctx.fillStyle = "#08121e";
        ctx.strokeStyle = hexToRgba(color, 0.9 * alpha);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = hexToRgba("#e8f7ff", 0.9 * alpha);
        ctx.beginPath();
        ctx.arc(x, y, r * 0.38, 0, Math.PI * 2);
        ctx.fill();
      };

      // Fixed anchor base O
      drawPivot(anchor.x, anchor.y, 8, accent);
      // Elbow A, inner elbow B, cross-link E
      drawPivot(jointA.x, jointA.y, 5.5, accent);
      drawPivot(jointB.x, jointB.y, 4.2, ns.CONFIG.palette.green);
      drawPivot(jointE.x, jointE.y, 4.2, "#8fb4cc");

      // Miniature Pointer M (input stylus)
      ctx.save();
      ctx.shadowColor = ns.CONFIG.palette.green;
      ctx.shadowBlur = 10 * alpha;
      drawPivot(mini.x, mini.y, 5, ns.CONFIG.palette.green);
      ctx.restore();

      // Drawing Pointer D (scaled output stylus)
      ctx.save();
      ctx.shadowColor = ns.CONFIG.palette.amber;
      ctx.shadowBlur = 14 * alpha;
      drawPivot(draw.x, draw.y, 6, ns.CONFIG.palette.amber);
      ctx.restore();

      ctx.restore();
    }

    _drawPressureGauge(ctx, width, height, pressure) {
      const cx = width * 0.5;
      const cy = height * 0.5;
      const r = Math.min(width, height) * 0.115;
      const startA = Math.PI * 0.78;
      const totalSweep = Math.PI * 1.44;
      const pct = Math.max(0, Math.min(100, pressure)) / 100;

      ctx.save();
      ctx.translate(cx, cy);

      // Subtle translucent dial backing
      ctx.fillStyle = "rgba(4, 10, 18, 0.52)";
      ctx.beginPath();
      ctx.arc(0, 0, r + 10, 0, Math.PI * 2);
      ctx.fill();

      // Zone arcs: Green (0-55%), Yellow (55-80%), Red (80-100%)
      const zones = [
        { from: 0, to: 0.55, color: ns.CONFIG.palette.green, alpha: 0.45 },
        { from: 0.55, to: 0.8, color: ns.CONFIG.palette.amber, alpha: 0.55 },
        { from: 0.8, to: 1.0, color: ns.CONFIG.palette.danger, alpha: 0.7 + 0.25 * Math.sin(this.time * 10) },
      ];

      ctx.lineWidth = 6;
      ctx.lineCap = "butt";
      for (let i = 0; i < zones.length; i += 1) {
        const z = zones[i];
        ctx.strokeStyle = hexToRgba(z.color, z.alpha);
        ctx.beginPath();
        ctx.arc(0, 0, r, startA + z.from * totalSweep, startA + z.to * totalSweep);
        ctx.stroke();
      }

      // Animated needle with micro-jitter in yellow/red zones
      const jitter = pct > 0.55 ? (Math.random() - 0.5) * 0.04 * pct : 0;
      const needleA = startA + pct * totalSweep + jitter;
      const needleColor =
        pct >= 0.8
          ? ns.CONFIG.palette.danger
          : pct >= 0.55
            ? ns.CONFIG.palette.amber
            : ns.CONFIG.palette.green;

      ctx.save();
      ctx.strokeStyle = needleColor;
      ctx.shadowColor = needleColor;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(needleA) * (r - 6), Math.sin(needleA) * (r - 6));
      ctx.stroke();
      ctx.restore();

      // Center cap & digital PSI readout
      ctx.fillStyle = "#e8f7ff";
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = needleColor;
      ctx.font = '700 12px "Orbitron", "Share Tech Mono", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(`${Math.round(pressure)}%`, 0, r * 0.52);

      ctx.fillStyle = "rgba(143, 180, 204, 0.75)";
      ctx.font = '700 8px "Share Tech Mono", monospace';
      ctx.fillText("PRESSURE", 0, r * 0.72);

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

    _drawRingObstacles(ctx, system) {
      const obs = system.obstacles;
      for (let i = 0; i < obs.length; i += 1) {
        const ob = obs[i];
        const color = ob.speed > 0 ? ns.CONFIG.palette.amber : ns.CONFIG.palette.danger;
        const r = ob.radius * (0.9 + ob.energy * 0.2);

        ctx.save();
        ctx.translate(ob.x, ob.y);

        // Outer warning halo
        ctx.strokeStyle = hexToRgba(color, 0.5);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
        ctx.stroke();

        // Glowing decaying core
        ctx.shadowColor = color;
        ctx.shadowBlur = 14;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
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
