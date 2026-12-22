// Mouse, trackpad and keyboard. One scroll moves one stop, at a pace that shows the build;
// scrolling on without a pause moves through quickly. The page's own scrollbar follows
// along, and dragging it still works.
// Answers to the same calls as swipe.js.
import { LENGTH } from './scene/timeline.js';
import { createTravel } from './travel.js';

const PAUSE = 180;    // ms without wheel movement that ends one scroll
const MORE = 6;       // further notches of a mouse wheel, in one scroll, that ask for another stop
const GLIDE = 14;     // the same for a trackpad, whose flicks coast on by themselves
const APART = 240;    // ms between stops asked for by one scroll
const root = document.documentElement;

export function createScroll({ enabled, calm, onMove }) {
  const range = () => Math.max(1, root.scrollHeight - innerHeight);
  const yOf = (t) => t / LENGTH * range();
  const place = () => scrollY / range() * LENGTH;
  let pinned = 0, idle = 0, lastWheel = 0, lastSize = 0, lastWay = 0, peak = 0, sum = 0, asked = 0;

  const pin = (t) => { pinned = yOf(t); scrollTo({ top: pinned, behavior: 'instant' }); };
  const travel = createTravel({ enabled, calm, onMove(t) { pin(t); onMove(t); } });

  function onWheel(e) {
    if (!enabled() || e.ctrlKey || e.target.closest?.('dialog, textarea')) return;
    const form = e.target.closest?.('#contact');
    // A form taller than the window scrolls by itself until it reaches its top.
    if (form && form.scrollHeight > form.clientHeight + 2 && (e.deltaY > 0 || form.scrollTop > 0)) return;
    e.preventDefault();
    const now = performance.now(), size = Math.abs(e.deltaY) * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1), way = Math.sign(e.deltaY);
    if (!way) return;
    const fresh = now - lastWheel > PAUSE || way !== lastWay;
    // A second flick on a trackpad arrives while the first is still coasting: it jumps in size.
    const again = !fresh && now - asked > APART && size > lastSize * 1.6 + 12;
    const notch = size === lastSize && size >= 50;
    lastWheel = now; lastWay = way; lastSize = size;
    if (fresh || again) { peak = size; sum = 0; asked = now; travel.step(way); return; }
    if (size > peak) { peak = size; sum = 0; }
    // Coasting fades away. Only movement that keeps its strength asks for more.
    if (size < peak * .75) return;
    sum += size / peak;
    if (sum >= (notch ? MORE : GLIDE) && now - asked > APART) { sum = 0; asked = now; travel.step(way); }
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
