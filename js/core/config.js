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
      spawnInterval: 2.8,
      minSpawnInterval: 1.5,
      speedScale: 0.68,
      volatileChance: 0.0,
      decayScale: 1.55,
      initialSpawns: 2,
      scoreMult: 1.0,
      targetStabilized: 6,
      timeLimit: 120,
      pressureRate: 0.45,
      initialPressure: 0,
      traceTolerance: 36,
      sensitivity: 1.0,
    },
    {
      id: 2,
      code: "02",
      name: "HIGH PRESSURE FINAL",
      subtitle: "Extreme cyclotron surge. Complex blueprint, tight alignment, active decay & high pressure.",
      difficulty: 5,
      accent: "#ff3b5c",
      spawnInterval: 1.15,
      minSpawnInterval: 0.48,
      speedScale: 1.38,
      volatileChance: 0.36,
      decayScale: 0.78,
      initialSpawns: 5,
      scoreMult: 2.25,
      targetStabilized: 12,
      timeLimit: 95,
      pressureRate: 1.95,
      initialPressure: 22,
      traceTolerance: 24,
      sensitivity: 1.12,
    },
  ]);

  ns.CONFIG = Object.freeze({
    fixedStep: 1 / 60,
    maxFrameDelta: 0.1,
    storageBestKey: "isotope_best_score_v1",
    storageLevelBestKey: "isotope_level_bests_v1",
    storageSelectedLevelKey: "isotope_selected_level_v1",
    storageUnlockedLevelsKey: "isotope_unlocked_levels_v1",
    storageSoundKey: "isotope_sound_enabled_v1",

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
