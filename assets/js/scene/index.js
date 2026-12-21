// Renderer, lights, lens and the frame loop. Scroll position in, picture out.
import * as T from '../../vendor/three.min.js';
import { CAMERA, LIGHT, LENGTH } from './timeline.js';
import { clamp, lerp, ease, span } from './util.js';
import { buildBoard } from './board.js';
import { processor, automation, telemetry, lens, scripting, memory, laptop } from './parts.js';

const DAY = new T.Color('#d6d6d2'), NIGHT = new T.Color('#0f1113');
const FOV = 30;

export async function createScene({ canvas, labels, roles, mediaURL, onLight, onOpen }) {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const lowPower = coarse || (navigator.hardwareConcurrency || 8) <= 4;

  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.NoToneMapping;
  renderer.info.autoReset = false;

  const scene = new T.Scene();
  scene.background = new T.Color().copy(DAY);
  const camera = new T.PerspectiveCamera(FOV, 1, .1, 200);
  scene.environment = studio(renderer);

  const key = new T.DirectionalLight(0xfff6ea, 2.6);
  key.position.set(-12, 24, 9); key.castShadow = true;
  key.shadow.mapSize.setScalar(lowPower ? 1536 : 3072);
  Object.assign(key.shadow.camera, { left: -19, right: 19, top: 17, bottom: -17, near: 1, far: 60 });
  key.shadow.radius = 5; key.shadow.normalBias = .03; key.shadow.bias = -.0004;
  const lamp = new T.PointLight(0xdfe8ff, 0, 40, 1.6);
  scene.add(key, lamp);

  const floor = new T.Mesh(new T.PlaneGeometry(200, 200), new T.ShadowMaterial({ opacity: .22 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -2.4; floor.receiveShadow = true;
  scene.add(floor);

  // ---- services the parts use
  let dirty = true, running = false;
  const tags = [], videos = [], clickable = [];
  const loadImage = (path) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = mediaURL(path); });
  const ctx = {
    lowPower, roles, clickable,
    invalidate: () => { dirty = true; },
    image: loadImage,
    label(text, from, to, align = 'right') {
      const el = document.createElement('span'); el.textContent = text; el.dataset.align = align; labels.append(el);
      const tag = { el, from, to, pos: new T.Vector3() }; tags.push(tag); return tag;
    },
    async texture(image, video, from, to) {
      let tex;
      if (video) {
        const v = document.createElement('video');
        Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'auto' });
        const poster = await loadImage(`${video}-poster.webp`).catch(() => null);
        v.src = mediaURL(v.canPlayType('video/mp4') ? `${video}.mp4` : `${video}.webm`);
        if (poster) { tex = new T.CanvasTexture(poster); }
        tex ||= new T.VideoTexture(v);
        const entry = { v, from, to, poster: tex, live: false };
        videos.push(entry);
        v.addEventListener('playing', () => { entry.live = true; }, { once: true });
      } else tex = new T.CanvasTexture(await loadImage(image));
      tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
      return tex;
    },
  };

  const rig = new T.Group(); scene.add(rig);
  const board = buildBoard(lowPower);
  const parts = [processor, automation, telemetry, lens, scripting, memory].map((f) => f(ctx));
  rig.add(board.group, ...parts.map((p) => p.group));
  const machine = laptop(); scene.add(machine.group);

  // ---- picture: HDR buffer with depth, soft focus, bloom, tone map
  const size = new T.Vector2();
  const hdr = { type: T.HalfFloatType, samples: 4 };
  const main = new T.WebGLRenderTarget(4, 4, { ...hdr, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType) });
  const soft = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType });
  const focusMat = new T.ShaderMaterial(focusShader(camera));
  const quad = new T.FullScreenQuad(focusMat);
  const bloom = new T.UnrealBloomPass(new T.Vector2(256, 256), .3, .55, .9);
  const output = new T.OutputPass(); output.renderToScreen = true;
  let dpr = Math.min(devicePixelRatio || 1, lowPower ? 1.5 : 1.75), focusOn = !coarse, bloomOn = true;

  let vw = 1, vh = 1;
  function resize() {
    vw = canvas.clientWidth || innerWidth; vh = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(dpr); renderer.setSize(vw, vh, false);
    renderer.getDrawingBufferSize(size);
    main.setSize(size.x, size.y); soft.setSize(size.x, size.y); bloom.setSize(size.x / 2, size.y / 2);
    focusMat.uniforms.uPx.value.set(1 / size.x, 1 / size.y); focusMat.uniforms.uMax.value = 9 * size.y / 1000;
    camera.aspect = vw / vh; dirty = true;
  }

  // ---- state for a point on the timeline
  const pos = new T.Vector3(), tgt = new T.Vector3(), v3 = new T.Vector3();
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  let light = 1, now = 0;

  function pose(t, time) {
    now = t;
    light = track1(LIGHT, t);
    const power = ease(t, 7.1, 7.8);
    board.update(t, power * (1 - light), time);
    parts.forEach((p) => p.update(t, time));
    machine.update(t);
    // Everything settles into the case before the keyboard deck closes over it.
    rig.scale.y = lerp(1, .3, ease(t, 23.1, 23.8));
    rig.visible = t < 24.3;

    const k = path(t);
    const portrait = clamp((1.15 - camera.aspect) / .6);
    const zoom = lerp(1, k[7], portrait) * (camera.aspect > 1.15 ? 1 + clamp(1.7 - camera.aspect) * .28 : 1.08);
    tgt.set(k[3], k[4], k[5]); pos.set(k[0], k[1], k[2]).sub(tgt).multiplyScalar(zoom).add(tgt);
    camera.position.copy(pos);
    camera.lookAt(tgt);
    const sway = 1 - span(t, 24.6, 25.2);
    camera.translateX(pointer.sx * .35 * sway); camera.translateY(-pointer.sy * .22 * sway); camera.lookAt(tgt);
    // Slide the picture sideways (or up, on tall screens) to leave room for the words.
    const side = k[6];
    camera.setViewOffset(vw, vh, -side * vw * .2 * (1 - portrait), Math.abs(side) * vh * .17 * portrait, vw, vh);
    camera.updateMatrixWorld();

    scene.background.copy(NIGHT).lerp(DAY, light);
    scene.environmentIntensity = lerp(.27, .82, light);
    key.intensity = lerp(.12, 2.6, light);
    lamp.intensity = lerp(120, 0, light); lamp.position.set(tgt.x - 3, 7.5, tgt.z + 2.5);
    floor.material.opacity = lerp(0, .24, light);
    bloom.strength = lerp(.42, 0, light);
    focusMat.uniforms.uFocus.value = pos.distanceTo(tgt);
    focusMat.uniforms.uAmount.value = lerp(1, .15, span(t, 22.3, 23));
    focusMat.uniforms.uShade.value = lerp(.35, .16, light);

    for (const g of tags) {
      const on = span(t, g.from, g.from + .2) * (1 - span(t, g.to - .2, g.to));
      if (on !== g.on) { g.on = on; g.el.style.opacity = on; g.el.style.visibility = on ? 'visible' : 'hidden'; }
      if (!on) continue;
      v3.copy(g.pos).project(camera);
      g.width ||= g.el.offsetWidth;
      const over = g.el.dataset.align === 'right' ? g.width + 34 : g.width / 2 + 8;
      const x = Math.min((v3.x + 1) / 2 * vw, vw - over);
      g.el.style.transform = `translate(${x.toFixed(1)}px, ${((1 - v3.y) / 2 * vh).toFixed(1)}px)`;
    }
    for (const e of videos) {
      const on = t > e.from - .3 && t < e.to + .2 && running;
      if (on && e.v.paused && !e.asked) { e.asked = true; e.v.play().catch(() => {}).finally(() => { e.asked = false; }); }
      if (!on && !e.v.paused) e.v.pause();
      if (e.live && !e.done) swapPoster(e);
    }
    onLight?.(light);
  }

  // The poster image holds the screen until the recording is actually playing.
  function swapPoster(e) {
    const owner = clickable.find(({ mesh }) => mesh.material.map === e.poster);
    if (!owner) return;
    const vt = new T.VideoTexture(e.v); vt.colorSpace = T.SRGBColorSpace;
    owner.mesh.material.map = vt; e.poster.dispose(); e.done = true;
  }

  function draw() {
    renderer.info.reset();
    const post = focusOn || bloomOn;
    renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, camera);
    let buf = main;
    if (focusOn) {
      focusMat.uniforms.tColor.value = main.texture; focusMat.uniforms.tDepth.value = main.depthTexture;
      renderer.setRenderTarget(soft); quad.render(renderer); buf = soft;
    }
    if (post && bloomOn && light < .98) { bloom.render(renderer, null, buf, 0, false); }
    renderer.toneMapping = T.NeutralToneMapping; renderer.setRenderTarget(null);
    output.render(renderer, null, buf, 0, false);
    renderer.toneMapping = T.NoToneMapping;
  }

  // ---- loop
  let goal = 0, cur = null, prev = 0, slow = 0, frames = 0;
  function frame(ms) {
    if (!running) return;
    requestAnimationFrame(frame);
    const raw = (ms - prev) / 1000; prev = ms;
    const dt = Math.min(raw, 1 / 20);
    if (cur === null) cur = goal;
    const step = 1 - Math.exp(-dt * 6.5);
    const before = cur; cur += (goal - cur) * step;
    if (Math.abs(goal - cur) < .0005) cur = goal;
    pointer.sx += (pointer.x - pointer.sx) * step * .5; pointer.sy += (pointer.y - pointer.sy) * step * .5;
    const swaying = Math.abs(pointer.x - pointer.sx) + Math.abs(pointer.y - pointer.sy) > .004;
    const moving = before !== cur;
    if (!(dirty || moving || swaying || light < .999) || cur > 25.75 && !moving && !dirty) return;
    dirty = false;
    pose(cur, ms / 1000); draw();
    api.onframe?.(cur);
    // Step quality down if the device cannot keep up; never step scenery down.
    if (raw < .25) { slow += raw; frames++; }
    if (frames === 45) {
      const avg = slow / frames; slow = frames = 0;
      if (avg > .026) {
        if (focusOn) focusOn = false;
        else if (dpr > .8) { dpr = Math.max(.75, dpr * .8); resize(); }
        else bloomOn = false;
      }
    }
  }

  // ---- pointer: slight parallax, and photos open when clicked
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  const hit = (e) => {
    ndc.set(e.clientX / vw * 2 - 1, 1 - e.clientY / vh * 2); ray.setFromCamera(ndc, camera);
    const live = clickable.filter((c) => now > c.from + .4 && now < c.to && c.mesh.parent.parent.visible).map((c) => c.mesh);
    return ray.intersectObjects(live, false)[0]?.object.userData.media;
  };
  const move = (e) => {
    if (e.pointerType !== 'mouse') return;
    pointer.x = e.clientX / vw * 2 - 1; pointer.y = e.clientY / vh * 2 - 1;
    canvas.style.cursor = hit(e) ? 'zoom-in' : '';
  };
  const click = (e) => { const m = hit(e); if (m) onOpen?.(m); };
  addEventListener('pointermove', move, { passive: true });
  canvas.addEventListener('click', click);
  let lastW = innerWidth;
  const onResize = () => { if (coarse && innerWidth === lastW) return; lastW = innerWidth; resize(); };
  addEventListener('resize', onResize);
  const onVis = () => (document.hidden ? api.pause() : api.active && api.play());
  document.addEventListener('visibilitychange', onVis);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); api.onlost?.(); });

  resize();

  const api = {
    active: false,
    setGoal(t) { goal = clamp(t, 0, LENGTH); },
    jump(t) { goal = cur = clamp(t, 0, LENGTH); dirty = true; },
    play() { api.active = true; if (running || document.hidden) return; running = true; prev = performance.now(); resize(); requestAnimationFrame(frame); },
    pause() { running = false; videos.forEach((e) => e.v.pause()); },
    stop() { api.active = false; api.pause(); },
    // Draw one exact frame. Used for the first paint and for tests.
    still(t, time = 1) { goal = cur = t; pose(t, time); draw(); return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; },
    resize,
  };
  return api;
}

