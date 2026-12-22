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
- Where scrolling catches and settles: `STOPS` in `timeline.js`, and the timings at the top of `assets/js/scroll.js`
- The example screens, tool tiles and scanned card: `assets/js/scene/screens.js`

The camera keys say what must fit in the picture, not how far away to stand. The distance comes from the space the words leave free, so a new screen size needs no new camera path.

The same HTML drives two views. 3D is always the default; people who ask their device for reduced motion get it without the drifting and easing. "Page view" is a plain page with every detail, and takes over when a browser has no WebGL.
