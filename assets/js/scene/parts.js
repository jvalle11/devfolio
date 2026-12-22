// The big components. Each one is a project or a chapter.
// Every builder returns { group, update(t, time) } and may add labels, media and clickables.
import * as T from '../../vendor/three.min.js';
import { mat, paint, print, box, cyl, plate, at, shade } from './kit.js';
import { ease, span, outCubic, outBack, lerp, clamp } from './util.js';
import { JOBS } from './timeline.js';
import { route } from './board.js';
import { stages, tools, scanCard, scanFields, bootScreen } from './screens.js';

const INTER = '"Host Grotesk", system-ui, sans-serif';
const accent = '#ff4a1c';

// ---------------------------------------------------------------- AI delivery: six stages of one project, stacked into a chip

export function processor(ctx) {
  const group = at(new T.Group(), 0, 0, -.5);
  const base = new T.Group(); group.add(base);
  base.add(at(box(5.8, .22, 5.8, mat.plastic, .05), 0, .13, 0), at(box(5.1, .14, 5.1, mat.substrate, .04), 0, .31, 0));
  const lid = new T.Group(); group.add(lid);
  lid.add(at(box(4.6, .16, 4.6, mat.steel, .06, 4), 0, .08, 0), at(box(3.8, .16, 3.8, mat.steel, .06, 4), 0, .2, 0));
  lid.add(at(print([['Joshua Valle', 1, 600], ['AI and automation', .6]], { w: 3.1, h: 1, size: 58, color: '#4b4e50', res: 150 }), .1, .286, .7));

  const w = 5.6, h = 3.5;
  const sheets = stages.map((make, i) => {
    const pivot = new T.Group(), flat = new T.Group(); pivot.add(flat); group.add(pivot);
    flat.add(at(box(w + .12, h + .12, .07, mat.darkAlu, .03), 0, h / 2, -.04));
    const m = new T.MeshBasicMaterial({ color: 0xffffff });
    const face = new T.Mesh(new T.PlaneGeometry(w, h), m); face.position.set(0, h / 2, .002); flat.add(face);
    return { pivot, m, make, i, come: 4.8 + i * .85, rest: 1.5 + i * .4 };
  });
  return {
    group,
    update(t) {
      group.visible = t > 4.05;
      base.position.y = (1 - outCubic(span(t, 4.05, 4.6))) * 8;
      const shut = ease(t, 10.0, 10.45);
      for (const s of sheets) {
        s.pivot.visible = t > s.come && t < 10.5;
        if (t > s.come - 1.2 && !s.m.map) { s.m.map = s.make(); s.m.needsUpdate = true; }
        const e = outCubic(span(t, s.come, s.come + .35));
        const last = s.i === sheets.length - 1;
        const down = last ? ease(t, 9.7, 10.05) : ease(t, s.come + .62, s.come + 1.02);
        // Upright and readable first, then laid on the stack, then pressed into the chip.
        const stackY = lerp(s.rest * .55 + .1, .42 + s.i * .03, shut);
        s.pivot.position.set(0, lerp(lerp(9.5, 2.75, e), stackY, down), lerp(0, h / 2, down));
        s.pivot.rotation.x = lerp(-.1, -Math.PI / 2, down);
        s.pivot.scale.setScalar(lerp(1, .78, shut));
        s.m.color.setScalar(.97);
      }
      lid.visible = t > 10.05; lid.position.y = lerp(9, .6, outCubic(span(t, 10.05, 10.55)));
    },
  };
}

// ---------------------------------------------------------------- automation: one form submission reaching every tool

export function automation(ctx) {
  const group = new T.Group();
  const nodes = [
    ['Form', 'form', -11, -2.6], ['Automation', 'hub', -8.4, -2.6],
    ['CRM', 'crm', -5.2, -5.8], ['Calendar', 'calendar', -5.2, -4.2], ['Email', 'email', -5.2, -2.6], ['Invoice', 'invoice', -5.2, -1], ['Support', 'chat', -5.2, .6],
  ].map(([name, art, x, z], i) => {
    const hub = i === 1, s = hub ? 2.1 : i ? 1.32 : 1.7;
    const g = at(new T.Group(), x, 0, z);
    const led = new T.MeshBasicMaterial({ color: 0x000000 });
    g.add(at(box(s, .34, s, hub ? mat.steel : mat.plastic, .08), 0, .24, 0), at(box(s + .1, .06, s + .1, led, .03), 0, .06, 0));
    const face = new T.Mesh(new T.PlaneGeometry(s * .88, s * .88), new T.MeshBasicMaterial({ map: tools[art](), color: 0xffffff }));
    face.rotation.x = -Math.PI / 2; face.position.y = .418; g.add(face);
    group.add(g);
    const label = ctx.label(name, 10.9 + i * .1, 13.9, i < 2 ? 'center' : 'right');
    label.pos.set(x + (i < 2 ? 0 : s / 2 + .1), .5, i < 2 ? z - s / 2 - .45 : z);
    return { g, led, face, land: 10.5 + i * .1, i };
  });
  // The message itself, travelling form to hub to each tool.
  const lines = [[[-10, -2.6], [-9.4, -2.6]], ...nodes.slice(2).map((n) => route(-7.5, -2.6 + (n.g.position.z + 2.6) * .3, -5.8, n.g.position.z, .3))];
  const dots = lines.map(() => { const d = new T.Mesh(new T.RoundedBoxGeometry(.3, .16, .2, 2, .05), new T.MeshBasicMaterial({ color: accent })); group.add(d); return d; });
  const walk = (pts, k) => {
    const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])); let d = k * seg.reduce((a, b) => a + b, 0), i = 0;
    while (i < seg.length - 1 && d > seg[i]) d -= seg[i++];
    const u = seg[i] ? Math.min(1, d / seg[i]) : 0; return [lerp(pts[i][0], pts[i + 1][0], u), lerp(pts[i][1], pts[i + 1][1], u)];
  };
  return {
    group,
    update(t, time) {
      group.visible = t > 10.4 ;
      const beat = (time * .42) % 1, on = ease(t, 11.4, 11.9);
      dots.forEach((d, i) => {
        const k = i ? span(beat, .34, .66) : span(beat, 0, .22);
        d.visible = on > .5 && k > 0 && k < 1; if (!d.visible) return;
        const [x, z] = walk(lines[i], k); d.position.set(x, .14, z);
      });
      for (const n of nodes) {
        const e = outBack(span(t, n.land, n.land + .5));
        n.g.visible = t > n.land; n.g.position.y = (1 - e) * 4;
        const hit = n.i === 0 ? 1 - span(beat, 0, .15) : n.i === 1 ? span(beat, .2, .24) * (1 - span(beat, .3, .5)) : span(beat, .64, .68) * (1 - span(beat, .75, 1));
        n.led.color.setRGB(1, .3, .1).multiplyScalar(on * (.12 + hit * 1.6));
        n.face.material.color.setScalar(lerp(.95, .72 + hit * .2, ctx.dark));
      }
    },
  };
}

