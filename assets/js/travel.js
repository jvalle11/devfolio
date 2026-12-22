// Moves along the timeline at a pace the eye can follow. One request plays the build slowly
// enough to watch. Asking again before it arrives means the reader is in a hurry, so it
// speeds up, and the further behind it falls the faster it goes.
import { LENGTH, STOPS } from './scene/timeline.js';
import { clamp } from './scene/util.js';

const WATCH = .95;    // beats a second when the reader lets it play
const HURRY = 4.6;    // and when they ask again on the way
const EXTRA = 2.6;    // more for every further stop still waiting
const SOON = 700;     // ms within which another ask still counts as hurrying
const AHEAD = 3;      // stops that can queue up, so it never runs on long after the last ask

export function createTravel({ enabled, calm, onMove }) {
  let pos = 0, target = 0, speed = 0, top = WATCH, run = 0, moving = false, asked = 0, heading = 0, rested = 0;
  const stopsTo = (t) => STOPS.filter((s) => s.t > Math.min(pos, t) + .02 && s.t < Math.max(pos, t) - .02).length;
  const beside = (t, dir) => (dir > 0 ? STOPS.find((s) => s.t > t + .05) : [...STOPS].reverse().find((s) => s.t < t - .05))?.t ?? t;
  const nearest = (t) => STOPS.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)).t;

  function halt() { run++; if (moving) rested = performance.now(); moving = false; speed = 0; }
  function set(t) { halt(); pos = target = clamp(t, 0, LENGTH); onMove(pos); }

  function start() {
    if (moving) return;
    moving = true; const id = ++run; let last = null;
    requestAnimationFrame(function tick(now) {
      if (id !== run) return;
      if (!enabled()) { moving = false; speed = 0; return; }
      const dt = Math.min((now - (last ?? now)) / 1000, .05); last = now;
      const left = target - pos, far = Math.abs(left), way = Math.sign(left);
      // Ease away, hold a steady pace, and slow into the stop.
      const want = Math.min(top, Math.sqrt(3.2 * top * far), far * 7 + .03), v = speed * way;
      speed = way * (v < want ? Math.min(want, v + top * (v < 0 ? 9 : 2.6) * dt) : Math.max(want, v - top * 9 * dt));
      const next = pos + speed * dt;
      if (far < .002 || (target - next) * left <= 0 && far < .05) { pos = target; halt(); onMove(pos); return; }
      pos = next; onMove(pos); requestAnimationFrame(tick);
    });
  }

  function go(t, instant = false) {
    if (instant || calm) { set(t); return; }
    target = clamp(t, 0, LENGTH);
    // A link to somewhere far away passes the rest quickly.
    const far = Math.abs(target - pos), through = stopsTo(target);
    top = through ? Math.max(HURRY, far / 1.6) : WATCH;
    start();
  }

  // One stop on or back. Turning round counts from here, not from where it was heading.
  // `rush` is worked out from the timing unless the caller knows better.
  function step(dir, rush) {
    const now = performance.now(), busy = moving && Math.abs(target - pos) > .12, same = busy && Math.sign(target - pos) === dir;
    rush ??= same || (heading === dir && now - asked < SOON);
    asked = now; heading = dir;
    if (same && stopsTo(target) >= AHEAD - 1) return;
    const next = beside(same || !busy ? target : pos, dir);
    if (next === target && !busy) return;
    target = next; top = rush ? HURRY + EXTRA * stopsTo(target) : WATCH;
    start();
  }

  return {
    go, step, set, halt, beside, nearest,
    // The page was moved by something else: take its word for where we are.
    follow(t) { halt(); pos = target = clamp(t, 0, LENGTH); },
    // Follow a finger without changing where a step counts from.
    nudge(t) { halt(); pos = clamp(t, 0, LENGTH); onMove(pos); },
    settle(t) { target = t; top = WATCH; start(); },
    get pos() { return pos; }, get target() { return target; }, get moving() { return moving; }, get rested() { return rested; },
  };
}
