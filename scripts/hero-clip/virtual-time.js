// Runs in the page before any of its scripts (the capture adds it with `addInitScript`). Playwright's `page.clock`
// steps `Date`, the timers, `requestAnimationFrame` and `performance.now`, but a Web Animation runs on the document's
// timeline, which is the browser's and keeps going while that clock stands still. This file puts every animation of the
// page on the stepped clock instead: each one is held paused in the browser and, at every frame of the capture,
// `__seekAnimations()` moves it to the time it would have reached, or finishes it. The page's own calls keep their
// meaning: `pause()` and `play()` hold and release an animation, and a `startTime` (the loops' shared origin) places it
// on the stepped clock. The page's randomness is seeded, so the particles fly the same way in every capture.
(() => {
  const now = () => performance.now();
  /** Per animation: `held` by the page's own `pause()`, and its time `base` at the clock's reading `at`. */
  const tracked = new WeakMap();
  const proto = Animation.prototype;
  const native = {
    pause: proto.pause,
    play: proto.play,
    currentTime: Object.getOwnPropertyDescriptor(proto, "currentTime"),
    startTime: Object.getOwnPropertyDescriptor(proto, "startTime"),
    playbackRate: Object.getOwnPropertyDescriptor(proto, "playbackRate"),
    animate: Element.prototype.animate,
  };

  const time = (a, s) => (s.held
    ? s.base
    : s.base + (now() - s.at) * native.playbackRate.get.call(a));

  function track(a) {
    let s = tracked.get(a);
    if (!s) {
      s = {
        held: false,
        base: 0,
        at: now(),
      };
      tracked.set(a, s);
      native.pause.call(a);
      native.currentTime.set.call(a, 0);
    }
    return s;
  }

  Element.prototype.animate = function (...args) {
    const a = native.animate.apply(this, args);
    track(a);
    return a;
  };
  proto.pause = function () {
    const s = track(this);
    if (!s.held) {
      s.base = time(this, s);
      s.held = true;
    }
  };
  proto.play = function () {
    const s = track(this);
    // A finished or cancelled animation starts over, as the browser's `play()` does.
    const over = this.playState === "finished" || this.playState === "idle";
    s.base = over
      ? 0
      : time(this, s);
    s.at = now();
    s.held = false;
    if (over) {
      native.play.call(this);
      native.pause.call(this);
      native.currentTime.set.call(this, 0);
    }
  };
  Object.defineProperty(proto, "startTime", {
    configurable: true,
    get() {
      return native.startTime.get.call(this);
    },
    set(value) {
      const s = track(this);
      if (value === null)
        return;
      // The stepped clock stands in for the document's timeline: both count from the page's start.
      s.base = (now() - value) * native.playbackRate.get.call(this);
      s.at = now();
      s.held = false;
    },
  });
  Object.defineProperty(proto, "playbackRate", {
    configurable: true,
    get() {
      return native.playbackRate.get.call(this);
    },
    set(value) {
      const s = track(this);
      s.base = time(this, s);
      s.at = now();
      native.playbackRate.set.call(this, value);
    },
  });

  /** Moves every animation of the page to the stepped clock's reading. The capture calls it once per frame. */
  window.__seekAnimations = () => {
    for (const a of document.getAnimations()) {
      // A CSS animation or transition is met here first: it started within this frame.
      const s = track(a);
      if (a.playState === "finished")
        continue;
      const t = time(a, s);
      const end = a.effect?.getComputedTiming().endTime ?? Infinity;
      if (!s.held && t >= end)
        a.finish();
      else
        native.currentTime.set.call(a, Math.max(0, t));
    }
  };

  // mulberry32: small, fast and the same on every run. The capture seeds it again before each press, because how often
  // the page has asked for a random number by then is not the same in every run.
  let seed = 472;
  window.__seedRandom = (value) => {
    seed = value;
  };
  Math.random = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
})();