// ---------------------------------------------------------------- standing glass displays

// A panel hinged at its bottom edge. `open` runs 0 (flat, hidden) to 1 (standing).
function display(ctx, { w, h, image, video, from, to, dim = .9, lean = .07, media }) {
  const group = new T.Group();
  const body = new T.Group(); group.add(body);
  body.add(at(box(w + .14, h + .14, .09, mat.darkAlu, .04), 0, h / 2 + .16, -.055));
  body.add(at(box(w * .5, .12, .3, mat.darkAlu, .03), 0, .06, -.05));
  const m = new T.MeshBasicMaterial({ color: 0x000000 });
  const face = new T.Mesh(new T.PlaneGeometry(w, h), m); face.position.set(0, h / 2 + .16, -.004);
  body.add(face);
  if (media) { face.userData.media = media; ctx.clickable.push({ mesh: face, from, to }); }
  let asked = false;
  return {
    group,
    update(t, open, glow = 1) {
      group.visible = open > .001;
      if (!asked && t > from - 3 && t < to + 1) {
        asked = true;
        ctx.texture(image, video, from, to).then((tex) => { m.map = tex; m.needsUpdate = true; ctx.invalidate(); });
      }
      body.rotation.x = -lean - (1 - open) * (Math.PI / 2 - lean);
      body.scale.setScalar(clamp(open * 3, .001, 1));
      m.color.setScalar(m.map ? dim * glow * clamp((open - .5) * 2) : .01);
    },
  };
}

// ---------------------------------------------------------------- telemetry: the car the readings came from

// A sedan lofted from side and top profiles. Length runs along x, nose at -x.
function sedan() {
  const lerpKeys = (keys, x) => { let i = 0; while (i < keys.length - 2 && x > keys[i + 1][0]) i++; const [a, b] = [keys[i], keys[i + 1]]; const u = clamp((x - a[0]) / (b[0] - a[0])), s = u * u * (3 - 2 * u); return lerp(a[1], b[1], lerp(u, s, .6)); };
  const top = [[-3.8, .82], [-3.45, 1.08], [-2.2, 1.3], [-1.35, 1.42], [-.15, 2.2], [.7, 2.32], [1.6, 2.2], [2.75, 1.58], [3.45, 1.54], [3.8, 1.2]];
  const belt = [[-3.8, .74], [-3.4, .98], [-2, 1.2], [-1.2, 1.3], [0, 1.36], [2.6, 1.44], [3.5, 1.4], [3.8, 1.1]];
  const half = [[-3.8, .95], [-3.45, 1.28], [-2.6, 1.46], [0, 1.5], [2.6, 1.46], [3.5, 1.3], [3.8, 1.02]];
  const roof = [[-3.8, .8], [-2.2, 1.12], [-1.35, 1.2], [-.1, .98], [1.5, .96], [2.8, 1.1], [3.8, .85]];
  const NX = 84, ring = (x) => {
    const w = lerpKeys(half, x), y1 = lerpKeys(belt, x), y2 = Math.max(y1 + .02, lerpKeys(top, x)), r = Math.min(w * .97, lerpKeys(roof, x)), y0 = .34 + .12 * Math.max(0, Math.abs(x) - 3.2);
    const p = [[w * .9, y0], [w * .985, y0 + .16], [w, (y0 + y1) / 2], [w * .985, y1 - .1], [w * .95, y1], [lerp(w * .95, r, .5), lerp(y1, y2, .52)], [r, y2 - .1], [r * .84, y2 - .015], [0, y2 + .02]];
    return [...p, ...p.slice(0, -1).reverse().map(([a, b]) => [-a, b])];
  };
  const M = 17, pos = [], idx = [];
  for (let i = 0; i <= NX; i++) { const x = -3.8 + 7.6 * i / NX; ring(x).forEach(([z, y]) => pos.push(x, y, z)); }
  for (let i = 0; i < NX; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + M; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  for (const i of [0, NX]) for (let j = 1; j < M - 1; j++) { const a = i * M; idx.push(...(i ? [a, a + j, a + j + 1] : [a, a + j + 1, a + j])); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const at3 = (x, j) => { const [z, y] = ring(x)[j]; return [x, y, z]; };
  // Drawn lines: shoulder, window line, roof rails, pillars and door cuts.
  const strokes = [];
  const line = (pts, r = .013) => strokes.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), 48, r, 6));
  const along = (j, a, b) => Array.from({ length: 24 }, (_, i) => at3(a + (b - a) * i / 23, j));
  for (const m of [(j) => j, (j) => 16 - j]) {
    line(along(m(4), -3.7, 3.7)); line(along(m(6), -1.35, 2.75)); line(along(m(1), -2.0, 1.6), .018);
    for (const x of [-1.25, .55, 2.45]) line([at3(x, m(1)), at3(x, m(2)), at3(x, m(3)), at3(x, m(4))], .009);
    line([at3(.55, m(4)), at3(.55, m(5)), at3(.55, m(6))], .02);
  }
  for (const cx of [-2.35, 2.35]) for (const z of [-1, 1]) line(Array.from({ length: 13 }, (_, i) => { const a = Math.PI * i / 12; return [cx + Math.cos(a) * .76, .56 + Math.sin(a) * .76, z * 1.5]; }), .02);
  for (const x of [-3.42, -1.35, -.15, 1.6, 2.75]) line(Array.from({ length: 9 }, (_, i) => at3(x, 4 + i)), .012);
  return { body: g, lines: T.mergeGeometries(strokes) };
}

