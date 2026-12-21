// Page behaviour: which view is on, scroll position, the media viewer and the form.
import { CHAPTERS, LENGTH } from './scene/timeline.js';

const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
// A single-file build can supply media under window.__media.
const mediaURL = (path) => window.__media?.[path] || new URL(`../media/${path}`, import.meta.url).href;

const sections = CHAPTERS.map((c) => ({ ...c, el: document.getElementById(c.id), on: null }));
const names = { intro: 'Start', about: 'About', delivery: 'AI delivery', automation: 'Automation', telemetry: 'Telemetry', vision: 'Vision', scripting: 'FiveM', experience: 'Experience', contact: 'Contact' };
let scene = null, building = null;

// ---------------------------------------------------------------- 3D view

const range = () => Math.max(1, root.scrollHeight - innerHeight);
const place = () => scrollY / range() * LENGTH;
const ramp = (x) => Math.min(1, Math.max(0, x));

$('.steps').innerHTML = sections.map((s) => `<a href="#${s.id}"><i></i><span>${names[s.id]}</span></a>`).join('');
const scrim = $('#scrim'), SIDE = { intro: 'none', contact: 'none', automation: 'right', vision: 'right' };
const bars = $$('.steps i');

function showChapters(t) {
  let at = '', shown = false;
  sections.forEach((s, i) => {
    const o = ramp((t - s.from) / .35) * ramp((s.to - t) / .35);
    if (o !== s.on) {
      s.on = o; s.el.style.opacity = o; s.el.style.visibility = o ? 'visible' : 'hidden'; s.el.inert = o < .5;
    }
    if (o > .5) at = s.id;
    if (o > 0) { scrim.style.opacity = o; scrim.dataset.side = SIDE[s.id] || 'left'; scrim.style.setProperty('--h', `${s.el.offsetHeight}px`); shown = true; }
    const a = i ? sections[i].from - .5 : 0, b = sections[i + 1] ? sections[i + 1].from - .5 : LENGTH;
    bars[i].style.transform = `scaleX(${ramp((t - a) / (b - a))})`;
  });
  if (!shown) scrim.style.opacity = 0;
  root.dataset.at = at;
}

async function startScene() {
  if (building) return building;
  building = (async () => {
    const [{ createScene }] = await Promise.all([import('./scene/index.js'), document.fonts?.load('600 40px "Host Grotesk"')]);
    const roles = $$('[data-role]').reverse().map((li) => ({
      company: $('[data-company]', li).textContent, title: $('[data-title]', li).textContent, dates: $('[data-dates]', li).textContent, now: li.dataset.now,
    }));
    scene = await createScene({
      canvas: $('#stage'), labels: $('#labels'), roles, mediaURL, onOpen: openMedia,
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
  if (save) { try { localStorage.setItem('jv-view', view); } catch (e) { /* private mode */ } }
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
  scene.jump(place()); scene.play();
  document.body.classList.add('ready');
}

function currentPageSection() {
  return sections.filter((s) => s.el.getBoundingClientRect().top < innerHeight * .4).pop()?.id;
}

function goTo(id, instant) {
  const s = sections.find((c) => c.id === id); if (!s) return;
  scrollTo({ top: s.at / LENGTH * range(), behavior: instant ? 'instant' : 'smooth' });
}

addEventListener('scroll', () => { if (root.dataset.view === 'scene') scene?.setGoal(place()); }, { passive: true });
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
const viewer = $('#viewer');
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
    form.reset(); status.textContent = 'Sent. Thank you.';
  } catch (err) {
    status.textContent = 'That did not send. Please email me instead.';
  }
  button.disabled = false;
});

// ---------------------------------------------------------------- start

if (root.dataset.view === 'scene') {
  history.scrollRestoration = 'manual';
  showChapters(0);
  setView('scene', false).then(() => { const id = location.hash.slice(1); if (id && scene) { goTo(id, true); scene.jump(place()); } });
}
window.__scene = () => scene;
