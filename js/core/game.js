window.Isotope = window.Isotope || {};

(function (ns) {
  "use strict";

  const { clamp, rand, dist, loadBestScore, saveBestScore } = ns.utils;

  class Game {
    constructor() {
      this.canvas = document.getElementById("game-canvas");
      this.frameEl = document.getElementById("canvas-frame");

      this.renderer = new ns.Renderer(this.canvas);
      this.audio = new ns.AudioEngine();
      this.input = new ns.InputManager(this.canvas);
      this.particles = new ns.ParticleSystem();
      this.player = new ns.PlayerProbe(0, 0);

      this.state = ns.STATES.MENU;
      this.debugVisible = false;
      this.isotopes = [];

      this.score = 0;
      this.bestScore = loadBestScore();
      this.sector = 1;
      this.stabilizedCount = 0;
      this.integrity = 100;
      this.spawnTimer = 0.8;
      this.shake = 0;
      this.telemetryTimer = 0;

      this.ui = new ns.UIController({
        onStart: () => this.startGame(),
        onResume: () => this.resumeGame(),
        onRestart: () => this.startGame(),
        onMenu: () => this.returnToMenu(),
        onPauseToggle: () => this.togglePause(),
        onAudioToggle: () => this.toggleAudio(),
        onDebugToggle: () => this.toggleDebug(),
      });

      this.input.bindTouchControls(
        this.ui.els.touchStickZone,
        this.ui.els.touchStickKnob,
        this.ui.els.btnTouchPulse
      );

      this.input.onPauseToggle = () => this.togglePause();
      this.input.onAudioToggle = () => this.toggleAudio();
      this.input.onDebugToggle = () => this.toggleDebug();
      this.input.onUserGesture = () => this.audio.unlock();

      this.loop = new ns.GameLoop({
        fixedStep: ns.CONFIG.fixedStep,
        maxDelta: ns.CONFIG.maxFrameDelta,
        update: (dt) => this.update(dt),
        render: () => this.render(),
      });

      this._handleResize = this._handleResize.bind(this);
      window.addEventListener("resize", this._handleResize);
      this._handleResize();

      this.particles.initAmbient(
        this.renderer.width,
        this.renderer.height,
        ns.CONFIG.ambientDustCount
      );
      this._seedAttractIsotopes();
      this.ui.setState(this.state);
      this.ui.setAudioEnabled(this.audio.enabled);
      this.ui.setDebugVisible(this.debugVisible);

      this.loop.start();
    }

    _handleResize() {
      const rect = this.frameEl.getBoundingClientRect();
      this.renderer.resize(rect.width, rect.height);
      if (this.state === ns.STATES.MENU) {
        this.player.reset(this.renderer.width * 0.5, this.renderer.height * 0.5);
      } else {
        this.player.x = clamp(this.player.x, 28, this.renderer.width - 28);
        this.player.y = clamp(this.player.y, 28, this.renderer.height - 28);
      }
      if (this.state === ns.STATES.PLAYING) {
        this.ui.setState(this.state);
      }
    }

    _seedAttractIsotopes() {
      this.isotopes = [];
      for (let i = 0; i < 6; i += 1) {
        const node = new ns.IsotopeNode(
          rand(60, Math.max(120, this.renderer.width - 60)),
          rand(60, Math.max(120, this.renderer.height - 60)),
          1,
          false
        );
        node.lifetime = rand(4, 10);
        this.isotopes.push(node);
      }
    }

    startGame() {
      this.audio.unlock();
      this.audio.playStart();

      this.state = ns.STATES.PLAYING;
      this.score = 0;
      this.sector = 1;
      this.stabilizedCount = 0;
      this.integrity = 100;
      this.spawnTimer = 0.65;
      this.shake = 0;
      this.isotopes = [];
      this.particles.reset();
      this.input.clearActions();

      this.player.reset(this.renderer.width * 0.5, this.renderer.height * 0.5);

      for (let i = 0; i < 3; i += 1) {
        this._spawnIsotope();
      }

      this.ui.setState(this.state);
      this._syncHUD();
    }

    resumeGame() {
      if (this.state !== ns.STATES.PAUSED) return;
      this.state = ns.STATES.PLAYING;
      this.input.clearActions();
      this.ui.setState(this.state);
    }

    togglePause() {
      if (this.state === ns.STATES.PLAYING) {
        this.state = ns.STATES.PAUSED;
        this.ui.setState(this.state);
      } else if (this.state === ns.STATES.PAUSED) {
        this.resumeGame();
      }
    }

    returnToMenu() {
      this.state = ns.STATES.MENU;
      this.particles.reset();
      this.input.clearActions();
      this._seedAttractIsotopes();
      this.ui.setState(this.state);
    }

    toggleAudio() {
      this.audio.unlock();
      const enabled = this.audio.toggle();
      this.ui.setAudioEnabled(enabled);
    }

    toggleDebug() {
      this.debugVisible = !this.debugVisible;
      this.ui.setDebugVisible(this.debugVisible);
    }

    _spawnIsotope() {
      const cfg = ns.CONFIG.isotope;
      const maxActive = cfg.maxActiveBase + Math.floor(this.sector * 1.4);
      if (this.isotopes.length >= maxActive) return;

      const margin = 44;
      let x = rand(margin, Math.max(margin + 10, this.renderer.width - margin));
      let y = rand(margin, Math.max(margin + 10, this.renderer.height - margin));

      // Keep spawn safely away from player probe
      for (let tries = 0; tries < 6; tries += 1) {
        if (dist(x, y, this.player.x, this.player.y) > 150) break;
        x = rand(margin, Math.max(margin + 10, this.renderer.width - margin));
        y = rand(margin, Math.max(margin + 10, this.renderer.height - margin));
      }

      const volatileChance = clamp((this.sector - 1) * 0.08, 0, 0.36);
      const isVolatile = Math.random() < volatileChance;
      this.isotopes.push(new ns.IsotopeNode(x, y, this.sector, isVolatile));
    }

    _applyDamage(amount, x, y) {
      this.integrity = Math.max(0, this.integrity - amount);
      this.shake = Math.min(1.2, this.shake + 0.65);
      this.audio.playDamage();
      this.particles.spawnBurst(x, y, ns.CONFIG.palette.danger, 18, 80, 240);
      this.particles.spawnPopup(x, y - 10, `-${amount}%`, ns.CONFIG.palette.danger);

      if (this.integrity <= 0) {
        this._triggerGameOver();
      }
    }

    _triggerGameOver() {
      this.state = ns.STATES.GAME_OVER;
      this.audio.playGameOver();

      if (this.score > this.bestScore) {
        this.bestScore = Math.floor(this.score);
        saveBestScore(this.bestScore);
      }

      this.ui.updateGameOver({
        score: this.score,
        best: this.bestScore,
        sector: this.sector,
        stabilized: this.stabilizedCount,
      });
      this.ui.setState(this.state);
    }

    _syncHUD() {
      this.ui.updateHUD({
        score: this.score,
        sector: this.sector,
        integrity: this.integrity,
        pulseCharge: this.player.getPulseChargeRatio(),
      });
    }

    update(dt) {
      const bounds = { width: this.renderer.width, height: this.renderer.height };
      this.shake = Math.max(0, this.shake - dt * 3.2);

      if (this.state === ns.STATES.PAUSED) {
        return;
      }

      // Update ambient background + attract mode isotopes
      this.particles.update(dt, bounds.width, bounds.height);

      if (this.state === ns.STATES.MENU || this.state === ns.STATES.GAME_OVER) {
        for (let i = 0; i < this.isotopes.length; i += 1) {
          const node = this.isotopes[i];
          node.update(dt, bounds);
          if (node.lifetime <= 0.6) node.lifetime = node.maxLifetime;
        }
        this._updateTelemetry(dt);
        return;
      }

      // Active gameplay simulation
      this.player.update(dt, this.input, bounds, this.particles);

      if (this.input.consumePulse() && this.player.triggerPulse()) {
        this.audio.playPulse();
        this.particles.spawnBurst(this.player.x, this.player.y, ns.CONFIG.palette.cyan, 10, 90, 210);
      }

      // Spawner
      const cfg = ns.CONFIG.isotope;
      const interval = Math.max(
        cfg.minSpawnInterval,
        cfg.baseSpawnInterval - (this.sector - 1) * 0.14
      );
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = interval;
        this._spawnIsotope();
      }

      // Pulse collision & isotope decay
      const pulseActive = this.player.pulseActiveTimer > 0;
      const pulseRadius = this.player.getPulseCurrentRadius();
      let combo = 0;

      for (let i = this.isotopes.length - 1; i >= 0; i -= 1) {
        const node = this.isotopes[i];
        node.update(dt, bounds);

        if (pulseActive) {
          const dPulse = dist(node.x, node.y, this.player.pulseOriginX, this.player.pulseOriginY);
          if (dPulse <= pulseRadius + node.radius * 0.8) {
            combo += 1;
            const bonus = node.isVolatile ? 1.5 : 1;
            const gained = Math.round(cfg.stabilizePoints * bonus * (1 + (combo - 1) * 0.25));
            this.score += gained;
            this.stabilizedCount += 1;
            this.integrity = Math.min(100, this.integrity + 1.5);
            this.particles.spawnBurst(node.x, node.y, ns.CONFIG.palette.green, 16, 70, 210);
            this.particles.spawnPopup(node.x, node.y - 8, `+${gained}`, ns.CONFIG.palette.green);
            this.audio.playStabilize(combo);
            this.isotopes.splice(i, 1);

            const nextSector = 1 + Math.floor(this.stabilizedCount / 10);
            if (nextSector > this.sector) {
              this.sector = nextSector;
              this.audio.playSectorUp();
              this.particles.spawnPopup(
                this.player.x,
                this.player.y - 34,
                `SECTOR ${String(this.sector).padStart(2, "0")}`,
                ns.CONFIG.palette.cyan
              );
            }
            continue;
          }
        }

        // Direct collision with unstable node
        const dPlayer = dist(node.x, node.y, this.player.x, this.player.y);
        if (dPlayer <= node.radius * 0.85 + this.player.radius && this.player.invulnTimer <= 0) {
          this.player.invulnTimer = ns.CONFIG.player.invulnTime;
          this._applyDamage(cfg.hitDamage, node.x, node.y);
          this.isotopes.splice(i, 1);
          continue;
        }

        // Decay timer expired
        if (node.lifetime <= 0) {
          this._applyDamage(cfg.decayDamage, node.x, node.y);
          this.isotopes.splice(i, 1);
        }
      }

      this._syncHUD();
      this._updateTelemetry(dt);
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
          state: this.state,
          player: this.player,
          isotopes: this.isotopes,
          particles: this.particles,
          input: this.input,
          shake: this.shake,
        },
        this.state === ns.STATES.PAUSED ? 0 : ns.CONFIG.fixedStep
      );
    }
  }

  ns.Game = Game;
})(window.Isotope);
