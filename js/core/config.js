window.Isotope = window.Isotope || {};

(function (ns) {
  "use strict";

  ns.STATES = Object.freeze({
    MENU: "menu",
    LEVELS: "levels",
    PLAYING: "playing",
    PAUSED: "paused",
    LEVEL_COMPLETE: "level_complete",
    GAME_OVER: "gameover",
  });

  ns.LEVELS = Object.freeze([
    {
      id: 1,
      code: "01",
      name: "TUTORIAL",
      subtitle: "Guided room: pantograph alignment, blueprint tracing, low pressure & basic decay.",
      difficulty: 1,
      accent: "#00e5ff",
      spawnInterval: 2.6,
      minSpawnInterval: 1.4,
      speedScale: 0.72,
      volatileChance: 0.0,
      decayScale: 1.45,
      initialSpawns: 2,
      scoreMult: 1.0,
      targetStabilized: 6,
      timeLimit: 110,
      pressureRate: 0.55,
      initialPressure: 0,
      traceTolerance: 34,
    },
    {
      id: 2,
      code: "02",
      name: "HIGH PRESSURE FINAL",
      subtitle: "Extreme cyclotron surge. Complex blueprint, tight alignment, active decay & high pressure.",
      difficulty: 5,
      accent: "#ff3b5c",
      spawnInterval: 1.0,
      minSpawnInterval: 0.4,
      speedScale: 1.5,
      volatileChance: 0.42,
      decayScale: 0.72,
      initialSpawns: 6,
      scoreMult: 2.25,
      targetStabilized: 14,
      timeLimit: 90,
      pressureRate: 2.35,
      initialPressure: 28,
      traceTolerance: 22,
    },
  ]);

  ns.CONFIG = Object.freeze({
    fixedStep: 1 / 60,
    maxFrameDelta: 0.1,
    storageBestKey: "isotope_best_score_v1",
    storageLevelBestKey: "isotope_level_bests_v1",
    storageSelectedLevelKey: "isotope_selected_level_v1",
    storageUnlockedLevelsKey: "isotope_unlocked_levels_v1",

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
      accel: 1650,
      maxSpeed: 400,
      drag: 0.88,
      sensitivity: 1.0,
      mouseFollowSpeed: 12,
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
