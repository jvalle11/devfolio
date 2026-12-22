// Page behaviour: which view is on, scroll position, the media viewer and the form.
import { CHAPTERS, LENGTH } from './scene/timeline.js';
import { createScroll } from './scroll.js';
import { createSwipe } from './swipe.js';

window.__booted = true;
const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
// A single-file build can supply media under window.__media.
const mediaURL = (path) => window.__media?.[path] || new URL(`../media/${path}?v=${root.dataset.version}`, import.meta.url).href;

// The jobs are listed newest first, and the scene tells them from the first one on.
const stepsOf = (el) => { const items = $$('[data-steps] > li:not([data-page-only])', el); return $('[data-steps=reverse]', el) ? items.reverse() : items; };
const sections = CHAPTERS.map((c) => { const el = document.getElementById(c.id); return { ...c, el, on: null, items: stepsOf(el), step: -1 }; });
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const stacked = matchMedia('(max-width: 820px) and (min-height: 481px), (max-aspect-ratio: 1/1)');
const names = { intro: 'Start', about: 'About', delivery: 'AI delivery', automation: 'Automation', telemetry: 'Telemetry', vision: 'Computer vision', scripting: 'FiveM', experience: 'Experience', contact: 'Contact' };
let scene = null, building = null;
// Ways to show the journey, best first: full 3D, lighter 3D, pre-drawn frames.
const MODES = ['full', 'lite', 'film'];
const store = { get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { /* private mode */ } } };
// A mode still marked as starting means it took the whole tab down last time.
const touch = matchMedia('(pointer: coarse)');
// Phones start with the lighter scene: smooth matters more there than glow.
const first = () => (touch.matches ? 1 : 0);
let mode = store.get('jv-starting') ? Number(store.get('jv-starting')) + 1 : Number(store.get('jv-mode') || first());
const reasons = [];
let lost = 0; // phones may drop the scene in the background, so the first loss just starts it again
addEventListener('pagehide', () => store.set('jv-starting', null));
const viewer = $('#viewer');

// ---------------------------------------------------------------- 3D view

const live = () => root.dataset.view === 'scene' && scene && !viewer.open;
const wheel = createScroll({ enabled: () => live() && !touch.matches, calm, onMove: (t) => scene?.setGoal(t, true) });
const swipe = createSwipe({ enabled: () => live() && touch.matches, calm, onMove: (t) => scene?.setGoal(t, true) });
const nav = () => (touch.matches ? swipe : wheel);
root.toggleAttribute('data-touch', touch.matches);
// Switching input, such as opening a phone preview in developer tools, keeps your place.
touch.addEventListener?.('change', () => {
  const t = at; root.toggleAttribute('data-touch', touch.matches);
  if (live()) requestAnimationFrame(() => { nav().go(t, true); nav().reset(); });
});
let at = 0;
const ramp = (x) => Math.min(1, Math.max(0, x));

$('.steps').innerHTML = sections.map((s) => `<a href="#${s.id}"><i></i><span>${names[s.id]}</span></a>`).join('');
const scrim = $('#scrim');
const bars = $$('.steps i');
// Measuring the words is slow, so do it once per chapter and again after a resize.
let scrimFor = '';
function fitScrim(s) {
  if (scrimFor === s.id) return; scrimFor = s.id;
  const r = s.el.getBoundingClientRect();
  scrim.style.setProperty('--h', `${r.height}px`); scrim.style.setProperty('--w', `${s.side === 'right' ? innerWidth - r.left : r.right}px`);
}

const turn = { back: $('[data-back]'), on: $('[data-on]') };
function showChapters(t) {
  at = t; turn.back.disabled = t < .1; turn.on.disabled = t > LENGTH - .1;
  let id = '', shown = false;
  sections.forEach((s, i) => {
    const o = ramp((t - s.from) / .35) * ramp((s.to - t) / .35);
    if (o !== s.on) {
      s.on = o; s.el.style.opacity = o; s.el.style.visibility = o ? 'visible' : 'hidden'; s.el.inert = o < .5;
    }
    if (o > .5) id = s.id;
    if (o && s.steps) {
      const step = s.steps.filter((x) => t >= x).length - 1;
      if (step !== s.step) { s.step = step; s.items.forEach((li, n) => li.toggleAttribute('data-current', n === step)); }
    }
    if (o > 0) { scrim.style.opacity = o; scrim.dataset.side = s.id === 'intro' || s.id === 'contact' ? 'none' : s.side || 'left'; fitScrim(s); shown = true; }
    const a = i ? sections[i].from - .5 : 0, b = sections[i + 1] ? sections[i + 1].from - .5 : LENGTH;
    bars[i].style.transform = `scaleX(${ramp((t - a) / (b - a))})`;
  });
  if (!shown) scrim.style.opacity = 0;
  if (root.dataset.at !== id) root.dataset.at = id;
}
turn.back.addEventListener('click', () => nav().step(-1));
turn.on.addEventListener('click', () => nav().step(1));

