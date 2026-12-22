// Touch screens: one swipe moves one stop. The page itself does not scroll, so nothing
// fights the animation, and the browser's own bars stay still.
// Answers to the same calls as scroll.js.
import { LENGTH, STOPS } from './scene/timeline.js';
import { clamp } from './scene/util.js';

const PULL = .3;   // how far, as a share of the way, the scene follows a finger
const inOut = (x) => (x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const out = (x) => 1 - (1 - x) ** 3;

export function createSwipe({ enabled, calm, onMove }) {
  let pos = 0, target = 0, run = 0, from = null, scroller = null;
  const nearest = (t) => STOPS.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)).t;
  const beside = (t, dir) => (dir > 0 ? STOPS.find((s) => s.t > t + .05) : [...STOPS].reverse().find((s) => s.t < t - .05))?.t ?? t;
  const set = (t) => { pos = clamp(t, 0, LENGTH); onMove(pos); };

  function go(t, instant = false) {
    const id = ++run; target = t;
    if (instant || calm) { set(t); return; }
    const start = pos, far = Math.abs(t - start); if (far < .001) return;
    // Already moving or let go mid-pull: carry on at speed rather than easing in again.
    const curve = Math.abs(start - nearest(start)) > .02 ? out : inOut;
    const time = clamp(560 + far * 330, 620, 1900); let began = null;
    requestAnimationFrame(function tick(now) {
      if (id !== run) return;
      began ??= now;
      const x = clamp((now - began) / time); set(start + (t - start) * curve(x));
      if (x < 1) requestAnimationFrame(tick);
    });
  }
  const step = (dir) => { const t = beside(target, dir); if (t !== target) go(t); };

  const skip = (e) => !enabled() || e.touches.length > 1 || visualViewport?.scale > 1.05 || e.target.closest?.('dialog, textarea');
  addEventListener('touchstart', (e) => {
    from = null; if (skip(e)) return;
    const p = e.touches[0]; scroller = e.target.closest?.('#contact');
    from = { x: p.clientX, y: p.clientY, at: performance.now(), pos, dy: 0, on: false };
  }, { passive: true });
  addEventListener('touchmove', (e) => {
    if (!from) return; if (skip(e)) { from = null; return; }
    const p = e.touches[0], dy = from.y - p.clientY;
    // A form taller than the screen scrolls by itself until it reaches its top.
    if (scroller && scroller.scrollHeight > scroller.clientHeight + 2 && (dy > 0 || scroller.scrollTop > 0)) { from = null; return; }
    e.preventDefault();
    if (!from.on && (Math.abs(dy) < 8 || Math.abs(dy) < Math.abs(p.clientX - from.x))) return;
    if (!from.on) { from.on = true; run++; from.pos = pos; }
    from.dy = dy;
    const next = beside(target, Math.sign(dy) || 1), share = Math.min(1, Math.abs(dy) / (innerHeight * .8));
    set(from.pos + (next - from.pos) * share * PULL);
  }, { passive: false });
  const end = () => {
    const f = from; from = null; if (!f?.on) return;
    const quick = Math.abs(f.dy) / (performance.now() - f.at) > .25;
    if (Math.abs(f.dy) > 44 || quick) { const t = beside(target, Math.sign(f.dy)); go(t); } else go(target);
  };
  addEventListener('touchend', end); addEventListener('touchcancel', end);

  return { go, step, place: () => pos, reset() { run++; target = nearest(pos); } };
}
