// Native scrolling, plus two courtesies:
// 1. a scroll that would sail past a chapter is caught there for a moment, and
// 2. when scrolling ends between stops, it carries on to the one it was heading for.
// The page's own scroll position stays the source of truth, so the scrollbar keys,
// touch, trackpads and links all behave as people expect.
import { LENGTH, STOPS } from './scene/timeline.js';

const HOLD = 620;       // ms a passing scroll is held at a chapter
const TAIL = 900;       // ms of leftover trackpad glide to ignore after that
const NEAR = .15;       // a nudge this small, in beats, goes back to where it was
const JUMP = 6;         // a move this big in one step is a jump, not a scroll
const root = document.documentElement;

export function createScroll({ enabled, calm, onMove }) {
  const range = () => Math.max(1, root.scrollHeight - innerHeight);
  const yOf = (t) => t / LENGTH * range();
  const place = () => scrollY / range() * LENGTH;
  let last = 0, held = null, until = 0, gliding = 0, lastWheel = 0, lastSize = 0, touching = false, travel = null, idle = 0, dir = 1;

  const pin = (t) => scrollTo({ top: yOf(t), behavior: 'instant' });

  function go(t, instant = false) {
    held = null; clearTimeout(idle);
    if (instant || calm) { travel = null; last = t; pin(t); onMove(t); return; }
    if (Math.abs(yOf(t) - scrollY) < 2) return;
    travel = { t, end: performance.now() + 2600 };
    scrollTo({ top: yOf(t), behavior: 'smooth' });
  }

  // One stop on or back. Repeated presses count from where the last one was heading.
  function step(way) {
    const t = travel ? travel.t : held ?? place();
    const next = way > 0 ? STOPS.find((s) => s.t > t + .05) : [...STOPS].reverse().find((s) => s.t < t - .05);
    if (next) go(next.t);
  }

  function onScroll() {
    if (!enabled()) return;
    const now = performance.now(); let t = place();
    if (travel) {
      if (Math.abs(t - travel.t) < .02 || now > travel.end) travel = null;
      else travel.end = now + 2600;  // still moving, however slowly
      last = t; onMove(t); return;
    }
    if (held !== null) {
      if (now < until) { if (Math.abs(t - held) > .01) pin(held); return; }
      held = null; last = place(); t = last;
    }
    const lo = Math.min(last, t), hi = Math.max(last, t);
    const crossed = STOPS.filter((s) => s.hold && s.t > lo + .02 && s.t < hi - .001);
    if (t !== last) dir = Math.sign(t - last);
    const stop = hi - lo > JUMP ? null : t > last ? crossed[0] : crossed[crossed.length - 1];
    if (stop) {
      held = stop.t; last = stop.t; until = now + HOLD; gliding = now + HOLD + TAIL;
      pin(stop.t); onMove(stop.t);
      // Finish on the stop even if a touch glide moved the page meanwhile.
      setTimeout(() => { if (held === stop.t) { if (!touching) pin(held); held = null; last = place(); } }, HOLD + 20);
      return;
    }
    last = t; onMove(t); rest();
  }

  function rest() {
    clearTimeout(idle);
    idle = setTimeout(() => {
      if (!enabled() || touching || travel || held !== null) return;
      const t = place(), near = STOPS.find((s) => Math.abs(s.t - t) < NEAR);
      const next = near || (dir > 0 ? STOPS.find((s) => s.t > t) : [...STOPS].reverse().find((s) => s.t < t));
      if (next && Math.abs(next.t - t) > .03) go(next.t);
    }, 260);
  }

  function onWheel(e) {
    if (!enabled() || e.ctrlKey || e.target.closest?.('dialog, textarea')) return;
    const now = performance.now(), size = Math.abs(e.deltaY), gap = now - lastWheel;
    const fresh = gap > 140 || size > lastSize * 1.35 + 4;
    lastWheel = now; lastSize = size;
    if (held !== null && now < until) { e.preventDefault(); return; }
    // The same flick is still coasting: let it die out here rather than leave the chapter.
    if (now < gliding && !fresh) { e.preventDefault(); return; }
    gliding = 0;
    if (travel) travel = null;
  }

  function onKey(e) {
    if (!enabled() || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]') || e.target.closest('input, textarea, button, a, select, video')) return;
    const fwd = e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey), back = e.key === 'PageUp' || (e.key === ' ' && e.shiftKey);
    const end = e.key === 'Home' ? 0 : e.key === 'End' ? LENGTH : null;
    if (!fwd && !back && end === null) return;
    e.preventDefault();
    if (end !== null) { go(end); return; }
    step(fwd ? 1 : -1);
  }

  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('wheel', onWheel, { passive: false });
  addEventListener('keydown', onKey);
  addEventListener('touchstart', () => { touching = true; travel = null; clearTimeout(idle); }, { passive: true });
  for (const type of ['touchend', 'touchcancel']) addEventListener(type, () => { touching = false; rest(); }, { passive: true });
  // Keep the same moment on screen when the window changes size.
  let w = innerWidth;
  addEventListener('resize', () => { if (!enabled() || innerWidth === w) return; w = innerWidth; const t = last; requestAnimationFrame(() => go(t, true)); });

  return { go, step, place, reset() { held = null; travel = null; last = place(); } };
}