// Drawn stand-in for when the Lexus file cannot be loaded.
function drawnCar(ctx) {
  const car = new T.Group();
  const { body, lines } = sedan();
  const core = new T.Mesh(body, new T.MeshPhysicalMaterial({ color: 0x1a2027, metalness: .5, roughness: .3, clearcoat: 1, clearcoatRoughness: .12, transparent: true, opacity: .78, side: T.DoubleSide }));
  core.castShadow = true;
  const rim = new T.Mesh(body, new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uOn: { value: 0 } },
    vertexShader: 'varying vec3 n, v; void main(){ n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec3 n, v; uniform float uOn; void main(){ float f = pow(1.0 - abs(dot(normalize(n), normalize(v))), 2.6); gl_FragColor = vec4(vec3(.62, .76, .95) * f * 1.1, f * uOn); }',
  }));
  const ink = new T.MeshBasicMaterial({ color: 0x8fa3b8 });
  car.add(core, rim, new T.Mesh(lines, ink));
  const wheel = new T.LatheGeometry([[0, .1], [.12, .12], [.14, .06], [.42, .1], [.46, .17], [.5, .17], [.66, .17], [.7, .1], [.7, -.1], [.66, -.17], [.46, -.17], [0, -.12]].map(([x, y]) => new T.Vector2(x, y)), 48);
  const spokes = T.mergeGeometries(Array.from({ length: 7 }, (_, i) => { const b = new T.BoxGeometry(.42, .05, .07); b.translate(.26, .12, 0); b.rotateY(i / 7 * Math.PI * 2); return b; }));
  const rimGeo = new T.LatheGeometry([[.4, .13], [.43, .19], [.5, .2], [.53, .185]].map(([x, y]) => new T.Vector2(x, y)), 48);
  const chrome = new T.MeshStandardMaterial({ color: 0xd4d8dd, metalness: .85, roughness: .3, emissive: 0x2a3038, side: T.DoubleSide });
  const wheels = [];
  for (const x of [-2.35, 2.35]) for (const z of [-1, 1]) {
    const w = new T.Group(); w.add(shade(new T.Mesh(wheel, mat.epoxy)), new T.Mesh(rimGeo, chrome), new T.Mesh(spokes, chrome)); w.scale.set(.88, 1, .88);
    const hub = new T.Group(); hub.add(w); hub.rotation.x = z * Math.PI / 2; at(hub, x, .61, z * 1.38); car.add(hub); wheels.push(w);
  }
  const lampOn = new T.MeshBasicMaterial({ color: 0 }), tail = new T.MeshBasicMaterial({ color: 0 });
  for (const z of [-1, 1]) {
    const l = box(.1, .08, .62, lampOn, .03); l.rotation.y = z * .45; car.add(at(l, -3.6, .92, z * .86));
    const r = box(.08, .08, .7, tail, .03); r.rotation.y = -z * .3; car.add(at(r, 3.72, 1.18, z * .72));
  }
  return {
    car, drawn: true,
    update(roll) {
      wheels.forEach((w) => { w.rotation.y = roll; });
      rim.material.uniforms.uOn.value = ctx.dark;
      lampOn.color.setRGB(1, .95, .85).multiplyScalar(ctx.dark * 2.2); tail.color.setRGB(1, .1, .04).multiplyScalar(ctx.dark * 1.3 + .05);
      ink.color.setHex(0x8fa3b8).multiplyScalar(.25 + ctx.dark * .75);
    },
  };
}

// The Lexus. Each panel starts at an offset (metres: x across, y up, -z ahead) and lands in turn.
// Credit for the base model is on the page, in the telemetry section.
const PANELS = {
  Interior: [0, 1.6, 0, 0], Glass: [0, 2.2, 0, .18], Fenders: [0, 1.5, -.5, .22], Hood: [0, 1.9, -.3, .32], Trunk: [0, 1.8, .4, .36], Grille: [0, 0, -1.6, .4], Headlights: [0, .3, -1.6, .44],
  Taillights: [0, .2, 1.7, .44], Skirts: [0, 0, 0, 0], Splitter: [0, 0, -1.8, .5], Diffuser: [0, 0, 1.8, .5], Mirrors: [0, 1.4, 0, .52], Decals: [0, 2.2, 0, .18], // the lettering on the rear glass
};
const SHADOWS = /^(Body|Hood|Trunk|Fenders|Glass|Wheel)/;
async function lexus(ctx) {
  const model = await ctx.model('car/lexus-is250.glb'), panels = [], wheels = [], glow = [], door = [];
  model.rotation.y = Math.PI / 2; model.scale.setScalar(1.63);
  const paints = new Set(), small = [];
  model.traverse((o) => {
    const move = PANELS[o.name]; if (move) panels.push({ o, home: o.position.clone(), size: o.scale.x, move });
    if (o.name.startsWith('Wheel_')) wheels.push(o);
    if (!o.isMesh) return;
    let part = o; while (part.parent && !PANELS[part.name] && !SHADOWS.test(part.name) && part.parent !== model) part = part.parent;
    o.castShadow = SHADOWS.test(part.name); o.receiveShadow = !ctx.lowPower;
    if (part.name === 'Decals') o.renderOrder = 1;
    // The door sticker belongs to the door, and the small lettering waits for its panels.
    if (o.material.name === 'decal_door50') door.push(o); else if (o.material.name === 'decal_white') small.push(o);
    if (ctx.lite) o.castShadow = false;
    paints.add(o.material);
  });
  for (const o of door) model.attach(o);
  // Phones cast a simple shape's shadow instead of drawing the whole car twice.
  if (ctx.lite) {
    const slab = new T.BoxGeometry(1.74, .55, 4.4), cabin = new T.BoxGeometry(1.25, .45, 2.1); slab.translate(0, .55, 0); cabin.translate(0, 1.05, .35);
    const shape = new T.Mesh(T.mergeGeometries([slab, cabin]), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); shape.castShadow = true; model.add(shape);
  }
  for (const m of paints) {
    // Its own copy of the studio reflections, so dark paint still reads with the lights out.
    m.envMap = ctx.env; if (ctx.lite && m.clearcoat) m.clearcoat = 0;
    const lit = { lamp_white: [1, .95, .85, 1.5], drl_white: [.93, .97, 1, 1.3], brake_light: [1, .05, .02, 1.6], lamp_brake: [1, .05, .02, .5] }[m.name];
    for (const map of [m.map, m.normalMap]) if (map) { map.anisotropy = 8; if (m.name.startsWith('decal_')) map.wrapS = map.wrapT = T.ClampToEdgeWrapping; }
    if (lit) glow.push({ m, color: new T.Color(lit[0], lit[1], lit[2]), power: lit[3] });
  }
  return {
    car: model,
    update(roll, built) {
      for (const { o, home, size, move: [x, y, z, late] } of panels) {
        // Grows in as it appears, then glides and slows right down before it touches.
        const p = span(built, late, late + .48), k = (1 - ease(p, 0, 1)) ** 1.6;
        o.position.set(home.x + x * k, home.y + y * k, home.z + z * k); o.visible = p > 0 || !(x || y || z);
        o.scale.setScalar(size * (x || y || z ? Math.max(.001, ease(p, 0, .35)) : 1));
      }
      for (const o of small) o.visible = built >= 1;
      for (const w of wheels) w.rotation.x = roll;
      for (const m of paints) m.envMapIntensity = lerp(.95, .8, ctx.dark);
      for (const { m, color, power } of glow) { m.emissive.copy(color); m.emissiveIntensity = ctx.dark * power; }
    },
  };
}

