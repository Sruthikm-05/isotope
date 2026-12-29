window.Isotope = window.Isotope || {};

(function (ns) {
  "use strict";

  const { formatScore, formatSector, formatTimer, isTouchDevice } = ns.utils;

  class UIController {
    constructor(handlers) {
      this.handlers = handlers;
      this.els = {
        hud: document.getElementById("hud"),
        hudScore: document.getElementById("hud-score"),
        hudSector: document.getElementById("hud-sector"),
        hudProgress: document.getElementById("hud-progress"),
        hudTraceBar: document.getElementById("hud-trace-bar"),
        hudDecay: document.getElementById("hud-decay"),
        hudTimer: document.getElementById("hud-timer"),
        hudNotification: document.getElementById("hud-notification"),
        hudNotifText: document.getElementById("hud-notif-text"),
        hudPressureText: document.getElementById("hud-pressure-text"),
        hudPressureBar: document.getElementById("hud-pressure-bar"),
        hudPressureBarWrap: document.getElementById("hud-pressure-bar-wrap"),
        hudPulseText: document.getElementById("hud-pulse-text"),
        hudPulseBar: document.getElementById("hud-pulse-bar"),

        btnRestartHud: document.getElementById("btn-restart-hud"),
        btnAudio: document.getElementById("btn-audio"),
        audioGlyph: document.getElementById("audio-glyph"),
        btnFullscreenHud: document.getElementById("btn-fullscreen-hud"),
        fsHudGlyph: document.getElementById("fs-hud-glyph"),
        btnDebug: document.getElementById("btn-debug"),
        btnPause: document.getElementById("btn-pause"),

        debugPanel: document.getElementById("debug-panel"),
        dbgFps: document.getElementById("dbg-fps"),
        dbgDt: document.getElementById("dbg-dt"),
        dbgEntities: document.getElementById("dbg-entities"),
        dbgParticles: document.getElementById("dbg-particles"),
        dbgDpr: document.getElementById("dbg-dpr"),
        dbgView: document.getElementById("dbg-view"),

        overlayMenu: document.getElementById("overlay-menu"),
        overlayLevels: document.getElementById("overlay-levels"),
        overlayPause: document.getElementById("overlay-pause"),
        overlayLevelComplete: document.getElementById("overlay-level-complete"),
        overlayGameOver: document.getElementById("overlay-gameover"),

        menuLevelBadge: document.getElementById("menu-level-badge"),
        menuSelectedLevel: document.getElementById("menu-selected-level"),
        btnMenuAudio: document.getElementById("btn-menu-audio"),
        menuAudioLabel: document.getElementById("menu-audio-label"),
        btnMenuFullscreen: document.getElementById("btn-menu-fullscreen"),
        menuFsLabel: document.getElementById("menu-fs-label"),

        levelGrid: document.getElementById("level-grid"),
        levelsSelectedName: document.getElementById("levels-selected-name"),
        btnLevelsBack: document.getElementById("btn-levels-back"),
        btnLevelsLaunch: document.getElementById("btn-levels-launch"),

        completeSubtitle: document.getElementById("complete-subtitle"),
        completeScore: document.getElementById("complete-score"),
        completeTime: document.getElementById("complete-time"),
        completePressure: document.getElementById("complete-pressure"),
        completeBest: document.getElementById("complete-best"),
        btnNextLevel: document.getElementById("btn-next-level"),
        btnReplayLevel: document.getElementById("btn-replay-level"),
        btnLevelsComplete: document.getElementById("btn-levels-complete"),
        btnMenuComplete: document.getElementById("btn-menu-complete"),

        gameoverReason: document.getElementById("gameover-reason"),
        finalScore: document.getElementById("final-score"),
        finalBest: document.getElementById("final-best"),
        finalSector: document.getElementById("final-sector"),
        finalStabilized: document.getElementById("final-stabilized"),

        btnStart: document.getElementById("btn-start"),
        btnLevels: document.getElementById("btn-levels"),
        btnResume: document.getElementById("btn-resume"),
        btnRestartPause: document.getElementById("btn-restart-pause"),
        btnMenuPause: document.getElementById("btn-menu-pause"),
        btnRestart: document.getElementById("btn-restart"),
        btnMenuOver: document.getElementById("btn-menu-over"),

        touchControls: document.getElementById("touch-controls"),
        touchStickZone: document.getElementById("touch-stick-zone"),
        touchStickKnob: document.getElementById("touch-stick-knob"),
        btnTouchPulse: document.getElementById("btn-touch-pulse"),
        tutorialBanner: document.getElementById("tutorial-banner"),
        tutorialStepTag: document.getElementById("tutorial-step-tag"),
        tutorialStepText: document.getElementById("tutorial-step-text"),
      };

      this._bindButtons(handlers);
    }

    _bindButtons(handlers) {
      this.els.btnStart.addEventListener("click", handlers.onStart);
      this.els.btnLevels.addEventListener("click", handlers.onOpenLevels);
      this.els.btnLevelsBack.addEventListener("click", handlers.onMenu);
      this.els.btnLevelsLaunch.addEventListener("click", handlers.onStart);

      this.els.btnResume.addEventListener("click", handlers.onResume);
      this.els.btnRestartHud.addEventListener("click", handlers.onRestart);
      this.els.btnRestartPause.addEventListener("click", handlers.onRestart);
      this.els.btnMenuPause.addEventListener("click", handlers.onMenu);
      this.els.btnNextLevel.addEventListener("click", handlers.onNextLevel);
      this.els.btnReplayLevel.addEventListener("click", handlers.onRestart);
      this.els.btnLevelsComplete.addEventListener("click", handlers.onOpenLevels);
      this.els.btnMenuComplete.addEventListener("click", handlers.onMenu);
      this.els.btnRestart.addEventListener("click", handlers.onRestart);
      this.els.btnMenuOver.addEventListener("click", handlers.onMenu);

      this.els.btnPause.addEventListener("click", handlers.onPauseToggle);
      this.els.btnAudio.addEventListener("click", handlers.onAudioToggle);
      this.els.btnMenuAudio.addEventListener("click", handlers.onAudioToggle);
      this.els.btnFullscreenHud.addEventListener("click", handlers.onFullscreenToggle);
      this.els.btnMenuFullscreen.addEventListener("click", handlers.onFullscreenToggle);
      this.els.btnDebug.addEventListener("click", handlers.onDebugToggle);
    }

    setState(state) {
      const S = ns.STATES;
      this.els.overlayMenu.classList.toggle("hidden", state !== S.MENU);
      this.els.overlayLevels.classList.toggle("hidden", state !== S.LEVELS);
      this.els.overlayPause.classList.toggle("hidden", state !== S.PAUSED);
      this.els.overlayLevelComplete.classList.toggle("hidden", state !== S.LEVEL_COMPLETE);
      this.els.overlayGameOver.classList.toggle("hidden", state !== S.GAME_OVER);
      this.els.hud.classList.toggle("hidden", state === S.MENU || state === S.LEVELS);

      const showTouch = state === S.PLAYING && (isTouchDevice() || window.innerWidth <= 768);
      this.els.touchControls.classList.toggle("hidden", !showTouch);
      this.els.touchControls.setAttribute("aria-hidden", String(!showTouch));
    }

    renderLevels(levels, selectedId, levelBests, unlockedSet = new Set([1])) {
      const grid = this.els.levelGrid;
      grid.innerHTML = "";

      for (let i = 0; i < levels.length; i += 1) {
        const lvl = levels[i];
        const isUnlocked = unlockedSet.has(lvl.id);
        const isSelected = lvl.id === selectedId && isUnlocked;
        const best = Number(levelBests[lvl.id] || 0);

        const card = document.createElement("button");
        card.type = "button";
        card.className = `level-card${isSelected ? " selected" : ""}${isUnlocked ? "" : " locked"}`;
        card.style.setProperty("--card-accent", lvl.accent);
        card.setAttribute("role", "option");
        card.setAttribute("aria-selected", String(isSelected));
        card.setAttribute("aria-disabled", String(!isUnlocked));

        let pips = "";
        for (let p = 1; p <= 5; p += 1) {
          pips += `<span class="diff-pip${p <= lvl.difficulty ? " active" : ""}"></span>`;
        }

        const statusTag = !isUnlocked
          ? '<span class="level-locked-tag">LOCKED</span>'
          : isSelected
            ? '<span class="level-selected-tag">SELECTED</span>'
            : '<span class="level-unlocked-tag">UNLOCKED</span>';

        card.innerHTML = `
          <div class="level-card-top">
            <span class="level-code">LEVEL ${lvl.code}</span>
            ${statusTag}
          </div>
          <div class="level-name">${lvl.name}</div>
          <div class="level-desc">${lvl.subtitle}</div>
          <div class="level-diff" aria-label="Difficulty ${lvl.difficulty} of 5">${pips}</div>
          <div class="level-meta">
            <span>MULT <strong>${lvl.scoreMult.toFixed(2)}×</strong></span>
            <span>BEST <strong>${formatScore(best)}</strong></span>
          </div>
        `;

        if (isUnlocked) {
          card.addEventListener("click", () => {
            this.handlers.onSelectLevel(lvl.id);
          });
          card.addEventListener("dblclick", () => {
            this.handlers.onSelectLevel(lvl.id);
            this.handlers.onStart();
          });
        }

        grid.appendChild(card);
      }

      const activeLevel = levels.find((l) => l.id === selectedId) || levels[0];
      this.updateSelectedLevel(activeLevel);
    }

    updateSelectedLevel(level) {
      if (!level) return;
      const label = `${level.code} // ${level.name}`;
      this.els.menuLevelBadge.textContent = label;
      this.els.menuSelectedLevel.style.setProperty("--accent-level", level.accent);
      this.els.levelsSelectedName.textContent = label;
      this.els.levelsSelectedName.style.color = level.accent;
    }

    updateHUD({ score, sector, stabilized, target, timeRemaining, pressure, pulseCharge, decayStatus = "STABLE" }) {
      this.els.hudScore.textContent = formatScore(score);
      this.els.hudSector.textContent = formatSector(sector);
      this.els.hudProgress.textContent = `${stabilized}/${target}`;
      const tracePct = target > 0 ? Math.min(100, Math.round((stabilized / target) * 100)) : 0;
      this.els.hudTraceBar.style.width = `${tracePct}%`;

      this.els.hudDecay.textContent = decayStatus;
      this.els.hudDecay.classList.toggle("accent-green", decayStatus === "STABLE");
      this.els.hudDecay.classList.toggle("accent-amber", decayStatus === "ACTIVE");
      this.els.hudDecay.classList.toggle("accent-danger", decayStatus === "CRITICAL");

      this.els.hudTimer.textContent = formatTimer(timeRemaining);
      this.els.hudTimer.classList.toggle("timer-warn", timeRemaining <= 20 && timeRemaining > 10);
      this.els.hudTimer.classList.toggle("timer-critical", timeRemaining <= 10);

      const pct = Math.max(0, Math.min(100, Math.round(pressure)));
      this.els.hudPressureText.textContent = `${pct}%`;
      this.els.hudPressureBar.style.width = `${pct}%`;
      this.els.hudPressureBarWrap.setAttribute("aria-valuenow", String(pct));
      this.els.hudPressureBar.classList.toggle("warn", pct >= 55 && pct < 80);
      this.els.hudPressureBar.classList.toggle("critical", pct >= 80);

      const chargePct = Math.round(pulseCharge * 100);
      this.els.hudPulseBar.style.width = `${chargePct}%`;
      this.els.hudPulseText.textContent = chargePct >= 100 ? "RDY" : `${chargePct}%`;
    }

    updateLevelComplete({ level, score, best, timeRemaining, peakPressure, accuracy, unlockedNext, hasNext }) {
      const accText = typeof accuracy === "number" ? ` · Accuracy: ${accuracy}%` : "";
      const unlockText = unlockedNext ? " · Level 2: High Pressure Final UNLOCKED!" : "";
      this.els.completeSubtitle.textContent = `Sector ${level.code} // ${level.name} stabilized${accText}.${unlockText}`;
      this.els.completeScore.textContent = formatScore(score);
      this.els.completeTime.textContent = formatTimer(timeRemaining);
      this.els.completePressure.textContent = `${Math.round(peakPressure)}%`;
      this.els.completeBest.textContent = formatScore(best);
      this.els.btnNextLevel.textContent = hasNext ? "NEXT LEVEL" : "PLAY AGAIN";
    }

    updateGameOver({ score, best, sector, stabilized, reason = "pressure", accuracy = 0 }) {
      const reasonText =
        reason === "timeout"
          ? `Containment timer expired · Tracing accuracy: ${accuracy}%.`
          : `Chamber pressure exceeded redline limit · Tracing accuracy: ${accuracy}%.`;
      this.els.gameoverReason.textContent = reasonText;
      this.els.finalScore.textContent = formatScore(score);
      this.els.finalBest.textContent = formatScore(best);
      this.els.finalSector.textContent = formatSector(sector);
      this.els.finalStabilized.textContent = String(stabilized);
    }

    setAudioEnabled(enabled) {
      this.els.btnAudio.setAttribute("aria-pressed", String(enabled));
      this.els.audioGlyph.textContent = enabled ? "SND" : "OFF";

      this.els.btnMenuAudio.setAttribute("aria-pressed", String(enabled));
      this.els.menuAudioLabel.textContent = enabled ? "SOUND ON" : "SOUND OFF";
      const onIcon = this.els.btnMenuAudio.querySelector(".icon-sound-on");
      const offIcon = this.els.btnMenuAudio.querySelector(".icon-sound-off");
      if (onIcon && offIcon) {
        onIcon.classList.toggle("hidden", !enabled);
        offIcon.classList.toggle("hidden", enabled);
      }
    }

    setFullscreenState(isFullscreen) {
      this.els.btnMenuFullscreen.setAttribute("aria-pressed", String(isFullscreen));
      this.els.menuFsLabel.textContent = isFullscreen ? "EXIT FULL" : "FULLSCREEN";
      const enterIcon = this.els.btnMenuFullscreen.querySelector(".icon-fs-enter");
      const exitIcon = this.els.btnMenuFullscreen.querySelector(".icon-fs-exit");
      if (enterIcon && exitIcon) {
        enterIcon.classList.toggle("hidden", isFullscreen);
        exitIcon.classList.toggle("hidden", !isFullscreen);
      }

      this.els.btnFullscreenHud.setAttribute("aria-pressed", String(isFullscreen));
      this.els.fsHudGlyph.textContent = isFullscreen ? "EX" : "FS";
    }

    showNotification(text, tone = "info", durationMs = 2000) {
      const el = this.els.hudNotification;
      this.els.hudNotifText.textContent = text;
      el.className = "hud-notification";
      if (tone === "warn" || tone === "danger" || tone === "success") {
        el.classList.add(tone);
      }
      if (this._notifTimeout) window.clearTimeout(this._notifTimeout);
      this._notifTimeout = window.setTimeout(() => {
        el.classList.add("hidden");
      }, durationMs);
    }

    setTutorialHint(visible, tag = "", text = "") {
      this.els.tutorialBanner.classList.toggle("hidden", !visible);
      if (visible) {
        this.els.tutorialStepTag.textContent = tag;
        this.els.tutorialStepText.textContent = text;
      }
    }

    setDebugVisible(visible) {
      this.els.debugPanel.classList.toggle("hidden", !visible);
      this.els.btnDebug.setAttribute("aria-pressed", String(visible));
    }

    updateTelemetry({ fps, dtMs, entities, particles, dpr, width, height }) {
      this.els.dbgFps.textContent = String(Math.round(fps));
      this.els.dbgDt.textContent = `${dtMs.toFixed(1)} ms`;
      this.els.dbgEntities.textContent = String(entities);
      this.els.dbgParticles.textContent = String(particles);
      this.els.dbgDpr.textContent = dpr.toFixed(1);
      this.els.dbgView.textContent = `${width}×${height}`;
    }
  }

  ns.UIController = UIController;
})(window.Isotope);
