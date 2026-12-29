window.Isotope = window.Isotope || {};

(function (ns) {
  "use strict";

  class InputManager {
    constructor(canvas) {
      this.canvas = canvas;
      this.keys = new Set();
      this.pointer = { x: 0, y: 0, active: false, down: false, followMode: false };
      this.touchStick = { active: false, pointerId: null, originX: 0, originY: 0, x: 0, y: 0 };
      this.sensitivity = ns.CONFIG.player.sensitivity || 1.0;
      this.pulseQueued = false;
      this.onPauseToggle = null;
      this.onAudioToggle = null;
      this.onFullscreenToggle = null;
      this.onRestart = null;
      this.onDebugToggle = null;
      this.onUserGesture = null;

      this._bindEvents();
    }

    _bindEvents() {
      window.addEventListener("keydown", (e) => {
        const code = e.code;
        if (this.onUserGesture) this.onUserGesture();

        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
          e.preventDefault();
        }

        if (code === "Escape" || code === "KeyP") {
          if (!e.repeat && this.onPauseToggle) this.onPauseToggle();
          return;
        }
        if (code === "KeyM") {
          if (!e.repeat && this.onAudioToggle) this.onAudioToggle();
          return;
        }
        if (code === "KeyF") {
          if (!e.repeat && this.onFullscreenToggle) this.onFullscreenToggle();
          return;
        }
        if (code === "KeyR") {
          if (!e.repeat && this.onRestart) this.onRestart();
          return;
        }
        if (code === "F3") {
          e.preventDefault();
          if (!e.repeat && this.onDebugToggle) this.onDebugToggle();
          return;
        }
        if (code === "BracketLeft") {
          this.setSensitivity(this.sensitivity - 0.15);
          return;
        }
        if (code === "BracketRight") {
          this.setSensitivity(this.sensitivity + 0.15);
          return;
        }
        if (code === "Space" && !e.repeat) {
          this.pulseQueued = true;
        }

        if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(code)) {
          this.pointer.followMode = false;
        }

        this.keys.add(code);
      });

      window.addEventListener("keyup", (e) => {
        this.keys.delete(e.code);
      });

      window.addEventListener("blur", () => {
        this.keys.clear();
        this.resetTouchStick();
      });

      this.canvas.addEventListener("pointermove", (e) => {
        const rect = this.canvas.getBoundingClientRect();
        this.pointer.x = e.clientX - rect.left;
        this.pointer.y = e.clientY - rect.top;
        this.pointer.active = true;
        if (e.pointerType === "mouse" || this.pointer.down) {
          this.pointer.followMode = true;
        }
      });

      this.canvas.addEventListener("pointerdown", (e) => {
        if (this.onUserGesture) this.onUserGesture();
        const rect = this.canvas.getBoundingClientRect();
        this.pointer.x = e.clientX - rect.left;
        this.pointer.y = e.clientY - rect.top;
        this.pointer.active = true;
        this.pointer.down = true;
        if (e.pointerType === "mouse") {
          this.pointer.followMode = true;
        }
        if (e.button === 0) {
          this.pulseQueued = true;
        }
      });

      window.addEventListener("pointerup", () => {
        this.pointer.down = false;
      });

      this.canvas.addEventListener("pointerleave", () => {
        this.pointer.active = false;
        this.pointer.followMode = false;
      });
    }

    bindTouchControls(stickZone, stickKnob, pulseBtn) {
      const maxRadius = 28;

      const updateKnob = (dx, dy) => {
        const dist = Math.hypot(dx, dy);
        const clamped = Math.min(dist, maxRadius);
        const angle = Math.atan2(dy, dx);
        const kx = Math.cos(angle) * clamped;
        const ky = Math.sin(angle) * clamped;
        stickKnob.style.transform = `translate(${kx}px, ${ky}px)`;
        this.touchStick.x = kx / maxRadius;
        this.touchStick.y = ky / maxRadius;
      };

      stickZone.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        if (this.onUserGesture) this.onUserGesture();
        const rect = stickZone.getBoundingClientRect();
        this.touchStick.active = true;
        this.touchStick.pointerId = e.pointerId;
        this.touchStick.originX = rect.left + rect.width / 2;
        this.touchStick.originY = rect.top + rect.height / 2;
        stickZone.setPointerCapture(e.pointerId);
        updateKnob(e.clientX - this.touchStick.originX, e.clientY - this.touchStick.originY);
      });

      stickZone.addEventListener("pointermove", (e) => {
        if (!this.touchStick.active || e.pointerId !== this.touchStick.pointerId) return;
        updateKnob(e.clientX - this.touchStick.originX, e.clientY - this.touchStick.originY);
      });

      const endStick = (e) => {
        if (e.pointerId !== this.touchStick.pointerId) return;
        this.resetTouchStick(stickKnob);
      };

      stickZone.addEventListener("pointerup", endStick);
      stickZone.addEventListener("pointercancel", endStick);

      pulseBtn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        if (this.onUserGesture) this.onUserGesture();
        this.pulseQueued = true;
      });

      this._stickKnobEl = stickKnob;
    }

    resetTouchStick(knobEl) {
      this.touchStick.active = false;
      this.touchStick.pointerId = null;
      this.touchStick.x = 0;
      this.touchStick.y = 0;
      const el = knobEl || this._stickKnobEl;
      if (el) el.style.transform = "translate(0px, 0px)";
    }

    setSensitivity(value) {
      this.sensitivity = ns.utils.clamp(value, 0.4, 2.2);
      return this.sensitivity;
    }

    getMoveVector() {
      let x = 0;
      let y = 0;

      if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) x -= 1;
      if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) x += 1;
      if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) y -= 1;
      if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) y += 1;

      if (this.touchStick.active) {
        x += this.touchStick.x;
        y += this.touchStick.y;
      }

      const mag = Math.hypot(x, y);
      if (mag > 1) {
        x /= mag;
        y /= mag;
      }
      return { x, y };
    }

    consumePulse() {
      if (this.pulseQueued) {
        this.pulseQueued = false;
        return true;
      }
      return false;
    }

    clearActions() {
      this.pulseQueued = false;
    }
  }

  ns.InputManager = InputManager;
})(window.Isotope);
