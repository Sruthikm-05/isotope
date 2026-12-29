window.Isotope = window.Isotope || {};

(function (ns) {
  "use strict";

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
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
      return this.enabled;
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
