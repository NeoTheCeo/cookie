"use strict";

// On-screen controls for phones and tablets. Buttons live in the DOM overlay
// (#touchControls) and simply hold a boolean per direction, which Kid and the
// menus read alongside the keyboard and gamepad input.
//
// The same overlay carries the phone-only extras: a pause button, a sound
// toggle and the "rotate to landscape" hint. They live in the DOM so they keep
// working while the Phaser loop is paused.

PrinceJS.Touch = {
  state: {
    up: false,
    down: false,
    left: false,
    right: false,
    action: false,
    jump: false
  },

  paused: false,
  muted: false,

  _prevAny: false,

  init: function (game) {
    if (game) {
      this.game = game;
    }

    let root = document.getElementById("touchControls");
    if (!root || this.initialised) {
      return;
    }

    let isTouch =
      "ontouchstart" in window ||
      navigator.maxTouchPoints > 0 ||
      (window.matchMedia && window.matchMedia("(pointer: coarse)").matches);

    if (!isTouch) {
      return;
    }

    this.initialised = true;
    this.root = root;
    document.body.classList.add("touch-enabled");

    let buttons = root.querySelectorAll("[data-key]");
    for (let i = 0; i < buttons.length; i++) {
      let button = buttons[i];
      let key = button.getAttribute("data-key");

      let press = (event) => {
        event.preventDefault();
        this.state[key] = true;
        button.classList.add("pressed");
      };

      let release = (event) => {
        if (event) {
          event.preventDefault();
        }
        this.state[key] = false;
        button.classList.remove("pressed");
      };

      button.addEventListener("pointerdown", (event) => {
        if (button.setPointerCapture) {
          try {
            button.setPointerCapture(event.pointerId);
          } catch (e) {
            // capture is best effort
          }
        }
        press(event);
      });
      button.addEventListener("pointerup", release);
      button.addEventListener("pointercancel", release);
      button.addEventListener("pointerleave", release);
      button.addEventListener("contextmenu", (event) => event.preventDefault());
      button.addEventListener("dragstart", (event) => event.preventDefault());
    }

    this.initSystem();

    // release everything if the tab loses focus mid-press
    window.addEventListener("blur", () => this.releaseAll());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.releaseAll();
      }
    });
  },

  initSystem: function () {
    this.pauseButton = document.getElementById("touchPause");
    this.muteButton = document.getElementById("touchMute");
    this.pauseVeil = document.getElementById("pauseVeil");
    this.rotateHint = document.getElementById("rotateHint");

    if (this.pauseButton) {
      this.pauseButton.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        this.togglePause();
      });
    }

    if (this.muteButton) {
      this.muteButton.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        this.toggleMute();
      });
      let saved = null;
      try {
        saved = window.localStorage.getItem("cookie.muted");
      } catch (e) {
        // storage can be unavailable in private modes
      }
      this.toggleMute(saved === "1");
    }

    if (this.pauseVeil) {
      this.pauseVeil.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        this.togglePause(false);
      });
    }

    let portrait = window.matchMedia ? window.matchMedia("(orientation: portrait)") : null;
    if (portrait) {
      let onChange = () => {
        if (portrait.matches) {
          this.showRotateHint();
        } else {
          this.hideRotateHint();
        }
      };
      if (portrait.addEventListener) {
        portrait.addEventListener("change", onChange);
      } else if (portrait.addListener) {
        portrait.addListener(onChange);
      }
      if (portrait.matches) {
        this.showRotateHint(1200);
      }
    }

    if (this.rotateHint) {
      this.rotateHint.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        this.hideRotateHint();
        this.rotatedAway = true;
      });
    }
  },

  togglePause: function (force) {
    let paused = typeof force === "boolean" ? force : !this.paused;
    if (paused === this.paused) {
      return;
    }
    this.paused = paused;

    if (this.game) {
      // Phaser's paused setter also pauses/mutes the audio and the clock, and
      // fires the game's own onPause/onResume handlers (timer bookkeeping).
      this.game.paused = paused;
    }

    this.releaseAll();
    document.body.classList.toggle("paused", paused);
    if (this.pauseButton) {
      this.pauseButton.classList.toggle("active", paused);
      this.pauseButton.setAttribute("aria-pressed", paused ? "true" : "false");
      this.pauseButton.setAttribute("aria-label", paused ? "Resume game" : "Pause game");
    }
  },

  toggleMute: function (force) {
    let muted = typeof force === "boolean" ? force : !this.muted;
    this.muted = muted;

    if (this.game) {
      this.game.sound.mute = muted;
    }

    if (this.muteButton) {
      this.muteButton.classList.toggle("muted", muted);
      this.muteButton.setAttribute("aria-pressed", muted ? "true" : "false");
      this.muteButton.setAttribute("aria-label", muted ? "Unmute sound" : "Mute sound");
    }

    try {
      window.localStorage.setItem("cookie.muted", muted ? "1" : "0");
    } catch (e) {
      // storage can be unavailable in private modes
    }
  },

  showRotateHint: function (delay = 0) {
    if (!this.rotateHint || this.rotatedAway) {
      return;
    }
    window.clearTimeout(this._rotateTimer);
    this._rotateTimer = window.setTimeout(() => {
      if (!this.rotateHint) {
        return;
      }
      this.rotateHint.classList.remove("visible");
      // restart the fade-in/fade-out animation if it was already shown once
      void this.rotateHint.offsetWidth;
      this.rotateHint.classList.add("visible");
      window.clearTimeout(this._rotateHideTimer);
      this._rotateHideTimer = window.setTimeout(() => this.hideRotateHint(), 5200);
    }, delay);
  },

  hideRotateHint: function () {
    window.clearTimeout(this._rotateTimer);
    window.clearTimeout(this._rotateHideTimer);
    if (this.rotateHint) {
      this.rotateHint.classList.remove("visible");
    }
  },

  releaseAll: function () {
    this.state.up = false;
    this.state.down = false;
    this.state.left = false;
    this.state.right = false;
    this.state.action = false;
    this.state.jump = false;
    if (this.root) {
      let pressed = this.root.querySelectorAll(".pressed");
      for (let i = 0; i < pressed.length; i++) {
        pressed[i].classList.remove("pressed");
      }
    }
  },

  pressed: function (key) {
    return this.state[key] === true;
  },

  anyDown: function () {
    return (
      this.state.up ||
      this.state.down ||
      this.state.left ||
      this.state.right ||
      this.state.action ||
      this.state.jump
    );
  },

  // true once per press, for "press any button" menus
  tap: function () {
    let now = this.anyDown();
    let tapped = now && !this._prevAny;
    this._prevAny = now;
    return tapped;
  },

  show: function (visible) {
    if (this.root) {
      this.root.classList.toggle("hidden", !visible);
    }
  }
};
