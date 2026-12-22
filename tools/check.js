// Opens the built site the way visitors do and fails if anyone would miss the 3D view.
// Runs before every launch. Waits are long because the machine draws without a graphics card.
// By hand: node tools/check.js http://127.0.0.1:4100/
const playwright = require('playwright');
const url = process.argv[2] || 'http://127.0.0.1:4100/';
const only = process.argv[3];
const DESKTOP = { viewport: { width: 840, height: 480 } };
const PHONE = { viewport: { width: 390, height: 745 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };
const root = (page, key) => page.evaluate((k) => document.documentElement.dataset[k], key);
const until = (page, fn, arg, timeout = 60000) => page.waitForFunction(fn, arg, { polling: 150, timeout });
const at = (page, id) => until(page, (i) => document.documentElement.dataset.at === i, id, 45000);
const noWebGL = () => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...a) { return /webgl/.test(kind) ? null : get.call(this, kind, ...a); }; };
const expect = (what, got, want) => { if (got !== want) throw new Error(`${what}: expected ${want}, got ${got}`); };

async function started(page, mode) {
  await until(page, () => document.documentElement.dataset.mode);
  expect('mode', await root(page, 'mode'), mode);
  expect('view', await root(page, 'view'), mode === 'none' ? 'page' : 'scene');
  expect('3D button shown', await page.isVisible('[data-view-toggle]'), true);
  expect('sideways overflow', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
}
async function flick(page, client, up = true) {
  const y = up ? 560 : 200, d = up ? -40 : 40;
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y }] });
  for (let i = 1; i <= 6; i++) { await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: y + i * d }] }); await page.waitForTimeout(12); }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

