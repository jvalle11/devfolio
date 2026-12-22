// Touch screens: one swipe moves one stop. The page itself does not scroll, so nothing
// fights the animation, and the browser's own bars stay still.
// Answers to the same calls as scroll.js.
import { createTravel } from './travel.js';

const PULL = .3;   // how far, as a share of the way, the scene follows a finger

export function createSwipe({ enabled, calm, onMove }) {
  const travel = createTravel({ enabled, calm, onMove });
  let from = null, scroller = null;

  const skip = (e) => !enabled() || e.touches.length > 1 || visualViewport?.scale > 1.05 || e.target.closest?.('dialog, textarea');
  addEventListener('touchstart', (e) => {
    from = null; if (skip(e)) return;
    const p = e.touches[0]; scroller = e.target.closest?.('#contact');
    from = { x: p.clientX, y: p.clientY, at: performance.now(), pos: travel.pos, dy: 0, on: false };
  }, { passive: true });
  addEventListener('touchmove', (e) => {
    if (!from) return; if (skip(e)) { from = null; return; }
    const p = e.touches[0], dy = from.y - p.clientY;
    // A form taller than the screen scrolls by itself until it reaches its top.
    if (scroller && scroller.scrollHeight > scroller.clientHeight + 2 && (dy > 0 || scroller.scrollTop > 0)) { from = null; return; }
    e.preventDefault();
    if (!from.on && (Math.abs(dy) < 8 || Math.abs(dy) < Math.abs(p.clientX - from.x))) return;
    if (!from.on) {
      from.on = true;
      // Caught while still moving: this is somebody in a hurry, so leave the scene running.
      from.busy = travel.moving; from.pos = travel.pos;
    }
    from.dy = dy;
    if (from.busy) return;
    const next = travel.beside(travel.target, Math.sign(dy) || 1), share = Math.min(1, Math.abs(dy) / (innerHeight * .8));
    travel.nudge(from.pos + (next - from.pos) * share * PULL);
  }, { passive: false });
  const end = () => {
    const f = from; from = null; if (!f?.on) return;
    const quick = Math.abs(f.dy) / (performance.now() - f.at) > .25;
    if (Math.abs(f.dy) > 44 || quick) travel.step(Math.sign(f.dy)); else if (!f.busy) travel.settle(travel.target);
  };
  addEventListener('touchend', end); addEventListener('touchcancel', end);

  return { go: travel.go, step: travel.step, place: () => travel.pos, reset() { travel.set(travel.nearest(travel.pos)); } };
}