// ---------------------------------------------------------------- interpolation

const KEYS = CAMERA.map(([t, p, g, side, zoom]) => ({ t, v: [...p, ...g, side, zoom] }));
// Smooth curve through every camera key, with gentle speed changes at each.
function path(t) {
  let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++;
  const a = KEYS[Math.max(0, i - 1)], b = KEYS[i], c = KEYS[i + 1], d = KEYS[Math.min(KEYS.length - 1, i + 2)];
  const h = c.t - b.t, u = clamp((t - b.t) / h), u2 = u * u, u3 = u2 * u;
  return b.v.map((_, n) => {
    const m1 = slope(a, b, c, n) * h, m2 = slope(b, c, d, n) * h;
    return (2 * u3 - 3 * u2 + 1) * b.v[n] + (u3 - 2 * u2 + u) * m1 + (3 * u2 - 2 * u3) * c.v[n] + (u3 - u2) * m2;
  });
}
// Monotone slopes: the camera never overshoots a key.
function slope(a, b, c, n) {
  if (a === b || b === c) return 0;
  const l = (b.v[n] - a.v[n]) / (b.t - a.t), r = (c.v[n] - b.v[n]) / (c.t - b.t);
  return l * r <= 0 ? 0 : 2 * l * r / (l + r);
}
function track1(keys, t) {
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) return lerp(keys[i - 1][1], keys[i][1], ease(t, keys[i - 1][0], keys[i][0]));
  return keys[keys.length - 1][1];
}

