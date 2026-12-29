window.Isotope = window.Isotope || {};

(function (ns) {
  "use strict";

  const { formatScore, formatSector, isTouchDevice } = ns.utils;

  class UIController {
    constructor(handlers) {
      this.els = {
        hud: document.getElementById("hud"),
        hudScore: document.getElementById("hud-score"),
        hudSector: document.getElementById("hud-sector"),
        hudIntegrityText: document.getElementById("hud-integrity-text"),
        hudIntegrityBar: document.getElementById("hud-integrity-bar"),
        hudIntegrityBarWrap: document.getElementById("hud-integrity-bar-wrap"),
        hudPulseText: document.getElementById("hud-pulse-text"),
        hudPulseBar: document.getElementById("hud-pulse-bar"),

        btnAudio: document.getElementById("btn-audio"),
        audioGlyph: document.getElementById("audio-glyph"),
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
        overlayPause: document.getElementById("overlay-pause"),
        overlayGameOver: document.getElementById("overlay-gameover"),

        finalScore: document.getElementById("final-score"),
        finalBest: document.getElementById("final-best"),
        finalSector: document.getElementById("final-sector"),
        finalStabilized: document.getElementById("final-stabilized"),

        btnStart: document.getElementById("btn-start"),
        btnResume: document.getElementById("btn-resume"),
        btnRestartPause: document.getElementById("btn-restart-pause"),
        btnMenuPause: document.getElementById("btn-menu-pause"),
        btnRestart: document.getElementById("btn-restart"),
        btnMenuOver: document.getElementById("btn-menu-over"),

        touchControls: document.getElementById("touch-controls"),
        touchStickZone: document.getElementById("touch-stick-zone"),
        touchStickKnob: document.getElementById("touch-stick-knob"),
        btnTouchPulse: document.getElementById("btn-touch-pulse"),
      };

      this._bindButtons(handlers);
    }

    _bindButtons(handlers) {
      this.els.btnStart.addEventListener("click", handlers.onStart);
      this.els.btnResume.addEventListener("click", handlers.onResume);
      this.els.btnRestartPause.addEventListener("click", handlers.onRestart);
      this.els.btnMenuPause.addEventListener("click", handlers.onMenu);
      this.els.btnRestart.addEventListener("click", handlers.onRestart);
      this.els.btnMenuOver.addEventListener("click", handlers.onMenu);
      this.els.btnPause.addEventListener("click", handlers.onPauseToggle);
      this.els.btnAudio.addEventListener("click", handlers.onAudioToggle);
      this.els.btnDebug.addEventListener("click", handlers.onDebugToggle);
    }

    setState(state) {
      const S = ns.STATES;
      this.els.overlayMenu.classList.toggle("hidden", state !== S.MENU);
      this.els.overlayPause.classList.toggle("hidden", state !== S.PAUSED);
      this.els.overlayGameOver.classList.toggle("hidden", state !== S.GAME_OVER);
      this.els.hud.classList.toggle("hidden", state === S.MENU);

      const showTouch = state === S.PLAYING && (isTouchDevice() || window.innerWidth <= 768);
      this.els.touchControls.classList.toggle("hidden", !showTouch);
      this.els.touchControls.setAttribute("aria-hidden", String(!showTouch));
    }

    updateHUD({ score, sector, integrity, pulseCharge }) {
      this.els.hudScore.textContent = formatScore(score);
      this.els.hudSector.textContent = formatSector(sector);

      const pct = Math.max(0, Math.min(100, Math.round(integrity)));
      this.els.hudIntegrityText.textContent = `${pct}%`;
      this.els.hudIntegrityBar.style.width = `${pct}%`;
      this.els.hudIntegrityBarWrap.setAttribute("aria-valuenow", String(pct));
      this.els.hudIntegrityBar.classList.toggle("warn", pct <= 55 && pct > 28);
      this.els.hudIntegrityBar.classList.toggle("critical", pct <= 28);

      const chargePct = Math.round(pulseCharge * 100);
      this.els.hudPulseBar.style.width = `${chargePct}%`;
      this.els.hudPulseText.textContent = chargePct >= 100 ? "RDY" : `${chargePct}%`;
    }

    updateGameOver({ score, best, sector, stabilized }) {
      this.els.finalScore.textContent = formatScore(score);
      this.els.finalBest.textContent = formatScore(best);
      this.els.finalSector.textContent = formatSector(sector);
      this.els.finalStabilized.textContent = String(stabilized);
    }

    setAudioEnabled(enabled) {
      this.els.btnAudio.setAttribute("aria-pressed", String(enabled));
      this.els.audioGlyph.textContent = enabled ? "SND" : "OFF";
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