const checks = {
  'desktop opens in 3D': [DESKTOP, null, async (p) => {
    await started(p, 'full');
    await p.click('.turn [data-on]'); await at(p, 'about');
    await p.click('.bar a[href="#experience"]'); await at(p, 'experience');
    await p.click('[data-view-toggle]'); expect('view', await root(p, 'view'), 'page');
    await p.click('[data-view-toggle]'); expect('view', await root(p, 'view'), 'scene');
  }],
  'desktop wheel stops at sections': [DESKTOP, null, async (p) => {
    await started(p, 'full'); await p.mouse.move(400, 300); await p.mouse.wheel(0, 700); await at(p, 'about');
  }],
  'phone opens in 3D, one swipe is one section': [PHONE, null, async (p, c) => {
    await started(p, 'lite'); const client = await c.newCDPSession(p);
    await flick(p, client); await at(p, 'about');
    await flick(p, client); await at(p, 'delivery');
    await flick(p, client, false); await at(p, 'about');
    await p.tap('.turn [data-on]'); await at(p, 'delivery');
    await p.tap('.bar a[href="#contact"]'); await at(p, 'contact');
    await p.fill('#c-message', 'hello'); expect('typing', await p.inputValue('#c-message'), 'hello');
  }],
  'each job gets its own stop': [PHONE, null, async (p) => {
    await started(p, 'lite'); await p.tap('.bar a[href="#experience"]'); await at(p, 'experience');
    const jobs = await p.locator('.jobs [data-role] [data-company]').allTextContents();
    for (const [i, name] of jobs.reverse().entries()) {
      if (i) await p.tap('.turn [data-on]');
      await until(p, (n) => document.querySelector('.jobs [data-current] [data-company]')?.textContent === n, name, 45000);
      expect('section', await root(p, 'at'), 'experience'); await p.waitForTimeout(1500);
    }
  }],
  'the Lexus loads': [PHONE, null, async (p) => {
    await started(p, 'lite'); await until(p, () => __scene().car); expect('car', await p.evaluate(() => __scene().car), 'lexus');
  }],
  'the Lexus file is missing': [DESKTOP, null, async (p) => {
    await started(p, 'full'); await until(p, () => __scene().car); expect('car', await p.evaluate(() => __scene().car), 'stand-in');
    await p.click('.steps a[href="#telemetry"]'); await at(p, 'telemetry');
  }, (p) => p.route('**/*.glb*', (r) => r.abort())],
  'privacy browser that blanks pixel reads': [DESKTOP, () => { WebGL2RenderingContext.prototype.readPixels = () => {}; WebGLRenderingContext.prototype.readPixels = () => {}; }, (p) => started(p, 'full')],
  'one out-of-date cached file': [DESKTOP, null, (p) => started(p, 'full'), async (p) => {
    let first = true;
    await p.route('**/scene/util.js*', (r) => { if (!first) return r.continue(); first = false; return r.fulfill({ body: 'export const old = 1;', contentType: 'text/javascript' }); });
  }],
  'browser drops the scene': [DESKTOP, null, async (p) => {
    await started(p, 'full');
    await p.evaluate(() => { const old = document.querySelector('#stage'); window.__old = old; old.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); });
    await until(p, () => document.querySelector('#stage') !== window.__old && window.__scene()); await started(p, 'full');
  }],
  'phone without WebGL gets the drawn frames': [PHONE, noWebGL, async (p, c) => {
    await started(p, 'film'); const client = await c.newCDPSession(p); await flick(p, client); await at(p, 'about');
  }],
  'desktop without WebGL gets the page': [DESKTOP, noWebGL, async (p) => {
    await started(p, 'none'); expect('sections', await p.locator('main h2:visible').count(), 8);
  }],
  'an older saved copy updates itself': [DESKTOP, null, async (p) => {
    await until(p, () => sessionStorage.getItem('jv-newest') === '9'); await started(p, 'full');
    expect('page loads', p.loads, 2);
  }, async (p) => {
    p.loads = 0; p.on('request', (r) => { if (r.isNavigationRequest()) p.loads++; });
    await p.route('**/version.json*', (r) => r.fulfill({ body: '{"v":"9"}', contentType: 'application/json' }));
  }],
  'every picture loads, and one scroll plays slowly': [DESKTOP, null, async (p) => {
    const missing = []; p.on('response', (r) => { if (r.status() >= 400) missing.push(r.url()); });
    await started(p, 'full');
    // Notches a fifth of a second apart are ordinary scrolling, not a hurry.
    await p.mouse.move(400, 300); const began = Date.now();
    for (let i = 0; i < 5; i++) { await p.mouse.wheel(0, 120); await p.waitForTimeout(200); }
    await at(p, 'about'); if (Date.now() - began < 2000) throw new Error('the first transition is too fast to watch');
    for (const id of ['telemetry', 'vision', 'scripting']) { await p.click(`.steps a[href="#${id}"]`); await at(p, id); await p.waitForTimeout(2500); }
    expect('missing files', missing.join(' '), '');
  }],
  'web fonts blocked': [DESKTOP, null, (p) => started(p, 'full'), (p) => p.route('**/*.woff2', (r) => r.abort())],
};

(async () => {
  const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let failed = 0; const queue = Object.entries(checks).filter(([name]) => !only || name.includes(only));
  const work = async () => {
    for (let job; (job = queue.shift());) {
      const [name, [options, init, run, before]] = job, began = Date.now();
      const context = await browser.newContext(options), page = await context.newPage(), errors = [], notes = [];
      page.on('console', (m) => { if (m.text().startsWith('3D view:')) notes.push(m.text().slice(0, 600)); });
      page.on('pageerror', (e) => errors.push(e.message));
      try {
        if (init) await page.addInitScript(init);
        if (before) await before(page);
        await page.goto(url); await run(page, context);
        if (errors.length && !before) throw new Error(errors.join('; '));
        console.log(`ok    ${name} (${((Date.now() - began) / 1000).toFixed(1)}s)`);
      } catch (e) { failed++; console.log(`FAIL  ${name}\n      ${e.message.split('\n')[0]}${notes.map((n) => `\n      ${n}`).join('')}`); }
      await context.close();
    }
  };
  await Promise.all([work(), work()]);
  await browser.close(); process.exit(failed ? 1 : 0);
})();
