window.Isotope = window.Isotope || {};

(function (ns) {
  "use strict";

  ns.STATES = Object.freeze({
    MENU: "menu",
    LEVELS: "levels",
    PLAYING: "playing",
    PAUSED: "paused",
    GAME_OVER: "gameover",
  });

  ns.LEVELS = Object.freeze([
    {
      id: 1,
      code: "01",
      name: "IGNITION",
      subtitle: "Stable containment calibration",
      difficulty: 1,
      accent: "#00e5ff",
      spawnInterval: 1.95,
      minSpawnInterval: 0.72,
      speedScale: 0.9,
      volatileChance: 0.08,
      decayScale: 1.15,
      initialSpawns: 3,
      scoreMult: 1.0,
    },
    {
      id: 2,
      code: "02",
      name: "FLUX RING",
      subtitle: "Elevated magnetic flux density",
      difficulty: 2,
      accent: "#39ff88",
      spawnInterval: 1.65,
      minSpawnInterval: 0.62,
      speedScale: 1.08,
      volatileChance: 0.16,
      decayScale: 1.0,
      initialSpawns: 4,
      scoreMult: 1.25,
    },
    {
      id: 3,
      code: "03",
      name: "PLASMA DRIFT",
      subtitle: "Unstable harmonic resonance",
      difficulty: 3,
      accent: "#ffb300",
      spawnInterval: 1.4,
      minSpawnInterval: 0.52,
      speedScale: 1.25,
      volatileChance: 0.25,
      decayScale: 0.88,
      initialSpawns: 4,
      scoreMult: 1.5,
    },
    {
      id: 4,
      code: "04",
      name: "OVERDRIVE",
      subtitle: "High-energy cyclotron surge",
      difficulty: 4,
      accent: "#ff6b35",
      spawnInterval: 1.18,
      minSpawnInterval: 0.44,
      speedScale: 1.42,
      volatileChance: 0.34,
      decayScale: 0.78,
      initialSpawns: 5,
      scoreMult: 1.85,
    },
    {
      id: 5,
      code: "05",
      name: "SINGULARITY",
      subtitle: "Critical breach containment protocol",
      difficulty: 5,
      accent: "#ff3b5c",
      spawnInterval: 0.96,
      minSpawnInterval: 0.38,
      speedScale: 1.62,
      volatileChance: 0.44,
      decayScale: 0.68,
      initialSpawns: 6,
      scoreMult: 2.25,
    },
  ]);

  ns.CONFIG = Object.freeze({
    fixedStep: 1 / 60,
    maxFrameDelta: 0.1,
    storageBestKey: "isotope_best_score_v1",
    storageLevelBestKey: "isotope_level_bests_v1",
    storageSelectedLevelKey: "isotope_selected_level_v1",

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
