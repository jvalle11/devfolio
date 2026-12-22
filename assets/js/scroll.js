// Mouse, trackpad and keyboard. One scroll moves one stop, at a pace that shows the build;
// scrolling on without a pause moves through quickly. The page's own scrollbar follows
// along, and dragging it still works.
// Answers to the same calls as swipe.js.
import { LENGTH } from './scene/timeline.js';
import { createTravel } from './travel.js';

const PAUSE = 180;    // ms without wheel movement that ends one scroll
const REST = 350;     // ms to stay on a stop before the wheel can leave it again
const RECENT = 1300;  // ms of wheel use that show whether someone is racing through:
const NOTCHES = 11;   // this many notches of a mouse wheel,
const FLICKS = 3;     // or this many flicks on a trackpad
const APART = 240;    // ms between stops while racing
const root = document.documentElement;

export function createScroll({ enabled, calm, onMove }) {
  const range = () => Math.max(1, root.scrollHeight - innerHeight);
  const yOf = (t) => t / LENGTH * range();
  const place = () => scrollY / range() * LENGTH;
  let pinned = 0, idle = 0, lastWheel = 0, lastSize = 0, lastWay = 0, peak = 0, lastNotch = 0, asked = 0, effort = [];

  const pin = (t) => { pinned = yOf(t); scrollTo({ top: pinned, behavior: 'instant' }); };
  const travel = createTravel({ enabled, calm, onMove(t) { pin(t); onMove(t); } });

  function onWheel(e) {
    if (!enabled() || e.ctrlKey || e.target.closest?.('dialog, textarea')) return;
    const form = e.target.closest?.('#contact');
    // A form taller than the window scrolls by itself until it reaches its top.
    if (form && form.scrollHeight > form.clientHeight + 2 && (e.deltaY > 0 || form.scrollTop > 0)) return;
    e.preventDefault();
    // The browser's own time for the event: a busy moment here must not look like a pause.
    const now = e.timeStamp, gap = now - lastWheel, size = Math.abs(e.deltaY), way = Math.sign(e.deltaY);
    if (!way) return;
    // A mouse wheel turns in whole notches that are all the same size. A trackpad sends a stream that swells and fades,
    // and a second flick shows as a jump while the first is still coasting.
    const ticks = Math.abs(e.wheelDeltaY || 0) / 120, notch = ticks ? size / ticks : 0;
    const wheel = e.deltaMode > 0 || (Number.isInteger(ticks) && notch >= 50 && (!lastNotch || notch === lastNotch));
    const fresh = way !== lastWay || gap > PAUSE * 2 || (gap > PAUSE && (wheel || size > lastSize)), flick = fresh || (lastSize < peak * .6 && size > lastSize * 1.6 + 12);
    peak = flick ? size : Math.max(peak, size);
    if (way !== lastWay) effort = [];
    lastWheel = now; lastWay = way; lastSize = size; lastNotch = notch;
    if (wheel) effort.push([now, (ticks || 1) / NOTCHES]); else if (flick && now - (effort.at(-1)?.[0] ?? -1e9) > 200) effort.push([now, 1 / FLICKS]);
    effort = effort.filter(([at]) => now - at < RECENT);
    // Ordinary scrolling, however it is chopped up, plays one transition at full length.
    const racing = effort.reduce((sum, [, x]) => sum + x, 0) > .99;
    if (racing) { if (now - asked > APART) { asked = now; travel.step(way, true); } return; }
    if (travel.moving && Math.sign(travel.target - travel.pos) === way) return;
    if (!travel.moving && (now - travel.rested < REST || !(wheel || flick))) return;
    asked = now; travel.step(way, false);
  }

  // Anything else that moves the page, such as the scrollbar or find in page.
  function onScroll() {
    if (!enabled() || Math.abs(scrollY - pinned) < 2) return;
    const t = place(); pinned = scrollY; travel.halt(); travel.follow(t); onMove(t);
    clearTimeout(idle); idle = setTimeout(() => { if (enabled() && !travel.moving) travel.settle(travel.nearest(travel.pos)); }, 400);
  }

  let keyed = 0;
  function onKey(e) {
    if (!enabled() || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]') || e.target.closest(e.key === ' ' ? 'input, textarea, button, a, select, video' : 'input, textarea, select, video')) return;
    const fwd = e.key === 'PageDown' || e.key === 'ArrowDown' || (e.key === ' ' && !e.shiftKey), back = e.key === 'PageUp' || e.key === 'ArrowUp' || (e.key === ' ' && e.shiftKey);
    const end = e.key === 'Home' ? 0 : e.key === 'End' ? LENGTH : null;
    if (!fwd && !back && end === null) return;
    e.preventDefault();
    if (end !== null) { travel.go(end); return; }
    // A key held down keeps going, but not at the keyboard's own repeat rate.
    const now = performance.now(); if (e.repeat && now - keyed < APART) return; keyed = now;
    travel.step(fwd ? 1 : -1);
  }

  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('wheel', onWheel, { passive: false });
  addEventListener('keydown', onKey);
  // Keep the same moment on screen when the window changes size.
  addEventListener('resize', () => { if (enabled()) requestAnimationFrame(() => pin(travel.pos)); });

  return { go: travel.go, step: travel.step, place: () => travel.pos, reset() { travel.set(travel.nearest(travel.pos)); } };
}