// A list too long for the window shows one step at a time, as it does on phones.
function fitWords(s, h) {
  if (s.id === 'intro' || s.id === 'contact' || stacked.matches) { s.el.removeAttribute('data-tight'); return; }
  s.el.removeAttribute('data-tight');
  const spare = Math.max(0, ...s.items.map((li) => li.lastElementChild.scrollHeight)) - (s.items.find((li) => li.hasAttribute('data-current'))?.lastElementChild.offsetHeight ?? 0);
  s.el.toggleAttribute('data-tight', s.el.offsetHeight + Math.max(0, spare) > h - 148);
}

// The part of the screen a chapter's words leave free, as [x, y, width, height] fractions.
function freeArea(id, w, h) {
  scrimFor = '';
  if (id) fitWords(sections.find((s) => s.id === id), h);
  const top = (stacked.matches ? 82 : 66) / h, base = 1 - top - 40 / h;
  const el = id && document.getElementById(id);
  if (!el) return [.03, top, .94, base];
  const box = el.getBoundingClientRect();
  if (stacked.matches) return [.04, top, .92, Math.max(.3, (box.top - 14) / h - top)];
  if (id === 'intro') return [.36, top, .61, Math.max(.45, base * .74)];
  const gap = w * .025;
  return box.left < w / 2 ? [(box.right + gap) / w, top, (w - box.right - gap * 2) / w, base] : [gap / w, top, (box.left - gap * 2) / w, base];
}

async function build(kind) {
  // A canvas that failed once cannot be trusted with a second context.
  const old = $('#stage'), canvas = old.cloneNode(false); canvas.removeAttribute('style'); old.replaceWith(canvas);
  $('#labels').replaceChildren();
  const common = { canvas, calm, mediaURL, onLight(l) { const v = l > .5 ? 'on' : 'off'; if (root.dataset.lights !== v) root.dataset.lights = v; } };
  if (kind === 'film') {
    if (!stacked.matches) throw new Error('frames are drawn for upright phones only');
    return (await import('./film.js')).createFilm(common);
  }
  // A blocked web font must not stop the scene.
  const font = Promise.race([document.fonts?.load('600 40px "Host Grotesk"'), new Promise((ok) => setTimeout(ok, 2500))]).catch(() => {});
  const [{ createScene }] = await Promise.all([import('./scene/index.js').catch(window.__refresh), font]);
  const roles = $$('[data-role]').reverse().map((li) => ({
    company: $('[data-company]', li).textContent, title: $('[data-title]', li).textContent, dates: $('[data-dates]', li).textContent, added: li.dataset.role, now: li.dataset.now,
  }));
  return createScene({ ...common, labels: $('#labels'), roles, freeArea, lite: kind === 'lite', tools: JSON.parse($('#tool-data').textContent), person: JSON.parse($('#person-data').textContent), onOpen: openMedia });
}

async function startScene() {
  building ||= (async () => {
    for (; mode < MODES.length; mode++) {
      try {
        store.set('jv-starting', mode);
        const made = await build(MODES[mode]);
        setTimeout(() => store.set('jv-starting', null), 5000);
        store.set('jv-mode', mode); store.set('jv-refreshed', null); root.dataset.mode = MODES[mode];
        made.onframe = showChapters;
        made.onlost = () => { reasons.push(`${MODES[mode]}: context lost`); made.stop(); scene = building = null; if (lost++) mode++; if (root.dataset.view === 'scene') setView('scene', false); };
        return (scene = made);
      } catch (e) { reasons.push(`${MODES[mode]}: ${e?.message || e}`); console.warn('3D view:', reasons[reasons.length - 1]); }
    }
    store.set('jv-starting', null);
    throw new Error('no 3D view available');
  })();
  return building;
}

async function setView(view, save = true) {
  const here = root.dataset.view === 'scene' ? root.dataset.at : currentPageSection();
  root.dataset.view = view;
  if (save) store.set('jv-view', view);
  if (view === 'page') {
    scene?.stop();
    root.dataset.lights = 'on'; delete root.dataset.at;
    sections.forEach((s) => { s.on = null; s.el.removeAttribute('style'); s.el.inert = false; });
    if (here) document.getElementById(here)?.scrollIntoView({ behavior: 'instant' });
    return;
  }
  showChapters(0);
  try { await startScene(); } catch (e) { building = null; root.dataset.mode = 'none'; setView('page', false); return; }
  if (root.dataset.view !== 'scene') return;
  if (here) goTo(here, true);
  nav().reset(); scene.refit(); scene.jump(nav().place()); scene.play();
  document.body.classList.add('ready');
}

