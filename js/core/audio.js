window.Isotope = window.Isotope || {};

(function (ns) {
  "use strict";

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.enabled = ns.utils.loadSoundEnabled();
      this._bgmTimer = null;
      this._bgmStep = 0;
      this._moveSoundTimer = 0;
      this._traceSoundTimer = 0;
      this._warnSoundTimer = 0;
    }

    unlock() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }

    setEnabled(enabled) {
      this.enabled = Boolean(enabled);
      return this.enabled;
    }

    toggle() {
      this.enabled = !this.enabled;
      ns.utils.saveSoundEnabled(this.enabled);
      if (!this.enabled) {
        this.stopBGM();
      }
      return this.enabled;
    }

    startBGM() {
      if (this._bgmTimer) return;
      const notes = [110, 130.81, 146.83, 130.81, 98, 130.81, 164.81, 146.83];
      this._bgmTimer = window.setInterval(() => {
        if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
        const freq = notes[this._bgmStep % notes.length];
        this._bgmStep += 1;
        this.playTone({ freq, endFreq: freq * 0.99, duration: 0.32, type: "triangle", gain: 0.025 });
        if (this._bgmStep % 2 === 0) {
          this.playTone({ freq: freq * 2, endFreq: freq * 2, duration: 0.16, type: "sine", gain: 0.015 });
        }
      }, 360);
    }

    stopBGM() {
      if (this._bgmTimer) {
        window.clearInterval(this._bgmTimer);
        this._bgmTimer = null;
      }
    }

    playPantographMove(dt, speed) {
      if (speed < 40) return;
      this._moveSoundTimer -= dt;
      if (this._moveSoundTimer > 0) return;
      this._moveSoundTimer = 0.14;
      const freq = 140 + Math.min(220, speed * 0.45);
      this.playTone({ freq, endFreq: freq + 18, duration: 0.055, type: "sine", gain: 0.018 });
    }

    playTracing(dt, accuracyPct) {
      this._traceSoundTimer -= dt;
      if (this._traceSoundTimer > 0) return;
      this._traceSoundTimer = 0.12;
      const freq = 420 + accuracyPct * 3.2;
      this.playTone({ freq, endFreq: freq + 40, duration: 0.06, type: "triangle", gain: 0.022 });
    }

    playPressureWarning(dt, pressure) {
      if (pressure < 70) return;
      this._warnSoundTimer -= dt;
      if (this._warnSoundTimer > 0) return;
      this._warnSoundTimer = pressure >= 85 ? 0.32 : 0.65;
      this.playTone({ freq: pressure >= 85 ? 880 : 620, endFreq: 480, duration: 0.1, type: "square", gain: 0.03 });
    }

    playVictory() {
      const chord = [440, 554.37, 659.25, 880];
      chord.forEach((freq, idx) => {
        window.setTimeout(() => {
          this.playTone({ freq, endFreq: freq * 1.02, duration: 0.28, type: "triangle", gain: 0.07 });
        }, idx * 100);
      });
    }

    playTone({ freq = 440, endFreq = null, duration = 0.14, type = "sine", gain = 0.08 }) {
      if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const vol = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }

      vol.gain.setValueAtTime(0.0001, now);
      vol.gain.linearRampToValueAtTime(gain, now + 0.012);
      vol.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(vol);
      vol.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playStart() {
      this.playTone({ freq: 260, endFreq: 520, duration: 0.18, type: "triangle", gain: 0.09 });
      window.setTimeout(() => {
        this.playTone({ freq: 520, endFreq: 780, duration: 0.22, type: "sine", gain: 0.07 });
      }, 90);
    }

    playPulse() {
      this.playTone({ freq: 520, endFreq: 160, duration: 0.22, type: "triangle", gain: 0.09 });
      this.playTone({ freq: 1040, endFreq: 380, duration: 0.14, type: "sine", gain: 0.04 });
    }

    playStabilize(combo = 1) {
      const boost = Math.min(combo, 6) * 55;
      this.playTone({ freq: 560 + boost, endFreq: 880 + boost, duration: 0.14, type: "sine", gain: 0.08 });
    }

    playDamage() {
      this.playTone({ freq: 190, endFreq: 58, duration: 0.26, type: "sawtooth", gain: 0.09 });
    }

    playSectorUp() {
      this.playTone({ freq: 440, endFreq: 660, duration: 0.12, type: "triangle", gain: 0.07 });
      window.setTimeout(() => {
        this.playTone({ freq: 660, endFreq: 990, duration: 0.2, type: "triangle", gain: 0.07 });
      }, 100);
    }

    playGameOver() {
      this.playTone({ freq: 280, endFreq: 70, duration: 0.48, type: "sawtooth", gain: 0.1 });
    }
  }

  ns.AudioEngine = AudioEngine;
})(window.Isotope);
