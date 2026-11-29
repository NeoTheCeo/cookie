"use strict";

// On-screen controls for phones and tablets. Buttons live in the DOM overlay
// (#touchControls) and simply hold a boolean per direction, which Kid and the
// menus read alongside the keyboard and gamepad input.

PrinceJS.Touch = {
  state: {
    up: false,
    down: false,
    left: false,
    right: false,
    action: false
  },

  _prevAny: false,

  init: function () {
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

    // release everything if the tab loses focus mid-press
    window.addEventListener("blur", () => this.releaseAll());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.releaseAll();
      }
    });
  },

  releaseAll: function () {
    this.state.up = false;
    this.state.down = false;
    this.state.left = false;
    this.state.right = false;
    this.state.action = false;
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
    return this.state.up || this.state.down || this.state.left || this.state.right || this.state.action;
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
