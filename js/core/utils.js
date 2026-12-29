window.Isotope = window.Isotope || {};

(function (ns) {
  "use strict";

  const utils = {
    clamp(value, min, max) {
      return value < min ? min : value > max ? max : value;
    },

    lerp(a, b, t) {
      return a + (b - a) * t;
    },

    rand(min, max) {
      return min + Math.random() * (max - min);
    },

    randInt(min, max) {
      return Math.floor(utils.rand(min, max + 1));
    },

    dist(ax, ay, bx, by) {
      const dx = bx - ax;
      const dy = by - ay;
      return Math.hypot(dx, dy);
    },

    formatScore(score) {
      return String(Math.max(0, Math.floor(score))).padStart(6, "0");
    },

    formatSector(sector) {
      return String(Math.max(1, Math.floor(sector))).padStart(2, "0");
    },

    loadBestScore() {
      try {
        const raw = window.localStorage.getItem(ns.CONFIG.storageBestKey);
        const parsed = parseInt(raw || "0", 10);
        return Number.isFinite(parsed) ? parsed : 0;
      } catch (_err) {
        return 0;
      }
    },

    saveBestScore(score) {
      try {
        window.localStorage.setItem(ns.CONFIG.storageBestKey, String(Math.floor(score)));
      } catch (_err) {
        // Ignore storage errors (private browsing / restricted file:// context).
      }
    },

    isTouchDevice() {
      return (
        window.matchMedia("(pointer: coarse)").matches ||
        "ontouchstart" in window ||
        navigator.maxTouchPoints > 0
      );
    },
  };

  ns.utils = utils;
})(window.Isotope);
