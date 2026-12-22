// Page behaviour: which view is on, scroll position, the media viewer and the form.
import { CHAPTERS, LENGTH } from './scene/timeline.js';
import { createScroll } from './scroll.js';

const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
// A single-file build can supply media under window.__media.
const mediaURL = (path) => window.__media?.[path] || new URL(`../media/${path}`, import.meta.url).href;

const sections = CHAPTERS.map((c) => { const el = document.getElementById(c.id); return { ...c, el, on: null, items: $$('[data-steps] > li', el), step: -1 }; });
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const stacked = matchMedia('(max-width: 820px) and (min-height: 481px), (max-aspect-ratio: 1/1)');
const names = { intro: 'Start', about: 'About', delivery: 'AI delivery', automation: 'Automation', telemetry: 'Telemetry', vision: 'Computer vision', scripting: 'FiveM', experience: 'Experience', contact: 'Contact' };
let scene = null, building = null;
const viewer = $('#viewer');

// ---------------------------------------------------------------- 3D view

const scroll = createScroll({ enabled: () => root.dataset.view === 'scene' && scene && !viewer.open, calm, onMove: (t) => scene.setGoal(t) });
const ramp = (x) => Math.min(1, Math.max(0, x));

$('.steps').innerHTML = sections.map((s) => `<a href="#${s.id}"><i></i><span>${names[s.id]}</span></a>`).join('');
const scrim = $('#scrim');
const bars = $$('.steps i');

function showChapters(t) {
  let at = '', shown = false;
  sections.forEach((s, i) => {
    const o = ramp((t - s.from) / .35) * ramp((s.to - t) / .35);
    if (o !== s.on) {
      s.on = o; s.el.style.opacity = o; s.el.style.visibility = o ? 'visible' : 'hidden'; s.el.inert = o < .5;
    }
    if (o > .5) at = s.id;
    if (o && s.steps) {
      const step = s.steps.filter((x) => t >= x).length - 1;
      if (step !== s.step) { s.step = step; s.items.forEach((li, n) => li.toggleAttribute('data-current', n === step)); }
    }
    if (o > 0) { scrim.style.opacity = o; scrim.dataset.side = s.id === 'intro' || s.id === 'contact' ? 'none' : s.side || 'left'; const r = s.el.getBoundingClientRect(); scrim.style.setProperty('--h', `${r.height}px`); scrim.style.setProperty('--w', `${s.side === 'right' ? innerWidth - r.left : r.right}px`); shown = true; }
    const a = i ? sections[i].from - .5 : 0, b = sections[i + 1] ? sections[i + 1].from - .5 : LENGTH;
    bars[i].style.transform = `scaleX(${ramp((t - a) / (b - a))})`;
  });
  if (!shown) scrim.style.opacity = 0;
  root.dataset.at = at;
}

// The part of the screen a chapter's words leave free, as [x, y, width, height] fractions.
function freeArea(id, w, h) {
  const top = 66 / h, base = 1 - top - 40 / h;
  const el = id && document.getElementById(id);
  if (!el) return [.03, top, .94, base];
  const box = el.getBoundingClientRect();
  if (stacked.matches) return [.04, top, .92, Math.max(.3, (box.top - 14) / h - top)];
  if (id === 'intro') return [.36, top, .61, Math.max(.45, base * .74)];
  const gap = w * .025;
  return box.left < w / 2 ? [(box.right + gap) / w, top, (w - box.right - gap * 2) / w, base] : [gap / w, top, (box.left - gap * 2) / w, base];
}

async function startScene() {
  if (building) return building;
  building = (async () => {
    const [{ createScene }] = await Promise.all([import('./scene/index.js'), document.fonts?.load('600 40px "Host Grotesk"')]);
    const roles = $$('[data-role]').reverse().map((li) => ({
      company: $('[data-company]', li).textContent, title: $('[data-title]', li).textContent, dates: $('[data-dates]', li).textContent, added: li.dataset.role, now: li.dataset.now,
    }));
    scene = await createScene({
      canvas: $('#stage'), labels: $('#labels'), roles, calm, freeArea, mediaURL,
      tools: JSON.parse($('#tool-data').textContent), person: JSON.parse($('#person-data').textContent), onOpen: openMedia,
      onLight(l) { const v = l > .5 ? 'on' : 'off'; if (root.dataset.lights !== v) root.dataset.lights = v; },
    });
    scene.onframe = showChapters;
    scene.onlost = () => setView('page', false);
    return scene;
  })();
  return building;
}

async function setView(view, save = true) {
  const here = root.dataset.view === 'scene' ? root.dataset.at : currentPageSection();
  root.dataset.view = view;
  if (save) { try { sessionStorage.setItem('jv-view', view); } catch (e) { /* private mode */ } }
  if (view === 'page') {
    scene?.stop();
    root.dataset.lights = 'on'; delete root.dataset.at;
    sections.forEach((s) => { s.on = null; s.el.removeAttribute('style'); s.el.inert = false; });
    if (here) document.getElementById(here)?.scrollIntoView({ behavior: 'instant' });
    return;
  }
  showChapters(0);
  try { await startScene(); } catch (e) { console.warn('3D view unavailable, showing the page instead.', e); building = null; setView('page', false); return; }
  if (root.dataset.view !== 'scene') return;
  if (here) goTo(here, true);
  scroll.reset(); scene.refit(); scene.jump(scroll.place()); scene.play();
  document.body.classList.add('ready');
}

function currentPageSection() {
  return sections.filter((s) => s.el.getBoundingClientRect().top < innerHeight * .4).pop()?.id;
}

function goTo(id, instant) {
  const s = sections.find((c) => c.id === id); if (!s) return;
  scroll.go(s.at, instant);
}

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (a && root.dataset.view === 'scene') {
    const id = a.hash.slice(1);
    if (sections.some((s) => s.id === id)) { e.preventDefault(); goTo(id); try { history.replaceState(null, '', a.hash); } catch (err) { /* sandboxed frame */ } }
  }
});
$('[data-view-toggle]').addEventListener('click', () => setView(root.dataset.view === 'scene' ? 'page' : 'scene'));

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
const turn = (d) => {
  const set = media.filter((x) => x.project === media[open].project);
  openMedia(set[(set.indexOf(media[open]) + d + set.length) % set.length].id);
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-open]'); if (b) openMedia(b.dataset.open); });
$('[data-prev]', viewer).addEventListener('click', () => turn(-1));
$('[data-next]', viewer).addEventListener('click', () => turn(1));
$('[data-close]', viewer).addEventListener('click', () => viewer.close());
viewer.addEventListener('keydown', (e) => { if (e.target.tagName === 'VIDEO') return; if (e.key === 'ArrowLeft') turn(-1); if (e.key === 'ArrowRight') turn(1); });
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
  setView('scene', false).then(() => { const id = location.hash.slice(1); if (id && scene) { goTo(id, true); scene.jump(scroll.place()); } });
}
window.__scene = () => scene;
