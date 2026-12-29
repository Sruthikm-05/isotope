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

    formatTimer(seconds) {
      const clamped = Math.max(0, Math.ceil(seconds));
      const mins = Math.floor(clamped / 60);
      const secs = clamped % 60;
      return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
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

    loadLevelBests() {
      try {
        const raw = window.localStorage.getItem(ns.CONFIG.storageLevelBestKey);
        const parsed = raw ? JSON.parse(raw) : {};
        return parsed && typeof parsed === "object" ? parsed : {};
      } catch (_err) {
        return {};
      }
    },

    saveLevelBest(levelId, score) {
      const map = utils.loadLevelBests();
      const current = Number(map[levelId] || 0);
      const floored = Math.floor(score);
      if (floored > current) {
        map[levelId] = floored;
        try {
          window.localStorage.setItem(ns.CONFIG.storageLevelBestKey, JSON.stringify(map));
        } catch (_err) {
          // Ignore storage errors.
        }
      }
      return Math.max(current, floored);
    },

    loadSelectedLevel() {
      try {
        const raw = window.localStorage.getItem(ns.CONFIG.storageSelectedLevelKey);
        const parsed = parseInt(raw || "1", 10);
        if (Number.isFinite(parsed) && parsed >= 1 && parsed <= ns.LEVELS.length) {
          return parsed;
        }
      } catch (_err) {
        // Ignore storage errors.
      }
      return 1;
    },

    saveSelectedLevel(levelId) {
      try {
        window.localStorage.setItem(ns.CONFIG.storageSelectedLevelKey, String(levelId));
      } catch (_err) {
        // Ignore storage errors.
      }
    },

    loadUnlockedLevels() {
      try {
        const raw = window.localStorage.getItem(ns.CONFIG.storageUnlockedLevelsKey);
        const parsed = raw ? JSON.parse(raw) : [1];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return Array.from(new Set([1, ...parsed.map((n) => parseInt(n, 10)).filter(Number.isFinite)]));
        }
      } catch (_err) {
        // Ignore storage errors.
      }
      return [1];
    },

    saveUnlockedLevels(ids) {
      try {
        window.localStorage.setItem(ns.CONFIG.storageUnlockedLevelsKey, JSON.stringify(ids));
      } catch (_err) {
        // Ignore storage errors.
      }
    },

    loadSoundEnabled() {
      try {
        const raw = window.localStorage.getItem(ns.CONFIG.storageSoundKey);
        if (raw === null) return true;
        return raw === "true";
      } catch (_err) {
        return true;
      }
    },

    saveSoundEnabled(enabled) {
      try {
        window.localStorage.setItem(ns.CONFIG.storageSoundKey, String(Boolean(enabled)));
      } catch (_err) {
        // Ignore storage errors.
      }
    },

    isFullscreen() {
      return Boolean(
        document.fullscreenElement ||
          document.webkitFullscreenElement ||
          document.mozFullScreenElement ||
          document.msFullscreenElement
      );
    },

    toggleFullscreen(targetEl) {
      const doc = document;
      const el = targetEl || doc.documentElement;
      if (utils.isFullscreen()) {
        const exit =
          doc.exitFullscreen ||
          doc.webkitExitFullscreen ||
          doc.mozCancelFullScreen ||
          doc.msExitFullscreen;
        if (exit) {
          return Promise.resolve(exit.call(doc)).catch(() => {});
        }
        return Promise.resolve();
      }
      const req =
        el.requestFullscreen ||
        el.webkitRequestFullscreen ||
        el.mozRequestFullScreen ||
        el.msRequestFullscreen;
      if (req) {
        return Promise.resolve(req.call(el)).catch(() => {});
      }
      return Promise.resolve();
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
