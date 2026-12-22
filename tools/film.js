// Redraw assets/media/film after changing the scene. Needs Playwright and a running local site:
//   node tools/film.js http://127.0.0.1:4100/ [part parts]
const { chromium } = require('playwright');
const [url, part = 0, parts = 1] = process.argv.slice(2);
const FRAMES = 250, LENGTH = 37.35, OUT = `${__dirname}/../assets/media/film`;
(async () => {
  require('fs').mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1.5 });
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  await page.goto(url);
  await page.waitForFunction(() => window.__scene && __scene(), null, { polling: 200 });
  await page.addStyleTag({ content: '*{transition:none!important}main,.bar,.steps,.turn,.turn *,#scrim{visibility:hidden!important}main *{visibility:hidden!important}#stage{opacity:1!important}' });
  // Frame the subjects for a phone whose browser bars take some height. The extra
  // picture below is there for taller screens.
  await page.addStyleTag({ content: 'main{bottom:99px!important}' });
  await page.evaluate(() => __scene().refit());
  await page.waitForFunction(() => __scene().car === 'lexus', null, { polling: 200, timeout: 60000 });
  // Pictures load a little ahead of the moment they appear.
  for (let t = 0; t < LENGTH; t += 2) { await page.evaluate((x) => { __scene().still(x); }, t); await page.waitForTimeout(250); }
  for (let i = Number(part); i < FRAMES; i += Number(parts)) {
    const t = i * LENGTH / (FRAMES - 1);
    await page.evaluate((x) => { const s = __scene(); s.still(x, x * 1.3); s.onframe(x); }, t);
    await page.screenshot({ path: `${OUT}/${String(i).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 60 });
  }
  await browser.close();
})();
