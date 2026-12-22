# devfolio

Joshua Valle's portfolio. A Jekyll site where scrolling builds a circuit board into a finished laptop, and each project is a part of it.

## Run it

```
bundle install
bundle exec jekyll serve --port 4100 --config _config.yml,_config.preview.yml
```

Then open http://127.0.0.1:4100. The preview config stops the contact form from sending.

## Change things

- Words, roles and projects: `_data/*.yml`
- When things happen, and the camera path: `assets/js/scene/timeline.js`
- The board, its parts, and the lighting: `assets/js/scene/`
- Layout and type: `_layouts/site.html`, `assets/css/site.css`
- Three.js is bundled in `assets/vendor`. `tools/three-entry.js` has the rebuild command.
- Where scrolling settles: `STOPS` in `timeline.js`
- How fast the build plays, and how much faster for someone in a hurry: the numbers at the top of `assets/js/travel.js`
- The example screens, tool tiles and scanned card: `assets/js/scene/screens.js`

The camera keys say what must fit in the picture, not how far away to stand. The distance comes from the space the words leave free, so a new screen size needs no new camera path.

The same HTML drives two views. 3D is always the default; people who ask their device for reduced motion get it without the drifting and easing. "Page view" is a plain page with every detail, for anyone who prefers it.

If the full scene cannot start, or the browser drops it, the site tries a lighter version, then pre-drawn frames on upright phones (`assets/media/film`), then the page. Open the site with `?check` on the end of the address to see which one a device got, and why. One scroll or one swipe moves one stop (`assets/js/scroll.js`, `assets/js/swipe.js`), and phones start with the lighter scene.

Every launch gives each script, style and picture a new address (`?v=`), and the page compares itself with `version.json` when it opens, so a returning browser never mixes old files with new ones.

Before every launch, `tools/check.js` opens the built site as a desktop, a phone, a privacy browser and others, and stops the launch if 3D does not start. Run it yourself with `node tools/check.js http://127.0.0.1:4100/` (needs Playwright).

After changing the scene, redraw the frames with `node tools/film.js http://127.0.0.1:4100/`.

The car in the telemetry section is `assets/media/car/lexus-is250.glb`, based on “2014 Lexus IS F-Sport (XE30)” by supercarmodels on Sketchfab (CC Attribution, modified). Keep the credit on the page. If the file cannot load, the scene draws a simpler car instead.

To show another job as a memory module, give it an `added` label in `_data/experience.yml`, raise `JOBS.count` in `assets/js/scene/timeline.js`, and move the later times in `timeline.js`, `parts.js` and `index.js` along by `JOBS.gap`. A new length also has to go in `assets/css/site.css` (body height), `tools/film.js` and `assets/js/film.js`.
