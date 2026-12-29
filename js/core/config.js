window.Isotope = window.Isotope || {};

(function (ns) {
  "use strict";

  ns.STATES = Object.freeze({
    MENU: "menu",
    PLAYING: "playing",
    PAUSED: "paused",
    GAME_OVER: "gameover",
  });

  ns.CONFIG = Object.freeze({
    fixedStep: 1 / 60,
    maxFrameDelta: 0.1,
    storageBestKey: "isotope_best_score_v1",

    palette: {
      bgInner: "#0c192b",
      bgOuter: "#04080f",
      cyan: "#00e5ff",
      green: "#39ff88",
      amber: "#ffb300",
      danger: "#ff3b5c",
      white: "#e8f7ff",
      grid: "rgba(0, 229, 255, 0.06)",
    },

    player: {
      radius: 16,
      accel: 1550,
      maxSpeed: 380,
      drag: 0.88,
      pulseRadius: 145,
      pulseCooldown: 0.72,
      pulseDuration: 0.34,
      invulnTime: 0.55,
    },

    isotope: {
      baseSpawnInterval: 1.85,
      minSpawnInterval: 0.52,
      maxActiveBase: 14,
      stabilizePoints: 100,
      decayDamage: 14,
      hitDamage: 18,
    },

    ambientDustCount: 44,
  });
})(window.Isotope);