function currentPageSection() {
  return sections.filter((s) => s.el.getBoundingClientRect().top < innerHeight * .4).pop()?.id;
}

function goTo(id, instant) {
  const s = sections.find((c) => c.id === id); if (!s) return;
  nav().go(s.at, instant);
}

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (a && root.dataset.view === 'scene') {
    const id = a.hash.slice(1);
    if (sections.some((s) => s.id === id)) { e.preventDefault(); goTo(id); try { history.replaceState(null, '', a.hash); } catch (err) { /* sandboxed frame */ } }
  }
});
$('[data-view-toggle]').addEventListener('click', () => {
  if (root.dataset.view === 'scene') { setView('page'); return; }
  // Asking for 3D again always gets a full fresh attempt.
  if (!scene) { mode = first(); store.set('jv-refreshed', null); }
  setView('scene').then(() => {
    if (root.dataset.mode !== 'none') return;
    const label = $('.in-page'), was = label.innerHTML;
    if (label.dataset.said) return;
    label.dataset.said = '1'; label.textContent = '3D isn’t available here';
    setTimeout(() => { label.innerHTML = was; delete label.dataset.said; }, 3000);
  });
});

// ---------------------------------------------------------------- media viewer

const media = JSON.parse($('#media-data').textContent);
let open = 0;
function openMedia(id) {
  open = media.findIndex((m) => m.id === id); if (open < 0) return;
  const m = media[open], frame = $('.frame', viewer);
  const set = media.filter((x) => x.project === m.project);
  let el;
  if (m.video) {
    el = Object.assign(document.createElement('video'), { controls: true, muted: true, loop: true, playsInline: true, autoplay: true, poster: mediaURL(`${m.video}-poster.webp`) });
    el.src = mediaURL(el.canPlayType('video/mp4') ? `${m.video}.mp4` : `${m.video}.webm`);
    el.setAttribute('aria-label', m.caption);
  } else el = Object.assign(new Image(), { src: mediaURL(m.image), alt: m.caption });
  frame.replaceChildren(el);
  $('.tools p', viewer).textContent = m.caption;
  $$('[data-prev],[data-next]', viewer).forEach((b) => { b.hidden = set.length < 2; });
  if (!viewer.open) viewer.showModal();
}
const flip = (d) => {
  const set = media.filter((x) => x.project === media[open].project);
  openMedia(set[(set.indexOf(media[open]) + d + set.length) % set.length].id);
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-open]'); if (b) openMedia(b.dataset.open); });
$('[data-prev]', viewer).addEventListener('click', () => flip(-1));
$('[data-next]', viewer).addEventListener('click', () => flip(1));
$('[data-close]', viewer).addEventListener('click', () => viewer.close());
viewer.addEventListener('keydown', (e) => { if (e.target.tagName === 'VIDEO') return; if (e.key === 'ArrowLeft') flip(-1); if (e.key === 'ArrowRight') flip(1); });
viewer.addEventListener('close', () => $('.frame', viewer).replaceChildren());

// ---------------------------------------------------------------- contact form

const form = $('[data-contact]'), status = $('[data-status]');
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if ('preview' in form.dataset) { status.textContent = 'This is a preview, so nothing was sent.'; return; }
  const button = $('button', form);
  button.disabled = true; status.textContent = 'Sending';
  try {
    const r = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error(r.status);
    form.reset(); status.textContent = 'Thanks, that came through. I’ll get back to you.';
  } catch (err) {
    status.textContent = 'That didn’t go through. Please email me directly instead.';
  }
  button.disabled = false;
});

// ---------------------------------------------------------------- start

if (root.dataset.view === 'scene') {
  history.scrollRestoration = 'manual';
  showChapters(0);
  setView('scene', false).then(() => { const id = location.hash.slice(1); if (id && scene) { goTo(id, true); nav().reset(); scene.jump(nav().place()); } });
}
window.__scene = () => scene;
// Add ?check to the address to see which mode a device ended up in, and why.
if (new URLSearchParams(location.search).has('check')) setInterval(() => {
  const box = $('#check') || document.body.appendChild(Object.assign(document.createElement('pre'), { id: 'check' }));
  box.textContent = [`view ${root.dataset.view}, mode ${root.dataset.mode || 'starting'}`, ...reasons, navigator.userAgent].join('\n');
}, 500);
