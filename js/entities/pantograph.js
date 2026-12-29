window.Isotope = window.Isotope || {};

(function (ns) {
  "use strict";

  const { clamp, dist } = ns.utils;

  /**
   * Half-Life Pantograph:
   * True 4-bar parallelogram mechanical linkage with fixed anchor O,
   * miniature input pointer M, and scaled drawing output pointer D.
   *
   * Geometry invariant:
   *   D = O + scale * (M - O)
   *   O, M, D are always collinear.
   */
  class Pantograph {
    constructor(anchorX = 120, anchorY = 360, scale = 2.2) {
      this.anchor = { x: anchorX, y: anchorY };
      this.scale = clamp(scale, 1.25, 3.5);

      // Arm lengths for outer 2-link chain O -> A -> D
      this.arm1 = 260;
      this.arm2 = 260;

      // Miniature pointer (input) & Drawing pointer (output)
      this.mini = { x: anchorX + 60, y: anchorY - 40 };
      this.draw = { x: anchorX + 60 * this.scale, y: anchorY - 40 * this.scale };

      // Mechanical pivot joints
      this.jointA = { x: anchorX, y: anchorY }; // Outer elbow
      this.jointB = { x: anchorX, y: anchorY }; // Inner parallelogram elbow
      this.jointE = { x: anchorX, y: anchorY }; // Cross-link pivot on O-A

      // Synchronized glowing trace left by the drawing pointer
      this.trace = [];
      this.maxTrace = 48;
      this._traceTimer = 0;

      this.solve(this.mini.x, this.mini.y);
    }

    setAnchor(x, y, maxSpan = 600) {
      this.anchor.x = x;
      this.anchor.y = y;
      const half = Math.max(180, maxSpan * 0.56);
      this.arm1 = half;
      this.arm2 = half;
      this.solve(this.mini.x, this.mini.y);
    }

    setScale(scale) {
      this.scale = clamp(scale, 1.25, 3.5);
      this.solve(this.mini.x, this.mini.y);
    }

    /**
     * Maps a world/chamber coordinate to the miniature pointer coordinate.
     */
    worldToMiniature(wx, wy) {
      return {
        x: this.anchor.x + (wx - this.anchor.x) / this.scale,
        y: this.anchor.y + (wy - this.anchor.y) / this.scale,
      };
    }

    /**
     * Maps a miniature pointer coordinate to the scaled drawing pointer coordinate.
     */
    miniatureToDrawing(mx, my) {
      return {
        x: this.anchor.x + (mx - this.anchor.x) * this.scale,
        y: this.anchor.y + (my - this.anchor.y) * this.scale,
      };
    }

    /**
     * Solves exact parallelogram kinematics for miniature pointer (mx, my).
     */
    solve(mx, my) {
      const ox = this.anchor.x;
      const oy = this.anchor.y;

      // Clamp miniature pointer within reachable workspace of outer arm
      const maxReach = (this.arm1 + this.arm2 - 8) / this.scale;
      const minReach = 18 / this.scale;
      let dxM = mx - ox;
      let dyM = my - oy;
      let dM = Math.hypot(dxM, dyM);

      if (dM < 0.0001) {
        dxM = minReach;
        dyM = 0;
        dM = minReach;
      } else if (dM > maxReach) {
        dxM = (dxM / dM) * maxReach;
        dyM = (dyM / dM) * maxReach;
        dM = maxReach;
      } else if (dM < minReach) {
        dxM = (dxM / dM) * minReach;
        dyM = (dyM / dM) * minReach;
        dM = minReach;
      }

      this.mini.x = ox + dxM;
      this.mini.y = oy + dyM;

      // Exact scaled drawing pointer D = O + k * (M - O)
      this.draw.x = ox + dxM * this.scale;
      this.draw.y = oy + dyM * this.scale;

      // 2-link inverse kinematics for outer elbow A
      const dxD = this.draw.x - ox;
      const dyD = this.draw.y - oy;
      const dD = clamp(dist(ox, oy, this.draw.x, this.draw.y), 12, this.arm1 + this.arm2 - 2);

      const cosAngle = clamp(
        (this.arm1 * this.arm1 + dD * dD - this.arm2 * this.arm2) / (2 * this.arm1 * dD),
        -1,
        1
      );
      const baseAngle = Math.atan2(dyD, dxD);
      const elbowAngle = baseAngle - Math.acos(cosAngle);

      this.jointA.x = ox + Math.cos(elbowAngle) * this.arm1;
      this.jointA.y = oy + Math.sin(elbowAngle) * this.arm1;

      // Parallelogram inner pivots:
      // E lies on O-A at 1/scale; B is parallel to A-D at 1/scale
      this.jointE.x = ox + (this.jointA.x - ox) / this.scale;
      this.jointE.y = oy + (this.jointA.y - oy) / this.scale;

      this.jointB.x = ox + (this.draw.x - this.jointA.x) / this.scale;
      this.jointB.y = oy + (this.draw.y - this.jointA.y) / this.scale;
    }

    update(dt, targetWorldX, targetWorldY, bounds = null) {
      let wx = targetWorldX;
      let wy = targetWorldY;
      if (bounds) {
        const pad = 24;
        wx = clamp(wx, pad, Math.max(pad, bounds.width - pad));
        wy = clamp(wy, pad, Math.max(pad, bounds.height - pad));
      }
      const targetMini = this.worldToMiniature(wx, wy);
      const lerpFactor = Math.min(1, dt * 16);
      const nx = this.mini.x + (targetMini.x - this.mini.x) * lerpFactor;
      const ny = this.mini.y + (targetMini.y - this.mini.y) * lerpFactor;

      this.solve(nx, ny);

      this._traceTimer += dt;
      if (this._traceTimer >= 0.03) {
        this._traceTimer = 0;
        this.trace.push({ x: this.draw.x, y: this.draw.y, life: 1.0 });
        if (this.trace.length > this.maxTrace) {
          this.trace.shift();
        }
      }

      for (let i = this.trace.length - 1; i >= 0; i -= 1) {
        this.trace[i].life -= dt * 1.4;
        if (this.trace[i].life <= 0) {
          this.trace.splice(i, 1);
        }
      }
    }

    resetTrace() {
      this.trace = [];
    }
  }

  ns.Pantograph = Pantograph;
})(window.Isotope);
