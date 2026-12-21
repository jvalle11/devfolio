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

The same HTML drives two views. "Page view" is a plain page with every detail, and is the default for people who ask their device for reduced motion, or whose browser has no WebGL.