export function telemetry(ctx) {
  const group = new T.Group();
  const car = new T.Group(); at(car, 7.8, .06, 4.2); group.add(car);
  let vehicle = null, asked = false, late = 0;
  const load = async () => {
    if (asked) return; asked = true;
    let made;
    try { made = await lexus(ctx); await ctx.prepare(made.car); } catch (e) { console.warn('car model:', e?.message || e); made = drawnCar(ctx); }
    late = car.visible && group.visible ? -1 : 0;
    vehicle = made; car.add(made.car); ctx.car = made.drawn ? 'stand-in' : 'lexus'; ctx.invalidate();
  };
  // The car's own network, from the engine bay to the dash. It runs over the hood, clear of the lights and the door sticker.
  const bus = new T.CatmullRomCurve3([[-2.85, 1.24, .2], [-2.3, 1.42, .32], [-1.65, 1.58, .45], [-1.05, 1.62, .56]].map((p) => new T.Vector3(...p)));
  const busMat = new T.MeshBasicMaterial({ color: accent, depthTest: false, transparent: true });
  const busMesh = new T.Mesh(new T.TubeGeometry(bus, 40, .022, 8), busMat); busMesh.renderOrder = 4;
  const port = new T.Mesh(new T.RoundedBoxGeometry(.1, .13, .22, 2, .03), busMat); port.position.set(-1.0, 1.62, .58); port.renderOrder = 4;
  const bead = new T.Mesh(new T.SphereGeometry(.06, 16, 12), new T.MeshBasicMaterial({ color: new T.Color(3, 2, 1.5), depthTest: false, transparent: true })); bead.renderOrder = 5;
  car.add(busMesh, port, bead);

  // Photos hang above the place in the car they were taken.
  const shot = (o) => floating(ctx, o);
  const shots = [
    shot({ image: 'carloop/vehicle-laptop.webp', w: 2.25, h: 3, to3: [4.95, 4.45, 3.0], anchor: [7.6, 1.65, 4.6], from: 14.8, to: 16.5, media: 'setup', caption: 'In the car' }),
    shot({ image: 'carloop/obd-hardware.webp', w: 2.25, h: 3, to3: [7.8, 4.45, 3.0], anchor: [6.8, 1.66, 4.78], from: 15.0, to: 16.6, media: 'hardware', caption: 'OBD-II port' }),
    shot({ image: 'carloop/console-results.webp', w: 2.25, h: 3, to3: [10.65, 4.45, 3.0], anchor: [7.6, 1.65, 4.6], from: 15.2, to: 16.7, media: 'console', caption: 'Raw readings', dim: .6 }),
    shot({ image: 'carloop/dashboard.webp', w: 3.95, h: 2.14, to3: [5.7, 4.25, 3.0], anchor: [6.88, 1.1, 5.0], from: 16.6, to: 18.1, media: 'dashboard', caption: 'Charted in Grafana' }),
    shot({ video: 'carloop/telemetry-drive', w: 3.95, h: 2.22, to3: [9.95, 4.25, 3.0], anchor: [6.88, 1.1, 5.0], from: 16.75, to: 18.1, media: 'drive', caption: 'The recorded drive' }),
  ];
  group.add(...shots.map((x) => x.group));
  return {
    group,
    load,
    update(t, time) {
      if (t > 11) load();
      group.visible = t > 13.7;
      // If the file arrives after the reader does, the car still drives in.
      if (ctx.still) late = 0; else if (late < 0) late = time;
      const wait = late ? span(time, late, late + 1.2) : 1; if (wait === 1) late = 0;
      const come = outCubic(span(t, 13.7, 14.7) * wait), go = ease(t, 32.85, 33.45), drive = ease(t, 16.4, 17);
      car.position.x = 7.8 + (1 - come) * 16; car.visible = go < 1; car.scale.setScalar(Math.max(.001, 1 - go));
      vehicle?.update(car.position.x * 1.92 - (ctx.dark > .5 ? drive * time * 5 : 0), span(t, 14.1, 15.3) * wait);
      busMat.opacity = vehicle ? ease(t, 15, 15.4) * ctx.dark * wait : 0; busMesh.visible = port.visible = bead.visible = busMat.opacity > .01;
      bead.position.copy(bus.getPoint((time * .8) % 1));
      shots.forEach((x) => x.update(t));
    },
  };
}