// ---------------------------------------------------------------- studio reflections

function studio(renderer) {
  const s = new T.Scene(); s.background = new T.Color(.34, .34, .335);
  const panel = (w, h, x, y, z, i, c = 0xffffff) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(11, 7, -4, 10, -3, 7);
  panel(3, 12, -12, 5, 4, 4.5, 0xfff1df);
  panel(3, 12, 12, 5, -2, 3.2, 0xe4eeff);
  panel(14, 2, 0, 4, -13, 5);
  panel(8, 1.2, 4, 7, 11, 2.5);
  const gen = new T.PMREMGenerator(renderer);
  const env = gen.fromScene(s, .035).texture; gen.dispose();
  return env;
}

// ---------------------------------------------------------------- soft focus, like a macro lens

function focusShader(camera) {
  return {
    uniforms: {
      tColor: { value: null }, tDepth: { value: null }, uPx: { value: new T.Vector2() }, uMax: { value: 9 },
      uFocus: { value: 10 }, uAmount: { value: 1 }, uShade: { value: .2 }, uNear: { value: camera.near }, uFar: { value: camera.far },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      varying vec2 vUv; uniform sampler2D tColor, tDepth; uniform vec2 uPx; uniform float uMax, uFocus, uAmount, uShade, uNear, uFar;
      float dist(vec2 uv){ float d = texture2D(tDepth, uv).r; return uNear * uFar / (uFar - d * (uFar - uNear)); }
      float coc(float z){ return clamp((abs(1.0 / uFocus - 1.0 / z) * uFocus - .14) * 2.1, 0.0, 1.0) * uMax * uAmount; }
      void main(){
        float z0 = dist(vUv), r0 = coc(z0);
        vec3 sum = texture2D(tColor, vUv).rgb; float n = 1.0;
        for (int i = 1; i < 34; i++) {
          float a = float(i) * 2.39996, r = sqrt(float(i) / 34.0) * uMax;
          vec2 q = vUv + vec2(cos(a), sin(a)) * r * uPx;
          float z = dist(q), c = coc(z); if (z > z0) c = min(c, r0 * 1.2);
          float w = smoothstep(r - 1.5, r + .5, c) ;
          sum += min(texture2D(tColor, q).rgb, vec3(6.0)) * w; n += w;
        }
        vec2 v = vUv - .5;
        gl_FragColor = vec4(sum / n * (1.0 - uShade * dot(v, v) * 2.0), 1.0);
      }`,
  };
}
