// The same journey as pre-drawn frames, for phones that cannot run the live 3D.
// It answers to the same calls as the live scene, so the rest of the page cannot tell.
import { LENGTH, LIGHT } from './scene/timeline.js';
import { clamp, track1 } from './scene/util.js';

export const FRAMES = 250;
const STEP = LENGTH / (FRAMES - 1);

export async function createFilm({ canvas, calm, mediaURL, onLight }) {
  const g = canvas.getContext('2d', { alpha: false });
  if (!g) throw new Error('no 2D canvas');
  const frames = new Array(FRAMES).fill(null);
  const load = (i) => new Promise((ok) => {
    const im = new Image();
    im.onload = () => { frames[i] = im; dirty = true; ok(true); };
    im.onerror = () => ok(false);
    im.src = mediaURL(`film/${String(i).padStart(3, '0')}.jpg`);
  });
  let dirty = true, running = false, goal = 0, cur = 0, prev = 0, tight = false, vw = 0, vh = 0;
  if (!await load(0)) throw new Error('film frames missing');

  // Sparse frames first, so the whole journey works early and then fills in.
  const queue = [];
  for (const every of [16, 8, 4, 2, 1]) for (let i = 0; i < FRAMES; i += every) if (i && !queue.includes(i)) queue.push(i);
  const next = async () => {
    while (queue.length) {
      // Whatever is being looked at jumps the queue.
      const here = Math.round(cur / STEP), near = queue.findIndex((i) => Math.abs(i - here) < 5);
      await load(queue.splice(near < 0 ? 0 : near, 1)[0]);
    }
  };
  for (let i = 0; i < 5; i++) next();

  function resize() {
    vw = canvas.clientWidth || innerWidth; vh = canvas.clientHeight || innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr); dirty = true;
  }
  // Unpack the frames around the current one before they are needed. Doing it while
  // drawing is what makes a phone stutter. Only a few stay unpacked at a time.
  const open = new Map();
  const ready = (centre) => {
    if (!window.createImageBitmap) return;
    for (let i = centre - 10; i <= centre + 10; i++) if (frames[i] && !open.has(i)) { open.set(i, null); createImageBitmap(frames[i]).then((b) => (open.has(i) ? open.set(i, b) : b.close()), () => {}); }
    for (const [i, b] of open) if (Math.abs(i - centre) > 14) { b?.close(); open.delete(i); }
  };
  const put = (i, alpha) => {
    const im = open.get(i) || frames[i], iw = frames[i].naturalWidth, ih = frames[i].naturalHeight;
    const { width: W, height: H } = canvas, k = Math.max(W / iw, H / ih), w = iw * k, h = ih * k;
    g.globalAlpha = alpha; g.drawImage(im, (W - w) / 2, 0, w, h);
  };
  function draw(t) {
    const at = clamp(t, 0, LENGTH) / STEP;
    let a = Math.floor(at), b = Math.min(FRAMES - 1, a + 1);
    while (!frames[a]) a--;
    while (b < FRAMES && !frames[b]) b++;
    ready(a);
    put(a, 1);
    if (b < FRAMES && b > a) { const mix = (at - a) / (b - a); if (mix > .02) put(b, mix); }
    onLight?.(track1(LIGHT, t));
  }
  function frame(ms) {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min((ms - prev) / 1000, 1 / 20); prev = ms;
    const before = cur;
    cur += (goal - cur) * (calm ? 1 : 1 - Math.exp(-dt * (tight ? 22 : 7)));
    if (Math.abs(goal - cur) < .002) cur = goal;
    if (!dirty && before === cur) return;
    dirty = false; draw(cur); api.onframe?.(cur);
  }
  new ResizeObserver(() => { if (canvas.clientWidth !== vw || canvas.clientHeight !== vh) resize(); }).observe(canvas);
  document.addEventListener('visibilitychange', () => { if (document.hidden) running = false; else if (api.active) api.play(); });
  resize();

  const api = {
    active: false,
    setGoal(t, exact = false) { goal = clamp(t, 0, LENGTH); tight = exact; },
    jump(t) { goal = cur = clamp(t, 0, LENGTH); dirty = true; },
    play() { api.active = true; if (running || document.hidden) return; running = true; prev = performance.now(); requestAnimationFrame(frame); },
    stop() { api.active = false; running = false; },
    refit() { dirty = true; },
  };
  return api;
}