// One column per pixel: grown from the middle outwards, then levelled into 128 bars.
function photosites(N, S) {
  return {
    uniforms: { uGrow: { value: 0 }, uBars: { value: 0 }, uLow: { value: new T.Color('#2b2f33') }, uHigh: { value: new T.Color(accent) } },
    vertexShader: `
      attribute vec3 aTint; attribute vec4 aInfo; uniform float uGrow, uBars; uniform vec3 uLow, uHigh; varying vec3 vTint;
      void main() {
        float n = ${N}.0, s = ${S} / n; vec2 at = vec2(mod(aInfo.x, n), floor(aInfo.x / n)) - n / 2.0;
        float k = 1.0 - pow(1.0 - clamp((uGrow * 1.35 - length(at) / n * 1.2) / .3, 0.0, 1.0), 3.0);
        float h = mix(.01 + k * (.02 + aInfo.y * .07), .02 + aInfo.z * .42, uBars), w = s * .93 * k * mix(1.0, aInfo.w, uBars);
        vec2 c = (at + .5) * s;
        vTint = mix(aTint, mix(uLow, uHigh, pow(aInfo.z, 2.2)), uBars) * 1.25;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * w + c.x, .842 + (position.y + .5) * h * step(.001, k), position.z * w + c.y, 1.0);
      }`,
    fragmentShader: 'varying vec3 vTint; void main() { gl_FragColor = vec4(vTint, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  };
}

// A panel that grows out of a point and stays tied to it by a line.
function floating(ctx, { image, video, texture, w, h, to3, anchor, from, to, media, caption, dim = .88, tie = true }) {
  const group = new T.Group(), body = new T.Group(); group.add(body);
  body.add(at(box(w + .12, h + .12, .08, mat.darkAlu, .04), 0, 0, -.05));
  const m = new T.MeshBasicMaterial({ color: 0x000000 });
  if (texture) m.map = texture;
  const face = new T.Mesh(new T.PlaneGeometry(w, h), m); body.add(face);
  if (media) { face.userData.media = media; ctx.clickable.push({ mesh: face, from: from + .1, to }); }
  const a = new T.Vector3(...anchor), b = new T.Vector3(...to3), foot = new T.Vector3(b.x, b.y - h / 2 - .06, b.z - .05);
  const line = new T.Mesh(new T.CylinderGeometry(.012, .012, 1, 6), new T.MeshBasicMaterial({ color: accent }));
  line.visible = tie; group.add(line);
  const label = caption && ctx.label(caption, from + .35, to - .25, 'center');
  if (label) label.pos.set(b.x, b.y + h / 2 + .3, b.z);
  let asked = false;
  return {
    group, label,
    update(t) {
      const e = outCubic(span(t, from, from + .5)) * (1 - ease(t, to - .35, to));
      group.visible = e > .001;
      if (!asked && !texture && t > from - 3 && t < to + 1) { asked = true; ctx.texture(image, video, from, to).then((tex) => { m.map = tex; m.needsUpdate = true; ctx.invalidate(); }); }
      if (!group.visible) return;
      body.position.lerpVectors(a, b, e); body.scale.setScalar(Math.max(.02, e)); body.rotation.x = -.04 * e;
      m.color.setScalar(m.map ? dim * clamp(e * 1.4) : .01);
      const end = foot.clone().lerp(a, 1 - e), d = end.clone().sub(a), len = d.length();
      line.position.copy(a).addScaledVector(d, .5); line.scale.y = Math.max(.001, len); if (len > .001) line.quaternion.setFromUnitVectors(UP, d.normalize());
    },
  };
}
const UP = new T.Vector3(0, 1, 0);

// ---------------------------------------------------------------- camera module: computer vision

export function lens(ctx) {
  const group = at(new T.Group(), -8, 0, 4.4);
  group.add(at(box(3.9, .8, 3.9, mat.epoxy, .1), 0, .42, 0));
  for (const x of [-1.65, 1.65]) for (const z of [-1.65, 1.65]) {
    group.add(at(cyl(.14, .14, .06, mat.steel), x, .85, z), at(cyl(.06, .06, .07, mat.plastic, 6), x, .852, z));
  }
  const barrel = new T.Group(); group.add(barrel);
  const profile = [[1.2, 0], [1.62, 0], [1.62, .5], [1.56, .55], [1.56, .72], [1.68, .77], [1.68, 1.45], [1.56, 1.5], [1.56, 1.66], [1.5, 1.76], [1.36, 1.76], [1.3, 1.7], [1.22, 1.4], [1.22, 1.36], [1.12, 1.34], [1.12, .9], [1.16, .88], [1.16, 0]].map(([x, y]) => new T.Vector2(x, y));
  barrel.add(shade(new T.Mesh(new T.LatheGeometry(profile, 96), Object.assign(mat.darkAlu.clone(), { side: T.DoubleSide }))));
  const ribs = new T.InstancedMesh(new T.BoxGeometry(.05, .56, .07), mat.plastic, 96);
  const o = new T.Object3D();
  for (let i = 0; i < 96; i++) { const a = i / 96 * Math.PI * 2; o.position.set(Math.cos(a) * 1.69, 1.11, Math.sin(a) * 1.69); o.rotation.y = -a; o.updateMatrix(); ribs.setMatrixAt(i, o.matrix); }
  ribs.castShadow = true; barrel.add(ribs);
  const line = new T.Mesh(new T.CylinderGeometry(1.565, 1.565, .05, 96, 1, true), new T.MeshBasicMaterial({ color: accent }));
  line.position.y = .635; barrel.add(line);
  const glassMat = mat.glass.clone();
  const cap = new T.SphereGeometry(2.4, 64, 16, 0, Math.PI * 2, 0, .5); cap.translate(0, -2.4 + 1.56, 0);
  const glass = new T.Mesh(cap, glassMat); barrel.add(glass);
  barrel.position.y = .8;

  // The sensor: every photosite is a little column, together they show a portrait.
  const N = ctx.lowPower ? 84 : 120, S = 1.52;
  const bed = new T.Mesh(new T.PlaneGeometry(1.7, 1.7), new T.MeshBasicMaterial({ color: 0x05070a })); bed.rotation.x = -Math.PI / 2; bed.position.y = .835; group.add(bed);
  // First the photo itself, untouched.
  const photoMat = new T.MeshBasicMaterial({ transparent: true, opacity: 0 });
  const photo = new T.Mesh(new T.PlaneGeometry(S, S), photoMat); photo.rotation.x = -Math.PI / 2; photo.position.y = .84; photo.visible = false; group.add(photo);
  // The graphics card grows and colours the columns, so moving them costs nothing here.
  const pxGeo = new T.BoxGeometry(1, 1, 1), pxMat = new T.ShaderMaterial(photosites(N, S));
  const px = new T.InstancedMesh(pxGeo, pxMat, N * N);
  px.frustumCulled = false; px.visible = false; group.add(px);

  // Face box and landmarks, placed by hand on this photo (fractions of its width).
  const marks = new T.Group(), frame = new T.Group(); group.add(marks);
  const marksMat = new T.MeshBasicMaterial({ color: new T.Color(accent), transparent: true, depthTest: false });
  const P = (x, y) => [(x - .5) * S, .97, (y - .5) * S];
  const rod = (a, b, r = .0045) => { const v = new T.Vector3(...b).sub(new T.Vector3(...a)); const c = new T.Mesh(new T.CylinderGeometry(r, r, v.length(), 6), marksMat); c.position.set(...a).addScaledVector(v, .5); c.quaternion.setFromUnitVectors(UP, v.normalize()); c.renderOrder = 6; return c; };
  const [L, R, Tp, Bt] = [.29, .72, .055, .625], cx = (L + R) / 2, cy = (Tp + Bt) / 2, arm = .09;
  frame.position.set(...P(cx, cy)); frame.position.y = 0;
  for (const [x, y, sx, sy] of [[L, Tp, 1, 1], [R, Tp, -1, 1], [L, Bt, 1, -1], [R, Bt, -1, -1]]) for (const [ax, ay] of [[sx * arm, 0], [0, sy * arm]]) {
    const r = rod(P(x, y), P(x + ax, y + ay), .008); r.position.sub(frame.position); frame.add(r);
  }
  marks.add(frame);
  const pts = [[.36, .27], [.455, .27], [.535, .265], [.625, .27], [.375, .312], [.413, .312], [.445, .31], [.54, .31], [.577, .312], [.612, .312], [.487, .31], [.487, .38], [.45, .392], [.525, .39], [.417, .468], [.48, .457], [.56, .468], [.485, .492], [.335, .4], [.355, .5], [.41, .572], [.495, .602], [.58, .572], [.63, .5], [.66, .4]];
  for (const [a, b] of [[0, 1], [2, 3], [4, 5], [5, 6], [7, 8], [8, 9], [6, 10], [10, 7], [10, 11], [12, 11], [11, 13], [14, 15], [15, 16], [16, 17], [17, 14], [18, 19], [19, 20], [20, 21], [21, 22], [22, 23], [23, 24], [0, 18], [3, 24], [12, 14], [13, 16], [17, 21], [4, 12], [9, 13]]) marks.add(rod(P(...pts[a]), P(...pts[b]), .0028));
  for (const p of pts) { const d = new T.Mesh(new T.SphereGeometry(.012, 10, 8), marksMat); d.position.set(...P(...p)); d.renderOrder = 7; marks.add(d); }

  // Second study: a card goes in, its fields come out.
  const fields = scanFields(ctx.person.name, ctx.person.email);
  const card = floating(ctx, { texture: scanCard(ctx.person.name, ctx.person.email), w: 3.6, h: 2.18, to3: [-10.05 + 8, 4.65, 3 - 4.4], anchor: [0, 2, 0], from: 22.65, to: 24.60, caption: 'Scanned card', dim: .8 });
  const result = floating(ctx, { texture: fields.tex, w: 3.6, h: 2.18, to3: [-5.95 + 8, 4.65, 3 - 4.4], anchor: [0, 2, 0], from: 22.80, to: 24.60, caption: 'Contact details', dim: .95 });
  for (const f of [card, result]) f.label.pos.add(new T.Vector3(-8, 0, 4.4));
  const sweep = new T.Mesh(new T.BoxGeometry(3.75, .035, .03), new T.MeshBasicMaterial({ color: new T.Color(accent).multiplyScalar(1.6) }));
  group.add(card.group, result.group, sweep);
  let ready = false;
  ctx.image('profile/portrait.webp').then((img) => {
    const c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, N, N);
    const d = g.getImageData(0, 0, N, N).data, sum = new Float32Array(128), lum = new Float32Array(N * N), cells = new Uint8Array(N * N);
    const tint = new Float32Array(N * N * 3), info = new Float32Array(N * N * 4), col = new T.Color(), cell = N * N / 128;
    for (let i = 0; i < N * N; i++) {
      const x = i % N, y = Math.floor(i / N), [r, gg, b] = [d[i * 4] / 255, d[i * 4 + 1] / 255, d[i * 4 + 2] / 255];
      lum[i] = r * .3 + gg * .59 + b * .11; cells[i] = Math.floor(y / N * 8) * 16 + Math.floor(x / N * 16); sum[cells[i]] += lum[i] / cell;
      col.setRGB(r, gg, b, T.SRGBColorSpace).toArray(tint, i * 3);
    }
    // The picture boiled down to a grid of 128 values, which become the bars.
    const lo = Math.min(...sum), hi = Math.max(...sum);
    for (let i = 0; i < N * N; i++) {
      const x = i % N, y = Math.floor(i / N), u = x / N * 16 % 1, w = y / N * 8 % 1;
      const edge = Math.min(u, 1 - 16 / N - u, w * 2, (1 - 8 / N - w) * 2);
      info.set([i, lum[i], clamp((sum[cells[i]] - lo) / (hi - lo)), edge > .1 ? 1.08 : .001], i * 4);
    }
    pxGeo.setAttribute('aTint', new T.InstancedBufferAttribute(tint, 3)); pxGeo.setAttribute('aInfo', new T.InstancedBufferAttribute(info, 4));
    const tex = new T.CanvasTexture(img); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; photoMat.map = tex; photoMat.needsUpdate = true;
    ready = true; ctx.invalidate();
  }).catch(() => {});

  return {
    group,
    update(t) {
      group.visible = t > 18.0 - .1;
      group.position.y = (1 - outCubic(span(t, 17.9, 18.5))) * 9;
      barrel.rotation.y = (1 - ease(t, 18.2, 19.5)) * -3.2;
      glassMat.opacity = .42 * (1 - ease(t, 19.1, 19.8)); glass.visible = glassMat.opacity > .01;
      // The photo on its own, then the pixels it is made of.
      const p = span(t, 20.4, 21.3);
      photoMat.opacity = ease(t, 19.2, 19.7) * (1 - ease(t, 21.1, 21.3)); photo.visible = ready && photoMat.opacity > 0;
      px.visible = ready && p > 0 && t < 22.95;
      pxMat.uniforms.uGrow.value = p; pxMat.uniforms.uBars.value = ease(t, 22.05, 22.55);
      // Marks the program draws on the photo: where the face is, then its landmarks.
      const found = ease(t, 21.2, 21.6) * (1 - ease(t, 21.95, 22.15));
      marks.visible = ready && found > 0; marksMat.opacity = found;
      frame.scale.setScalar(lerp(1.35, 1, ease(t, 21.2, 21.6)));
      card.update(t); result.update(t);
      sweep.visible = t > 23.15 && t < 23.75; sweep.position.set(-10.05 + 8, lerp(5.85, 3.45, span(t, 23.15, 23.7)), 3.1 - 4.4);
      fields.show(Math.floor(span(t, 23.2, 23.7) * 4.01));
    },
  };
}

