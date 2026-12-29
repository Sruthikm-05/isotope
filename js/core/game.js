window.Isotope = window.Isotope || {};

(function (ns) {
  "use strict";

  const {
    clamp,
    rand,
    dist,
    saveBestScore,
    loadLevelBests,
    saveLevelBest,
    saveSelectedLevel,
    isFullscreen,
    toggleFullscreen,
  } = ns.utils;

  class Game {
    constructor() {
      this.canvas = document.getElementById("game-canvas");
      this.frameEl = document.getElementById("canvas-frame");

      this.state = new ns.GameState();
      this.renderer = new ns.Renderer(this.canvas);
      this.audio = new ns.AudioEngine();
      this.input = new ns.InputManager(this.canvas);
      this.particles = new ns.ParticleSystem();
      this.pantograph = new ns.Pantograph(64, 320, 2.2);
      this.blueprint = new ns.BlueprintPattern();
      this.ringObstacles = new ns.RingObstacleSystem();
      this.player = new ns.PlayerProbe(0, 0);

      this.debugVisible = false;
      this.isotopes = [];
      this.spawnTimer = 0.8;
      this.shake = 0;
      this.telemetryTimer = 0;

      this.ui = new ns.UIController({
        onStart: () => this.startGame(),
        onOpenLevels: () => this.openLevels(),
        onSelectLevel: (id) => this.selectLevel(id),
        onNextLevel: () => this.nextLevel(),
        onResume: () => this.resumeGame(),
        onRestart: () => this.restartLevel(),
        onMenu: () => this.returnToMenu(),
        onPauseToggle: () => this.togglePause(),
        onAudioToggle: () => this.toggleAudio(),
        onFullscreenToggle: () => this.toggleFullscreenMode(),
        onDebugToggle: () => this.toggleDebug(),
      });

      // Keep UI overlays synchronized whenever centralized state changes mode
      this.state.subscribe((event, st) => {
        if (event === "mode_change" || event === "reset") {
          this.ui.setState(st.mode);
        }
      });

      this.input.bindTouchControls(
        this.ui.els.touchStickZone,
        this.ui.els.touchStickKnob,
        this.ui.els.btnTouchPulse
      );

      this.input.onPauseToggle = () => this.togglePause();
      this.input.onAudioToggle = () => this.toggleAudio();
      this.input.onFullscreenToggle = () => this.toggleFullscreenMode();
      this.input.onRestart = () => {
        if (this.state.mode !== ns.STATES.MENU && this.state.mode !== ns.STATES.LEVELS) {
          this.restartLevel();
        }
      };
      this.input.onDebugToggle = () => this.toggleDebug();
      this.input.onUserGesture = () => this.audio.unlock();

      this.loop = new ns.GameLoop({
        fixedStep: ns.CONFIG.fixedStep,
        maxDelta: ns.CONFIG.maxFrameDelta,
        update: (dt) => this.update(dt),
        render: () => this.render(),
      });

      this._handleResize = this._handleResize.bind(this);
      this._handleFullscreenChange = this._handleFullscreenChange.bind(this);
      window.addEventListener("resize", this._handleResize);
      document.addEventListener("fullscreenchange", this._handleFullscreenChange);
      document.addEventListener("webkitfullscreenchange", this._handleFullscreenChange);

      this.init();
    }

    init() {
      this._handleResize();
      this.particles.initAmbient(
        this.renderer.width,
        this.renderer.height,
        ns.CONFIG.ambientDustCount
      );
      this._seedAttractIsotopes();
      this.ui.updateSelectedLevel(this.state.getCurrentLevel());
      this.ui.renderLevels(
        ns.LEVELS,
        this.state.selectedLevelId,
        this.state.levelBests,
        this.state.unlockedLevels
      );
      this.ui.setState(this.state.mode);
      this.ui.setAudioEnabled(this.audio.enabled);
      this.ui.setFullscreenState(isFullscreen());
      this.ui.setDebugVisible(this.debugVisible);
      this.loop.start();
    }

    _handleResize() {
      const rect = this.frameEl.getBoundingClientRect();
      this.renderer.resize(rect.width, rect.height);
      const maxSpan = Math.hypot(this.renderer.width, this.renderer.height);
      this.pantograph.setAnchor(
        Math.max(44, this.renderer.width * 0.08),
        this.renderer.height * 0.52,
        maxSpan
      );
      if (this.state.mode === ns.STATES.MENU || this.state.mode === ns.STATES.LEVELS) {
        this.player.reset(this.renderer.width * 0.5, this.renderer.height * 0.5);
      this.blueprint.build(
        level.id,
        this.pantograph,
        this.renderer.width * 0.5,
        this.renderer.height * 0.5,
        Math.min(this.renderer.width, this.renderer.height) * 0.28,
        level.traceTolerance || 32
      );
      this.ringObstacles.build(level.id, this.renderer.width, this.renderer.height);
      } else {
        this.player.x = clamp(this.player.x, 28, this.renderer.width - 28);
        this.player.y = clamp(this.player.y, 28, this.renderer.height - 28);
      }
      if (this.state.mode === ns.STATES.PLAYING) {
        this.ui.setState(this.state.mode);
      }
    }

    _handleFullscreenChange() {
      this.ui.setFullscreenState(isFullscreen());
      window.setTimeout(this._handleResize, 60);
    }

    toggleFullscreenMode() {
      this.audio.unlock();
      this.audio.playTone({ freq: 620, endFreq: 860, duration: 0.08, type: "triangle", gain: 0.05 });
      toggleFullscreen(document.documentElement).then(() => {
        this.ui.setFullscreenState(isFullscreen());
      });
    }

    openLevels() {
      this.audio.unlock();
      this.audio.playTone({ freq: 480, endFreq: 680, duration: 0.09, type: "triangle", gain: 0.06 });
      this.state.levelBests = loadLevelBests();
      this.ui.renderLevels(
        ns.LEVELS,
        this.state.selectedLevelId,
        this.state.levelBests,
        this.state.unlockedLevels
      );
      this.state.setMode(ns.STATES.LEVELS);
    }

    selectLevel(levelId) {
      this.audio.unlock();
      if (!this.state.isLevelUnlocked(levelId)) return;
      const found = ns.LEVELS.find((l) => l.id === levelId);
      if (!found) return;
      this.state.selectedLevelId = found.id;
      saveSelectedLevel(found.id);
      this.audio.playTone({
        freq: 380 + found.id * 70,
        endFreq: 560 + found.id * 80,
        duration: 0.08,
        type: "sine",
        gain: 0.06,
      });
      this.ui.renderLevels(
        ns.LEVELS,
        this.state.selectedLevelId,
        this.state.levelBests,
        this.state.unlockedLevels
      );
    }

    _seedAttractIsotopes() {
      this.isotopes = [];
      const level = this.state.getCurrentLevel();
      for (let i = 0; i < 6; i += 1) {
        const node = new ns.IsotopeNode(
          rand(60, Math.max(120, this.renderer.width - 60)),
          rand(60, Math.max(120, this.renderer.height - 60)),
          1,
          false,
          level
        );
        node.lifetime = rand(4, 10);
        this.isotopes.push(node);
      }
    }

    startGame() {
      this.audio.unlock();
      this.audio.playStart();
      this.audio.startBGM();

      const level = this.state.initForLevel(this.state.selectedLevelId);
      if (level.sensitivity) {
        this.input.setSensitivity(level.sensitivity);
      }
      if (level.initialPressure > 0) {
        this.state.adjustPressure(level.initialPressure);
      }
      this.spawnTimer = 0.65;
      this.shake = 0;
      this.isotopes = [];
      this.particles.reset();
      this.pantograph.resetTrace();
      this.input.clearActions();

      this.player.reset(this.renderer.width * 0.5, this.renderer.height * 0.5);
      this.blueprint.build(
        level.id,
        this.pantograph,
        this.renderer.width * 0.5,
        this.renderer.height * 0.5,
        Math.min(this.renderer.width, this.renderer.height) * 0.28,
        level.traceTolerance || 32
      );
      this.ringObstacles.build(level.id, this.renderer.width, this.renderer.height);

      for (let i = 0; i < level.initialSpawns; i += 1) {
        this._spawnIsotope();
      }

      this.state.setMode(ns.STATES.PLAYING);
      this._syncHUD();
    }

    restartLevel() {
      this.startGame();
    }

    nextLevel() {
      const currentIdx = ns.LEVELS.findIndex((l) => l.id === this.state.selectedLevelId);
      const nextIdx = (currentIdx + 1) % ns.LEVELS.length;
      this.state.selectedLevelId = ns.LEVELS[nextIdx].id;
      saveSelectedLevel(this.state.selectedLevelId);
      this.ui.updateSelectedLevel(this.state.getCurrentLevel());
      this.startGame();
    }

    resumeGame() {
      if (this.state.mode !== ns.STATES.PAUSED) return;
      this.input.clearActions();
      if (this.audio.enabled) this.audio.startBGM();
      this.state.setMode(ns.STATES.PLAYING);
    }

    togglePause() {
      if (this.state.mode === ns.STATES.LEVELS) {
        this.returnToMenu();
        return;
      }
      if (this.state.mode === ns.STATES.PLAYING) {
        this.audio.stopBGM();
        this.state.setMode(ns.STATES.PAUSED);
      } else if (this.state.mode === ns.STATES.PAUSED) {
        this.resumeGame();
      }
    }

    returnToMenu() {
      this.audio.stopBGM();
      this.particles.reset();
      this.input.clearActions();
      this._seedAttractIsotopes();
      this.ui.updateSelectedLevel(this.state.getCurrentLevel());
      this.ui.setTutorialHint(false);
      this.state.setMode(ns.STATES.MENU);
    }

    toggleAudio() {
      this.audio.unlock();
      const enabled = this.audio.toggle();
      if (enabled && this.state.mode === ns.STATES.PLAYING) {
        this.audio.startBGM();
      }
      this.ui.setAudioEnabled(enabled);
    }

    toggleDebug() {
      this.debugVisible = !this.debugVisible;
      this.ui.setDebugVisible(this.debugVisible);
    }

    _spawnIsotope() {
      const cfg = ns.CONFIG.isotope;
      const level = this.state.getCurrentLevel();
      const maxActive = cfg.maxActiveBase + Math.floor(this.state.sector * 1.4);
      if (this.isotopes.length >= maxActive) return;

      const margin = 44;
      let x = rand(margin, Math.max(margin + 10, this.renderer.width - margin));
      let y = rand(margin, Math.max(margin + 10, this.renderer.height - margin));

      for (let tries = 0; tries < 6; tries += 1) {
        if (dist(x, y, this.player.x, this.player.y) > 150) break;
        x = rand(margin, Math.max(margin + 10, this.renderer.width - margin));
        y = rand(margin, Math.max(margin + 10, this.renderer.height - margin));
      }

      const progressionBonus = Math.max(0, this.state.sector - level.id) * 0.05;
      const volatileChance = clamp(level.volatileChance + progressionBonus, 0, 0.65);
      const isVolatile = Math.random() < volatileChance;
      this.isotopes.push(new ns.IsotopeNode(x, y, this.state.sector, isVolatile, level));
    }

    _addPressure(amount, x, y) {
      const pressure = this.state.adjustPressure(amount);
      this.shake = Math.min(1.2, this.shake + 0.65);
      this.audio.playDamage();
      this.particles.spawnBurst(x, y, ns.CONFIG.palette.danger, 18, 80, 240);
      this.particles.spawnPopup(x, y - 10, `+${Math.round(amount)}% PSI`, ns.CONFIG.palette.danger);

      if (pressure >= 100) {
        this._triggerGameOver("pressure");
      }
    }

    _persistScores() {
      const level = this.state.getCurrentLevel();
      const levelBest = saveLevelBest(level.id, this.state.score);
      this.state.levelBests[level.id] = levelBest;
      saveBestScore(this.state.bestScore);
      return Math.max(this.state.bestScore, levelBest);
    }

    _triggerLevelComplete() {
      const level = this.state.getCurrentLevel();
      const timeBonus = Math.round(this.state.timeRemaining * 15 * level.scoreMult);
      this.state.addScore(timeBonus);
      const best = this._persistScores();

      this.audio.stopBGM();
      this.audio.playVictory();
      this.particles.spawnBurst(this.player.x, this.player.y, ns.CONFIG.palette.green, 28, 80, 260);

      const hasNext = level.id < ns.LEVELS.length;
      const unlockedNext = hasNext && !this.state.isLevelUnlocked(level.id + 1);
      const accuracy = this.blueprint.getAccuracyPercent();
      this.ui.updateLevelComplete({
        level,
        score: this.state.score,
        best,
        timeRemaining: this.state.timeRemaining,
        peakPressure: this.state.peakPressure,
        accuracy,
        unlockedNext,
        hasNext,
      });
      this.state.markLevelComplete();
    }

    _triggerGameOver(reason = "pressure") {
      this.audio.stopBGM();
      this.audio.playGameOver();
      const best = this._persistScores();

      this.ui.updateGameOver({
        score: this.state.score,
        best,
        sector: this.state.sector,
        stabilized: this.state.stabilizedCount,
        reason,
        accuracy: this.blueprint.getAccuracyPercent(),
      });
      this.state.markGameOver(reason);
    }

    _getDecayStatus() {
      let maxDanger = 0;
      for (let i = 0; i < this.isotopes.length; i += 1) {
        const d = this.isotopes[i].getDangerRatio();
        if (d > maxDanger) maxDanger = d;
      }
      if (maxDanger >= 0.72) return "CRITICAL";
      if (maxDanger >= 0.4) return "ACTIVE";
      return "STABLE";
    }

    _syncHUD() {
      this.ui.updateHUD({
        score: this.state.score,
        sector: this.state.sector,
        stabilized: this.blueprint.completedCount,
        target: this.blueprint.segments.length,
        timeRemaining: this.state.timeRemaining,
        pressure: this.state.pressure,
        pulseCharge: this.player.getPulseChargeRatio(),
        decayStatus: this._getDecayStatus(),
      });
    }

    update(dt) {
      const bounds = { width: this.renderer.width, height: this.renderer.height };
      this.shake = Math.max(0, this.shake - dt * 3.2);

      if (this.state.mode === ns.STATES.PAUSED) {
        return;
      }

      this.particles.update(dt, bounds.width, bounds.height);

      if (this.state.mode !== ns.STATES.PLAYING) {
        const cx = this.renderer.width * 0.5 + Math.cos(this.renderer.time * 0.8) * 110;
        const cy = this.renderer.height * 0.5 + Math.sin(this.renderer.time * 1.1) * 70;
        this.pantograph.update(dt, cx, cy);
        for (let i = 0; i < this.isotopes.length; i += 1) {
          const node = this.isotopes[i];
          node.update(dt, bounds);
          if (node.lifetime <= 0.6) node.lifetime = node.maxLifetime;
        }
        this._updateTelemetry(dt);
        return;
      }

      const level = this.state.getCurrentLevel();

      // Advance level countdown timer & ambient pressure buildup
      const remaining = this.state.tickTimers(dt);
      const activeFactor = this.isotopes.length * 0.14;
      this.state.adjustPressure((level.pressureRate + activeFactor) * dt);

      if (this.state.pressure >= 100) {
        this._syncHUD();
        this._triggerGameOver("pressure");
        return;
      }
      if (remaining <= 0) {
        this._syncHUD();
        this._triggerGameOver("timeout");
        return;
      }

      this.player.update(dt, this.input, bounds, this.particles);
      this.pantograph.update(dt, this.player.x, this.player.y, bounds);
      this.ringObstacles.update(dt, bounds.width, bounds.height, this.particles);

      const moveSpeed = Math.hypot(this.player.vx, this.player.vy);
      this.audio.playPantographMove(dt, moveSpeed);
      this.audio.playPressureWarning(dt, this.state.pressure);

      // Ring obstacle collision blocks tracking route and increases pressure
      const hitOb = this.ringObstacles.checkCollision(
        this.pantograph.draw.x,
        this.pantograph.draw.y,
        10
      );
      if (hitOb) {
        this._addPressure(level.id === 1 ? 8 : 14, hitOb.x, hitOb.y);
        this.ui.showNotification("RING COLLISION · PRESSURE SPIKE", "danger", 1600);
        if (this.state.mode !== ns.STATES.PLAYING) return;
      }

      const bpResult = this.blueprint.update(this.pantograph.draw.x, this.pantograph.draw.y);
      const isMoving = Math.hypot(this.player.vx, this.player.vy) > 20;
      if (bpResult.onTrack && isMoving) {
        this.state.adjustPressure(2.6 * dt);
        this.audio.playTracing(dt, this.blueprint.getAccuracyPercent());
      } else if (!bpResult.onTrack && isMoving) {
        this.state.adjustPressure(4.2 * dt);
      } else if (!isMoving) {
        // Passive cooling / recovery when holding steady
        this.state.adjustPressure(-2.2 * dt);
      }

      if (bpResult.justCompletedSegment) {
        const acc = this.blueprint.getAccuracyPercent();
        const segPts = Math.round(75 * level.scoreMult * (0.5 + acc / 200));
        this.state.addScore(segPts);
        this.state.adjustPressure(-10);
        this.audio.playStabilize(1);
        this.particles.spawnBurst(this.pantograph.draw.x, this.pantograph.draw.y, ns.CONFIG.palette.amber, 12, 60, 180);
        this.particles.spawnPopup(
          this.pantograph.draw.x,
          this.pantograph.draw.y - 12,
          `+${segPts} (${acc}%)`,
          ns.CONFIG.palette.amber
        );
        this.ui.showNotification(`SEGMENT COMPLETE · ${acc}% ACC`, "success", 1500);
      }
      if (bpResult.patternComplete) {
        const acc = this.blueprint.getAccuracyPercent();
        const bonus = Math.round(250 * level.scoreMult * (acc / 100));
        this.state.addScore(bonus);
        this._syncHUD();
        this._triggerLevelComplete();
        return;
      }

      if (this.input.consumePulse() && this.player.triggerPulse()) {
        this.audio.playPulse();
        this.particles.spawnBurst(this.player.x, this.player.y, ns.CONFIG.palette.cyan, 10, 90, 210);
      }

      const cfg = ns.CONFIG.isotope;
      const progressed = Math.max(0, this.state.sector - level.id);
      const interval = Math.max(
        level.minSpawnInterval,
        level.spawnInterval - progressed * 0.1
      );
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = interval;
        this._spawnIsotope();
      }

      const pulseActive = this.player.pulseActiveTimer > 0;
      const pulseRadius = this.player.getPulseCurrentRadius();
      let combo = 0;

      for (let i = this.isotopes.length - 1; i >= 0; i -= 1) {
        const node = this.isotopes[i];
        node.update(dt, bounds, this.particles);

        if (pulseActive) {
          const dPulse = dist(node.x, node.y, this.player.pulseOriginX, this.player.pulseOriginY);
          if (dPulse <= pulseRadius + node.radius * 0.8) {
            combo += 1;
            const bonus = node.isVolatile ? 1.5 : 1;
            const energyBonus = Math.round(node.energy * 50);
            const gained = Math.round(
              cfg.stabilizePoints * level.scoreMult * bonus * (1 + (combo - 1) * 0.25)
            ) + energyBonus;
            this.state.addScore(gained);
            this.state.stabilizedCount += 1;
            this.state.adjustPressure(-6.5);
            this.particles.spawnBurst(node.x, node.y, ns.CONFIG.palette.green, 16, 70, 210);
            this.particles.spawnPopup(node.x, node.y - 8, `+${gained}`, ns.CONFIG.palette.green);
            this.audio.playStabilize(combo);
            this.isotopes.splice(i, 1);

            if (
              this.state.selectedLevelId !== 1 &&
              this.state.stabilizedCount >= this.state.targetStabilized
            ) {
              this._syncHUD();
              this._triggerLevelComplete();
              return;
            }
            continue;
          }
        }

        const dPlayer = dist(node.x, node.y, this.player.x, this.player.y);
        if (dPlayer <= node.radius * 0.85 + this.player.radius && this.player.invulnTimer <= 0) {
          this.player.invulnTimer = ns.CONFIG.player.invulnTime;
          this._addPressure(cfg.hitDamage, node.x, node.y);
          this.isotopes.splice(i, 1);
          if (this.state.mode !== ns.STATES.PLAYING) return;
          continue;
        }

        if (node.lifetime <= 0) {
          this._addPressure(cfg.decayDamage, node.x, node.y);
          this.isotopes.splice(i, 1);
          if (this.state.mode !== ns.STATES.PLAYING) return;
        }
      }

      this._syncHUD();
      this._updateTutorialBanner();
      this._updateTelemetry(dt);
    }

    _updateTutorialBanner() {
      if (this.state.selectedLevelId !== 1 || this.state.mode !== ns.STATES.PLAYING) {
        this.ui.setTutorialHint(false);
        return;
      }
      if (this.blueprint.completedCount === 0) {
        this.ui.setTutorialHint(
          true,
          "STEP 1/3 · ALIGNMENT",
          "Move with Mouse, WASD, or Arrows. Notice the green Miniature Pointer & amber Giant Pointer move together."
        );
      } else if (this.state.stabilizedCount === 0) {
        this.ui.setTutorialHint(
          true,
          "STEP 2/3 · DECAY & PULSE",
          "Press SPACE or Click near a drifting Isotope to stabilize it before its decay ring expires."
        );
      } else {
        this.ui.setTutorialHint(
          true,
          "STEP 3/3 · COMPLETE",
          "Trace the remaining Blueprint Path or stabilize isotopes while keeping Pressure below 100%."
        );
      }
    }

    _updateTelemetry(dt) {
      if (!this.debugVisible) return;
      this.telemetryTimer += dt;
      if (this.telemetryTimer < 0.12) return;
      this.telemetryTimer = 0;

      this.ui.updateTelemetry({
        fps: this.loop.fps,
        dtMs: this.loop.frameTimeMs,
        entities: this.isotopes.length + 1,
        particles: this.particles.count,
        dpr: this.renderer.dpr,
        width: this.renderer.width,
        height: this.renderer.height,
      });
    }

    render() {
      this.renderer.render(
        {
          state: this.state.mode,
          level: this.state.getCurrentLevel(),
          pressure: this.state.pressure,
          player: this.player,
          pantograph: this.pantograph,
          blueprint: this.blueprint,
          ringObstacles: this.ringObstacles,
          isotopes: this.isotopes,
          particles: this.particles,
          input: this.input,
          shake: this.shake,
        },
        this.state.mode === ns.STATES.PAUSED ? 0 : ns.CONFIG.fixedStep
      );
    }
  }

  ns.Game = Game;
})(window.Isotope);
