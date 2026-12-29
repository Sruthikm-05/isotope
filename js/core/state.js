window.Isotope = window.Isotope || {};

(function (ns) {
  "use strict";

  const { loadBestScore, loadLevelBests, loadSelectedLevel, loadUnlockedLevels, saveUnlockedLevels } = ns.utils;

  /**
   * Centralized single source of truth for game state across all screens:
   * menu, levels, playing, paused, level_complete, gameover.
   */
  class GameState {
    constructor() {
      this._listeners = new Set();
      this.initialized = false;
      this.reset();
    }

    reset() {
      const selectedId = loadSelectedLevel();
      const level = ns.LEVELS.find((l) => l.id === selectedId) || ns.LEVELS[0];

      this.mode = ns.STATES.MENU;
      this.selectedLevelId = level.id;
      this.sector = level.id;

      // Per-run tracking
      this.score = 0;
      this.bestScore = loadBestScore();
      this.levelBests = loadLevelBests();
      this.pressure = 0; // 0 (calm) -> 100 (breach / game over)
      this.peakPressure = 0;
      this.integrity = 100; // Derived inverse of pressure for convenience
      this.stabilizedCount = 0;
      this.targetStabilized = level.targetStabilized || 10;

      // Timers (seconds)
      this.timeLimit = level.timeLimit || 90;
      this.timeRemaining = this.timeLimit;
      this.elapsedTime = 0;

      // Progress
      this.unlockedLevels = new Set(loadUnlockedLevels());
      this.completedLevels = new Set();
      this.lastOutcome = null;
      this.initialized = true;

      this._emit("reset");
    }

    getCurrentLevel() {
      return ns.LEVELS.find((l) => l.id === this.selectedLevelId) || ns.LEVELS[0];
    }

    initForLevel(levelId) {
      const level = ns.LEVELS.find((l) => l.id === levelId) || this.getCurrentLevel();
      this.selectedLevelId = level.id;
      this.sector = level.id;
      this.score = 0;
      this.pressure = 0;
      this.peakPressure = 0;
      this.integrity = 100;
      this.stabilizedCount = 0;
      this.targetStabilized = level.targetStabilized || 10;
      this.timeLimit = level.timeLimit || 90;
      this.timeRemaining = this.timeLimit;
      this.elapsedTime = 0;
      this.lastOutcome = null;
      this.initialized = true;
      this._emit("level_init");
      return level;
    }

    setMode(nextMode) {
      if (this.mode === nextMode) return this.mode;
      const prev = this.mode;
      this.mode = nextMode;
      this._emit("mode_change", { prev, next: nextMode });
      return nextMode;
    }

    addScore(points) {
      this.score = Math.max(0, Math.floor(this.score + points));
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
      }
      return this.score;
    }

    adjustPressure(delta) {
      this.pressure = ns.utils.clamp(this.pressure + delta, 0, 100);
      if (this.pressure > this.peakPressure) {
        this.peakPressure = this.pressure;
      }
      this.integrity = Math.max(0, 100 - this.pressure);
      return this.pressure;
    }

    tickTimers(dt) {
      this.elapsedTime += dt;
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      return this.timeRemaining;
    }

    markLevelComplete() {
      this.completedLevels.add(this.selectedLevelId);
      const nextId = this.selectedLevelId + 1;
      if (ns.LEVELS.some((l) => l.id === nextId)) {
        this.unlockedLevels.add(nextId);
        saveUnlockedLevels(Array.from(this.unlockedLevels));
      }
      this.lastOutcome = "complete";
      this.setMode(ns.STATES.LEVEL_COMPLETE);
    }

    isLevelUnlocked(levelId) {
      return this.unlockedLevels.has(levelId);
    }

    markGameOver(reason = "pressure") {
      this.lastOutcome = reason;
      this.setMode(ns.STATES.GAME_OVER);
    }

    subscribe(listener) {
      this._listeners.add(listener);
      return () => this._listeners.delete(listener);
    }

    _emit(event, payload = {}) {
      this._listeners.forEach((fn) => {
        try {
          fn(event, this, payload);
        } catch (_err) {
          // Keep state notifications resilient.
        }
      });
    }

    getSnapshot() {
      return {
        mode: this.mode,
        levelId: this.selectedLevelId,
        sector: this.sector,
        score: this.score,
        bestScore: this.bestScore,
        pressure: this.pressure,
        peakPressure: this.peakPressure,
        integrity: this.integrity,
        stabilizedCount: this.stabilizedCount,
        targetStabilized: this.targetStabilized,
        timeLimit: this.timeLimit,
        timeRemaining: this.timeRemaining,
        elapsedTime: this.elapsedTime,
        lastOutcome: this.lastOutcome,
        initialized: this.initialized,
      };
    }
  }

  ns.GameState = GameState;
})(window.Isotope);