// ---------------------------------------------------------------- small display: FiveM

export function scripting(ctx) {
  const d = display(ctx, { w: 5.1, h: 2.87, video: 'archive/fivem-demo', from: 24.1, to: 26.3, lean: .16, dim: .85, media: 'fivem' });
  at(d.group, .6, .02, 5.4);
  return { group: d.group, update: (t) => d.update(t, outCubic(span(t, 24.2, 24.9)) * (1 - ease(t, 26, 26.5))) };
}

// ---------------------------------------------------------------- memory: experience

export function memory(ctx) {
  const group = new T.Group();
  const roles = ctx.roles; // oldest first
  const sticks = roles.map((role, i) => {
    const z = -6.7 + i * 1.02;
    const sock = new T.Group(); at(sock, 7.55, 0, z);
    sock.add(at(box(7.3, .3, .34, mat.plastic, .04), 0, .16, 0));
    for (const s of [-1, 1]) sock.add(at(box(.28, .62, .3, mat.white, .05), s * 3.78, .3, 0));
    const stick = new T.Group(); at(stick, 7.55, 0, z);
    stick.add(at(box(7, 1.75, .11, mat.mask, .02), 0, 1.1, 0));
    const tex = paint(2048, 512, (g) => {
      g.fillStyle = '#0d0f0e'; g.fillRect(0, 0, 2048, 512);
      const now = role.now === 'true';
      if (now) { g.fillStyle = accent; g.fillRect(0, 0, 2048, 512); }
      g.fillStyle = now ? '#140500' : '#f0eee8'; g.textBaseline = 'top';
      g.font = `650 118px ${INTER}`; g.fillText(role.company, 56, 34);
      g.font = `480 70px ${INTER}`; g.globalAlpha = .88; g.fillText(role.title, 58, 176); g.fillText(role.dates, 58, 264);
      g.globalAlpha = 1; g.textAlign = 'right'; g.fillStyle = now ? '#140500' : accent; g.font = `600 84px ${INTER}`; g.fillText(role.added, 1990, 56);
    });
    const face = new T.Mesh(new T.PlaneGeometry(6.96, 1.74), new T.MeshStandardMaterial({ map: tex, roughness: .55 }));
    face.position.set(0, 1.1, .058); face.receiveShadow = true; stick.add(face);
    const tips = new T.InstancedMesh(new T.BoxGeometry(.09, .22, .125), mat.gold, 44);
    const o = new T.Object3D();
    for (let k = 0; k < 44; k++) { o.position.set(-3.2 + k * .149, .33, 0); o.updateMatrix(); tips.setMatrixAt(k, o.matrix); }
    stick.add(tips); group.add(sock, stick);
    return { sock, stick, i };
  });
  return {
    group,
    update(t) {
      group.visible = t > 25.9;
      for (const { sock, stick, i } of sticks) {
        const a = outCubic(span(t, 25.9 + i * .06, 26.4 + i * .06)); sock.position.y = (1 - a) * 5; sock.visible = a > 0;
        // Each job arrives by itself, just before the scroll stops on it.
        const from = JOBS.first - .62 + i * JOBS.gap, b = outCubic(span(t, from, from + .5));
        stick.visible = t > from; stick.position.y = .06 + (1 - b) * 5;
        stick.rotation.z = (1 - b) * .16;
      }
    },
  };
}

