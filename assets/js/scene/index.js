// Renderer, lights, lens and the frame loop. Scroll position in, picture out.
import * as T from '../../vendor/three.min.js';
import { CAMERA, CHAPTERS, LIGHT, LENGTH } from './timeline.js';
import { clamp, lerp, ease, span, track1 } from './util.js';
import { mat } from './kit.js';
import { buildBoard } from './board.js';
import { processor, automation, telemetry, lens, scripting, memory, laptop } from './parts.js';

const DAY = new T.Color('#d6d6d2'), NIGHT = new T.Color('#0f1113');
const FOV = 30;

// `lite` draws straight to the screen, with no HDR buffer or glow, for weaker or fussier GPUs.
export async function createScene({ canvas, labels, roles, tools, person, freeArea, calm, lite, mediaURL, onLight, onOpen }) {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const lowPower = lite || coarse || (navigator.hardwareConcurrency || 8) <= 4;

  const renderer = new T.WebGLRenderer({ canvas, antialias: !!lite, powerPreference: lite ? 'default' : 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = lite ? T.NeutralToneMapping : T.NoToneMapping;
  renderer.info.autoReset = false;

  // Lacquer and thin-film shine are the costliest part of each pixel.
  if (lite) for (const m of Object.values(mat)) { if (m.clearcoat) m.clearcoat = 0; if (m.iridescence) m.iridescence = 0; }

  const scene = new T.Scene();
  scene.background = new T.Color().copy(DAY);
  const camera = new T.PerspectiveCamera(FOV, 1, .1, 200);
  scene.environment = studio(renderer);

  const key = new T.DirectionalLight(0xfff6ea, 2.6);
  key.position.set(-12, 24, 9); key.castShadow = true;
  key.shadow.mapSize.setScalar(lite ? 1024 : lowPower ? 1536 : 3072);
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
    lowPower, lite: !!lite, roles, person, clickable, dark: 0, env: scene.environment,
    async model(path) {
      const loader = new T.GLTFLoader(); loader.setMeshoptDecoder(T.MeshoptDecoder);
      return (await loader.loadAsync(mediaURL(path))).scene;
    },
    prepare: (object) => warm(object),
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
  const board = buildBoard(lowPower, tools);
  const parts = [processor, automation, telemetry, lens, scripting, memory].map((f) => f(ctx));
  rig.add(board.group, ...parts.map((p) => p.group));
  const machine = laptop(ctx); scene.add(machine.group);

  // ---- picture: HDR buffer with depth, soft focus, bloom, tone map
  const size = new T.Vector2();
  let dpr = Math.min(devicePixelRatio || 1, lowPower ? 1.5 : 1.75), focusOn = !coarse && !lite, bloomOn = !lite;
  // Only soft focus reads depth. Phones skip it, so they never allocate the texture.
  const main = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4, ...(focusOn && { depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType) }) });
  const soft = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType });
  const focusMat = new T.ShaderMaterial(focusShader(camera));
  const quad = new T.FullScreenQuad(focusMat);
  const bloom = new T.UnrealBloomPass(new T.Vector2(256, 256), .3, .55, .9);
  const output = new T.OutputPass(); output.renderToScreen = true;

  let vw = 1, vh = 1, path = () => [];
  // Free screen area for each chapter, measured from the real text, as fractions.
  function layout() {
    const areas = Object.fromEntries(CHAPTERS.map((c) => [c.id, freeArea(c.id, vw, vh)]));
    const all = freeArea(null, vw, vh);
    // Name tags keep their size on a small screen, so the tools need room beside them.
    path = curve(CAMERA.map(([t, p, g, w, h, id]) => {
      const area = areas[id] || all, px = area[2] * vw, tag = vw < 600 ? 70 : 105;
      const room = id === 'automation' ? w * tag / Math.max(80, px - tag) : 0;
      return { t, v: [p[0] - g[0], p[1] - g[1], p[2] - g[2], g[0] + room / 2, g[1], g[2], w + room, h, ...area] };
    }));
  }
  function resize() {
    vw = canvas.clientWidth || innerWidth; vh = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(dpr); renderer.setSize(vw, vh, false);
    renderer.getDrawingBufferSize(size);
    if (!lite) { main.setSize(size.x, size.y); bloom.setSize(size.x / 2, size.y / 2); }
    if (focusOn) soft.setSize(size.x, size.y);
    focusMat.uniforms.uPx.value.set(1 / size.x, 1 / size.y); focusMat.uniforms.uMax.value = 9 * size.y / 1000;
    camera.aspect = vw / vh; layout(); dirty = true;
  }

  // ---- state for a point on the timeline
  const pos = new T.Vector3(), tgt = new T.Vector3(), v3 = new T.Vector3();
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  let light = 1, now = 0;

  function pose(t, time) {
    now = t;
    light = track1(LIGHT, t);
    const power = ease(t, 10.5, 11.1); ctx.dark = 1 - light;
    board.update(t, power * (1 - light), time);
    parts.forEach((p) => p.update(t, time));
    machine.update(t);
    // Everything settles into the case before the keyboard deck closes over it.
    rig.scale.y = lerp(1, .3, ease(t, 33.45, 34.15));
    rig.visible = t < 34.75;

    // Aim, then back off until the subject fits the space the words leave free.
    const k = path(t);
    tgt.set(k[3], k[4], k[5]); pos.set(k[0], k[1], k[2]).normalize();
    const [fx, fy, fw, fh] = [k[8], k[9], k[10], k[11]];
    const tan = Math.tan(FOV * Math.PI / 360) * 2;
    const back = Math.max(k[7] / (tan * fh), k[6] / (tan * camera.aspect * fw));
    camera.near = Math.max(.08, back * .06); camera.far = back + 160; camera.updateProjectionMatrix();
    focusMat.uniforms.uNear.value = camera.near; focusMat.uniforms.uFar.value = camera.far;
    camera.position.copy(pos).multiplyScalar(back).add(tgt); camera.lookAt(tgt);
    const sway = calm ? 0 : (1 - span(t, 35.15, 35.75)) * back * .014;
    camera.translateX(pointer.sx * sway * 1.4); camera.translateY(-pointer.sy * sway); camera.lookAt(tgt);
    camera.setViewOffset(vw, vh, (.5 - fx - fw / 2) * vw, (.5 - fy - fh / 2) * vh, vw, vh);
    camera.updateMatrixWorld();

    scene.background.copy(NIGHT).lerp(DAY, light);
    scene.environmentIntensity = lerp(.27, .82, light);
    key.intensity = lerp(.12, 2.6, light);
    // Higher and softer over the car, whose lacquer would mirror it as a hot spot.
    const shiny = ease(t, 13.7, 14.6) * (1 - ease(t, 18, 18.7));
    lamp.intensity = lerp(lerp(120, 95, shiny), 0, light); lamp.position.set(tgt.x - 3 + shiny * 5, 7.5 + shiny * 5, tgt.z + 2.5 - shiny * 4);
    floor.material.opacity = lerp(0, .24, light);
    bloom.strength = lerp(.42, 0, light);
    focusMat.uniforms.uFocus.value = camera.position.distanceTo(tgt);
    focusMat.uniforms.uAmount.value = lerp(1, .15, span(t, 32.85, 33.45));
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

  // Shadows only change when something moves, and barely show with the lights out.
  let shadowTick = 0, moving = false, fresh = true;
  renderer.shadowMap.autoUpdate = false;
  function draw() {
    renderer.info.reset();
    renderer.shadowMap.needsUpdate = fresh || (moving && shadowTick++ % (lite || light < .5 ? 2 : 1) === 0); fresh = false;
    if (lite) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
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

  // Get every material and picture onto the graphics card while nothing is moving, so
  // nothing stalls the first time it comes into view.
  async function warm(object = scene) {
    try {
      renderer.setRenderTarget(lite ? null : main);
      const done = renderer.compileAsync(object, camera, scene);
      renderer.setRenderTarget(null); await done;
      const maps = new Set();
      object.traverse((o) => { for (const m of [o.material].flat()) if (m?.map && !m.map.isVideoTexture) maps.add(m.map); });
      for (const map of maps) {
        await new Promise((ok) => setTimeout(ok, 40));
        while (moving) await new Promise((ok) => setTimeout(ok, 200));
        if (renderer.getContext().isContextLost()) return;
        renderer.initTexture(map);
      }
    } catch (e) { /* only a head start; everything still loads when it is needed */ }
  }

  // ---- loop
  let goal = 0, cur = null, prev = 0, slow = 0, frames = 0, tight = false, eased = null, capped = false, drawn = 0;
  function frame(ms) {
    if (!running) return;
    requestAnimationFrame(frame);
    const raw = (ms - prev) / 1000; prev = ms;
    const dt = Math.min(raw, 1 / 20);
    if (cur === null) cur = goal;
    const step = calm ? 1 : 1 - Math.exp(-dt * (tight ? 22 : 6.5));
    const before = cur; cur += (goal - cur) * step;
    if (Math.abs(goal - cur) < .0005) cur = goal;
    pointer.sx += (pointer.x - pointer.sx) * step * .5; pointer.sy += (pointer.y - pointer.sy) * step * .5;
    const swaying = Math.abs(pointer.x - pointer.sx) + Math.abs(pointer.y - pointer.sy) > .004;
    // One more frame as things come to rest, with fresh shadows.
    if (moving && before === cur) dirty = true;
    moving = before !== cur;
    if (!(dirty || moving || swaying || (light < .999 && !calm)) || cur > LENGTH - .3 && !moving && !dirty) return;
    // Ambient motion alone looks the same at 30 frames a second, at half the work or less.
    if (!moving && !dirty && !swaying) { if (ms - drawn < 30) return; }
    drawn = ms; if (dirty) fresh = true; dirty = false;
    pose(cur, ms / 1000); draw();
    api.onframe?.(cur);
    // Step quality down if the device cannot keep up; never step scenery down.
    if (raw < .25 && moving && !capped) { slow += raw; frames++; }
    if (frames === 45) {
      const avg = slow / frames; slow = frames = 0;
      if (avg > .026) {
        // Fewer pixels made no difference, so the device is holding the rate itself
        // (low power mode does): give the sharpness back and leave it.
        if (eased && avg > eased.avg * .9) { capped = true; dpr = eased.dpr; resize(); return; }
        if (focusOn) focusOn = false;
        else if (dpr > 1) { eased = { avg, dpr }; dpr = Math.max(1, dpr * .8); resize(); }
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
  // Follow the canvas itself, so rotating, resizing or switching device all refit.
  let queued = 0;
  new ResizeObserver(() => { clearTimeout(queued); queued = setTimeout(() => { if (canvas.clientWidth !== vw || canvas.clientHeight !== vh) resize(); }, 60); }).observe(canvas);
  const onVis = () => (document.hidden ? api.pause() : api.active && api.play());
  document.addEventListener('visibilitychange', onVis);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); api.onlost?.(); });

  resize();

  const api = {
    active: false,
    // `exact`: the caller is already easing, so follow it closely.
    setGoal(t, exact = false) { goal = clamp(t, 0, LENGTH); tight = exact; },
    jump(t) { goal = cur = clamp(t, 0, LENGTH); dirty = true; },
    play() { api.active = true; if (running || document.hidden) return; running = true; prev = performance.now(); resize(); requestAnimationFrame(frame); },
    pause() { running = false; videos.forEach((e) => e.v.pause()); },
    stop() { api.active = false; api.pause(); },
    // Draw one exact frame. Used for the first paint and for tests.
    still(t, time = 1) { goal = cur = t; fresh = ctx.still = true; pose(t, time); draw(); ctx.still = false; return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; },
    get car() { return ctx.car; },
    resize, refit() { layout(); dirty = true; },
  };
  // Draw the opening frame now, so a GPU that cannot do it is caught here. Never judge by
  // reading pixels back: privacy browsers such as Brave answer that with blanks.
  let broken = '';
  renderer.debug.onShaderError = (gl, program) => { broken ||= `shader: ${gl.getProgramInfoLog(program)}`; };
  pose(0, 1); draw();
  const gl = renderer.getContext();
  if (!lite) {
    renderer.setRenderTarget(main);
    const state = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (state !== gl.FRAMEBUFFER_COMPLETE) broken ||= `picture buffer ${state}`;
    renderer.setRenderTarget(null);
  }
  if (gl.isContextLost()) broken = 'context lost';
  if (broken) { renderer.dispose(); throw new Error(broken); }
  warm().then(() => parts.forEach((p) => p.load?.()));
  return api;
}

// ---------------------------------------------------------------- interpolation

// Smooth curve through every camera key, with gentle speed changes at each.
function curve(keys) {
  return (t) => {
    let i = 0; while (i < keys.length - 2 && t > keys[i + 1].t) i++;
    const a = keys[Math.max(0, i - 1)], b = keys[i], c = keys[i + 1], d = keys[Math.min(keys.length - 1, i + 2)];
    const h = c.t - b.t, u = clamp((t - b.t) / h), u2 = u * u, u3 = u2 * u;
    return b.v.map((_, n) => {
      const m1 = slope(a, b, c, n) * h, m2 = slope(b, c, d, n) * h;
      return (2 * u3 - 3 * u2 + 1) * b.v[n] + (u3 - 2 * u2 + u) * m1 + (3 * u2 - 2 * u3) * c.v[n] + (u3 - u2) * m2;
    });
  };
}
// Monotone slopes: the camera never overshoots a key.
function slope(a, b, c, n) {
  if (a === b || b === c) return 0;
  const l = (b.v[n] - a.v[n]) / (b.t - a.t), r = (c.v[n] - b.v[n]) / (c.t - b.t);
  return l * r <= 0 ? 0 : 2 * l * r / (l + r);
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
        vec3 sum = texture2D(tColor, vUv).rgb; float n = 1.0, most = r0;
        // Most of the picture is sharp: a quick look around, and those pixels are done.
        for (int i = 0; i < 8; i++) {
          float a = float(i) * .7854;
          vec2 q = vUv + vec2(cos(a), sin(a)) * uMax * (i % 2 == 0 ? .9 : .45) * uPx;
          most = max(most, coc(dist(q)));
        }
        if (most > .6)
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
