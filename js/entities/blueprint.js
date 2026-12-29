window.Isotope = window.Isotope || {};

(function (ns) {
  "use strict";

  const { clamp, dist } = ns.utils;

  const SHAPES = [
    // 1: Triangle
    [
      { x: 0, y: -1 },
      { x: 0.9, y: 0.7 },
      { x: -0.9, y: 0.7 },
      { x: 0, y: -1 },
    ],
    // 2: High-Pressure Containment Star (complex finale blueprint)
    [
      { x: 0, y: -1 },
      { x: 0.32, y: -0.34 },
      { x: 0.98, y: -0.22 },
      { x: 0.48, y: 0.24 },
      { x: 0.68, y: 0.94 },
      { x: 0, y: 0.54 },
      { x: -0.68, y: 0.94 },
      { x: -0.48, y: 0.24 },
      { x: -0.98, y: -0.22 },
      { x: -0.32, y: -0.34 },
      { x: 0, y: -1 },
    ],
    // 3: Hexagon
    [
      { x: 0.85, y: -0.5 },
      { x: 0.85, y: 0.5 },
      { x: 0, y: 1 },
      { x: -0.85, y: 0.5 },
      { x: -0.85, y: -0.5 },
      { x: 0, y: -1 },
      { x: 0.85, y: -0.5 },
    ],
    // 4: Containment Star
    [
      { x: 0, y: -1 },
      { x: 0.3, y: -0.3 },
      { x: 1, y: -0.2 },
      { x: 0.45, y: 0.25 },
      { x: 0.65, y: 0.95 },
      { x: 0, y: 0.52 },
      { x: -0.65, y: 0.95 },
      { x: -0.45, y: 0.25 },
      { x: -1, y: -0.2 },
      { x: -0.3, y: -0.3 },
      { x: 0, y: -1 },
    ],
    // 5: Cyclotron Octagon
    [
      { x: 0.4, y: -0.95 },
      { x: 0.95, y: -0.4 },
      { x: 0.95, y: 0.4 },
      { x: 0.4, y: 0.95 },
      { x: -0.4, y: 0.95 },
      { x: -0.95, y: 0.4 },
      { x: -0.95, y: -0.4 },
      { x: -0.4, y: -0.95 },
      { x: 0.4, y: -0.95 },
    ],
  ];

  function pointToSegmentDist(px, py, ax, ay, bx, by) {
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    if (lenSq < 0.0001) return { dist: dist(px, py, ax, ay), t: 0 };
    const t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
    const cx = ax + abx * t;
    const cy = ay + aby * t;
    return { dist: dist(px, py, cx, cy), t };
  }

  class BlueprintPattern {
    constructor() {
      this.miniPoints = [];
      this.giantPoints = [];
      this.segments = [];
      this.activeIndex = 0;
      this.completedCount = 0;
      this.accuracySum = 0;
      this.accuracySamples = 0;
      this.tolerance = 32;
      this.completed = false;
    }

    build(levelId, pantograph, centerX, centerY, radius, tolerance = 32) {
      this.tolerance = tolerance;
      const shape = SHAPES[(levelId - 1) % SHAPES.length];
      this.giantPoints = shape.map((pt) => ({
        x: centerX + pt.x * radius,
        y: centerY + pt.y * radius,
      }));
      this.miniPoints = this.giantPoints.map((pt) => pantograph.worldToMiniature(pt.x, pt.y));

      this.segments = [];
      for (let i = 0; i < this.giantPoints.length - 1; i += 1) {
        this.segments.push({
          a: this.giantPoints[i],
          b: this.giantPoints[i + 1],
          miniA: this.miniPoints[i],
          miniB: this.miniPoints[i + 1],
          progress: 0,
          done: false,
        });
      }

      this.activeIndex = 0;
      this.completedCount = 0;
      this.accuracySum = 0;
      this.accuracySamples = 0;
      this.completed = false;
    }

    /**
     * Updates pointer detection against the active giant tracking segment.
     * Returns { justCompletedSegment, patternComplete }.
     */
    update(drawX, drawY) {
      if (this.completed || this.activeIndex >= this.segments.length) {
        return { justCompletedSegment: false, patternComplete: false, onTrack: false };
      }

      const seg = this.segments[this.activeIndex];
      const { dist: d, t } = pointToSegmentDist(drawX, drawY, seg.a.x, seg.a.y, seg.b.x, seg.b.y);
      const onTrack = d <= this.tolerance;

      if (onTrack) {
        const sampleAcc = clamp(1 - d / this.tolerance, 0, 1);
        this.accuracySum += sampleAcc;
        this.accuracySamples += 1;

        // Advance progress along segment when pointer is near it
        if (t >= seg.progress - 0.15) {
          seg.progress = Math.max(seg.progress, t);
        }

        if (seg.progress >= 0.88 && dist(drawX, drawY, seg.b.x, seg.b.y) <= this.tolerance * 1.15) {
          seg.progress = 1;
          seg.done = true;
          this.completedCount += 1;
          this.activeIndex += 1;

          if (this.activeIndex >= this.segments.length) {
            this.completed = true;
            return { justCompletedSegment: true, patternComplete: true, onTrack: true };
          }
          return { justCompletedSegment: true, patternComplete: false, onTrack: true };
        }
      }

      return { justCompletedSegment: false, patternComplete: false, onTrack };
    }

    getAccuracyPercent() {
      if (this.accuracySamples === 0) return 100;
      return Math.round((this.accuracySum / this.accuracySamples) * 100);
    }

    getProgressPercent() {
      if (this.segments.length === 0) return 0;
      return Math.round((this.completedCount / this.segments.length) * 100);
    }
  }

  ns.BlueprintPattern = BlueprintPattern;
})(window.Isotope);