// ---------------------------------------------------------------- the finished machine

export function laptop(ctx) {
  const group = new T.Group();
  const w = 28.4, d = 20, top = 1.02;
  const tray = new T.Group(); group.add(tray);
  tray.add(at(plate(w, d, .2, 1.1, mat.alu), 0, -.5, 0));
  // Side walls as one extruded ring
  const outer = plateRing(w, d, 1.1, .35, top + .62); outer.position.y = -.62; tray.add(outer);

  const deck = new T.Group(); group.add(deck);
  deck.add(plate(w, d, .16, 1.1, mat.alu, mat.alu, [], .05));
  deck.add(at(box(24.6, .04, 9.4, mat.darkAlu, .02), 0, 0, -3.6));
  const rows = [14, 14, 13, 12, 7];
  const count = rows.reduce((a, b) => a + b);
  const keys = new T.InstancedMesh(new T.RoundedBoxGeometry(1, .16, 1.5, 2, .06), mat.plastic, count);
  const o = new T.Object3D(); let n = 0; const spots = [];
  rows.forEach((c, r) => {
    const wide = r === 4 ? [2.2, 1.7, 1.7, 10, 1.7, 1.7, 2.2] : Array.from({ length: c }, (_, i) => (i === 0 || i === c - 1 ? 1.7 + (14 - c) * .85 : 1.7));
    const total = wide.reduce((a, b) => a + b); let x = -total / 2; const f = 24.1 / total;
    for (const k of wide) { o.position.set((x + k / 2) * f, .1, -7.2 + r * 1.8); o.scale.set(k * f - .2, 1, 1); o.updateMatrix(); keys.setMatrixAt(n++, o.matrix); spots.push([(x + k / 2) * f, -7.2 + r * 1.8]); x += k; }
  });
  keys.castShadow = keys.receiveShadow = true; deck.add(keys);
  // Key legends: one transparent sheet resting on the key tops.
  const legends = [
    ['esc', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'delete'],
    ['tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', '\\'],
    ['caps', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'", 'return'],
    ['shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', 'shift'],
    ['fn', 'ctrl', 'alt', '', 'alt', 'ctrl', '<  >'],
  ];
  const sheet = paint(2048, 768, (g, W0, H0) => {
    g.fillStyle = '#f1f0ec'; g.textAlign = 'center'; g.textBaseline = 'middle';
    spots.forEach(([x, z], i) => { const s = legends.flat()[i]; g.font = `500 ${s.length > 1 ? 27 : 42}px ${INTER}`; g.fillText(s, (x / 24.6 + .5) * W0, ((z + 3.6) / 9.225 + .5) * H0); });
  });
  const caps = new T.Mesh(new T.PlaneGeometry(24.6, 9.225), new T.MeshBasicMaterial({ map: sheet, transparent: true, depthWrite: false }));
  caps.rotation.x = -Math.PI / 2; caps.position.set(0, .19, -3.6); deck.add(caps);
  // Speaker holes either side, a camera, and the ports.
  const holes = new T.InstancedMesh(new T.CylinderGeometry(.045, .045, .02, 8), mat.epoxy, 2 * 3 * 30);
  let hn = 0; for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) for (let j = 0; j < 30; j++) { o.position.set(sx * (12.75 + i * .24), .006, -8 + j * .3); o.scale.set(1, 1, 1); o.rotation.set(0, 0, 0); o.updateMatrix(); holes.setMatrixAt(hn++, o.matrix); }
  deck.add(holes);
  deck.add(at(box(9.6, .03, 6.4, Object.assign(mat.alu.clone(), { roughness: .3 }), .01), 0, .01, 5.6));

  const lid = new T.Group(); lid.position.set(0, .3, -d / 2 + .15); deck.add(lid);
  const shell = plate(w, d - .3, .22, 1.1, mat.alu, mat.alu, [], .05); shell.position.set(0, .22, (d - .3) / 2); lid.add(shell);
  const bezel = plate(w - .3, d - .6, .04, 1, mat.epoxy, mat.epoxy, [], 0); bezel.position.set(0, .01, (d - .3) / 2); lid.add(bezel);
  const boot = bootScreen(ctx.roles);
  const glow = new T.MeshBasicMaterial({ map: boot.tex, color: 0x000000 });
  const screen = new T.Mesh(new T.PlaneGeometry(27, 18.55), glow);
  screen.rotation.x = Math.PI / 2; screen.position.set(0, -.045, (d - .3) / 2); lid.add(screen);
  lid.add(at(cyl(.09, .09, .02, mat.glass, 20), 0, -.02, d - .62));
  for (const x of [-1, 1]) lid.add(at(cyl(.24, .24, 5, mat.darkAlu, 24).rotateZ(Math.PI / 2), x * 8, -.02, .02));
  for (const z of [-7.6, -6.2]) for (const x of [-1, 1]) tray.add(at(box(.06, .34, .95, mat.epoxy, .02), x * (w / 2), .55, z));
  tray.add(at(cyl(.2, .2, .06, mat.epoxy, 20).rotateZ(Math.PI / 2), w / 2, .55, -4.9));

  return {
    group,
    update(t) {
      group.visible = t > 32.95;
      tray.position.y = lerp(-26, 0, outCubic(span(t, 32.95, 33.85)));
      deck.position.y = lerp(26, top, outCubic(span(t, 33.65, 34.55)));
      lid.rotation.x = -ease(t, 34.45, 35.25) * 1.76;
      glow.color.setScalar(ease(t, 35.00, 35.25));
      // Start-up lists what each memory module added, then hands over to the name.
      boot.show(Math.floor(span(t, 35.15, 35.85) * (ctx.roles.length + .01)) + (t > 36.00 ? 2 : 0));
    },
  };
}

function plateRing(w, d, r, thick, h) {
  const s = new T.Shape(), p = new T.Path();
  const trace = (q, W0, D0, R) => {
    const x = W0 / 2, y = D0 / 2;
    q.moveTo(-x + R, -y); q.lineTo(x - R, -y); q.absarc(x - R, -y + R, R, -Math.PI / 2, 0); q.lineTo(x, y - R); q.absarc(x - R, y - R, R, 0, Math.PI / 2);
    q.lineTo(-x + R, y); q.absarc(-x + R, y - R, R, Math.PI / 2, Math.PI); q.lineTo(-x, -y + R); q.absarc(-x + R, -y + R, R, Math.PI, Math.PI * 1.5);
  };
  trace(s, w, d, r); trace(p, w - thick * 2, d - thick * 2, r - thick * .6); s.holes.push(p);
  const g = new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 16 });
  g.rotateX(-Math.PI / 2);
  return shade(new T.Mesh(g, mat.alu));
}
