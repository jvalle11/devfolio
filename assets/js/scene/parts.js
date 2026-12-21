// The big components. Each one is a project or a chapter.
// Every builder returns { group, update(t, time) } and may add labels, media and clickables.
import * as T from '../../vendor/three.min.js';
import { mat, paint, print, box, cyl, plate, at, shade } from './kit.js';
import { ease, span, outCubic, outBack, lerp, clamp } from './util.js';
import { W, D } from './board.js';

const INTER = '"Host Grotesk", system-ui, sans-serif';
const accent = '#ff4a1c';

// ---------------------------------------------------------------- processor: AI delivery

export function processor(ctx) {
  const group = at(new T.Group(), 0, 0, -.5);
  const layers = [];
  const add = (name, y, build) => { const g = new T.Group(); build(g); group.add(g); layers.push({ g, y, name }); };

  add('Discovery', 0, (g) => {
    g.add(at(box(5.8, .22, 5.8, mat.plastic, .05), 0, .13, 0));
    const pts = new T.InstancedMesh(new T.CylinderGeometry(.035, .05, .1, 8), mat.gold, 26 * 26);
    const o = new T.Object3D(); let n = 0;
    for (let i = 0; i < 26; i++) for (let j = 0; j < 26; j++) {
      if (i > 8 && i < 17 && j > 8 && j < 17) continue;
      o.position.set(-2.5 + i * .2, .28, -2.5 + j * .2); o.updateMatrix(); pts.setMatrixAt(n++, o.matrix);
    }
    pts.count = n; g.add(pts);
  });
  add('Requirements', .3, (g) => {
    g.add(at(box(5.1, .14, 5.1, mat.substrate, .04), 0, .07, 0));
    const caps = new T.InstancedMesh(new T.BoxGeometry(.16, .08, .09), mat.tin, 48);
    const o = new T.Object3D();
    for (let i = 0; i < 48; i++) {
      const s = i % 4, k = Math.floor(i / 4) * .32 - 1.76;
      o.position.set(s < 2 ? (s ? 2.25 : -2.25) : k, .18, s < 2 ? k : s === 2 ? 2.25 : -2.25);
      o.rotation.y = s < 2 ? Math.PI / 2 : 0; o.updateMatrix(); caps.setMatrixAt(i, o.matrix);
    }
    g.add(caps);
  });
  add('Implementation', .44, (g) => {
    const tex = paint(512, 512, (c) => {
      c.fillStyle = '#8d9099'; c.fillRect(0, 0, 512, 512);
      const cell = (x, y, w, h, d) => {
        c.fillStyle = `hsl(${210 + (x * 7 + y * 3) % 60} ${10 + d * 5}% ${20 + (x * 13 + y * 7) % 20}%)`; c.fillRect(x + 1.5, y + 1.5, w - 3, h - 3);
        if (d < 8 && w > 22 && h > 22) {
          const k = .34 + ((x * 31 + y * 17 + d * 53) % 32) / 100;
          if (w > h) { cell(x, y, w * k, h, d + 1); cell(x + w * k, y, w * (1 - k), h, d + 1); }
          else { cell(x, y, w, h * k, d + 1); cell(x, y + h * k, w, h * (1 - k), d + 1); }
        }
      };
      cell(8, 8, 496, 496, 0);
    });
    const m = mat.die.clone(); m.map = tex; m.color.set(0xffffff);
    const die = box(2.5, .1, 2.5, mat.die, .02);
    const top = new T.Mesh(new T.PlaneGeometry(2.44, 2.44), m); top.rotation.x = -Math.PI / 2; top.position.y = .106;
    g.add(at(die, 0, .05, 0), top);
  });
  add('Readiness', .44, (g) => {
    const s = new T.Shape(); s.moveTo(-2, -2); s.lineTo(2, -2); s.lineTo(2, 2); s.lineTo(-2, 2);
    const h = new T.Path(); h.moveTo(-1.55, -1.55); h.lineTo(-1.55, 1.55); h.lineTo(1.55, 1.55); h.lineTo(1.55, -1.55); s.holes.push(h);
    const geo = new T.ExtrudeGeometry(s, { depth: .16, bevelSize: .02, bevelThickness: .02, bevelSegments: 2 });
    geo.rotateX(-Math.PI / 2);
    g.add(shade(new T.Mesh(geo, mat.gold)));
  });
  add('Rollout', .62, (g) => {
    g.add(at(box(4.5, .16, 4.5, mat.steel, .06, 4), 0, .08, 0), at(box(3.7, .16, 3.7, mat.steel, .06, 4), 0, .2, 0));
    g.add(at(print([['Joshua Valle', 1, 600], ['AI delivery', .62], ['2026', .62]], { w: 3, h: 1.1, size: 58, color: '#55585a', res: 150 }), .1, .286, .75));
  });

  layers.forEach((l, i) => {
    const land = 4.25 + i * .42;
    const label = ctx.label(l.name, land + .3, 6.95);
    l.update = (t) => {
      const fall = outCubic(span(t, land, land + .55));
      const open = .35 + i * .92;
      const shut = ease(t, 6.75 + i * .02, 7.2);
      l.g.visible = t > land;
      l.g.position.y = lerp(lerp(open + 9, open, fall), l.y, shut);
      l.g.rotation.y = (1 - fall) * .9;
      label.pos.set(2.7, l.g.position.y + .1, -.5 + 1.8);
    };
  });
  return { group, update: (t) => { group.visible = t > 4.2; layers.forEach((l) => l.update(t)); } };
}

// ---------------------------------------------------------------- linked modules: automation

export function automation(ctx) {
  const group = new T.Group();
  const nodes = [
    ['Website form', -11, -2.6], ['Workflow', -8.4, -2.6],
    ['CRM', -5.3, -5.6], ['Scheduling', -5.3, -4.1], ['Email', -5.3, -2.6], ['Payments', -5.3, -1.1], ['Support', -5.3, .4],
  ].map(([name, x, z], i) => {
    const hub = i === 1, s = hub ? 1.9 : 1.05;
    const g = at(new T.Group(), x, 0, z);
    g.add(at(box(s, .34, s, hub ? mat.steel : mat.plastic, .08), 0, .2, 0));
    const led = new T.MeshBasicMaterial({ color: 0x000000 });
    if (hub) {
      const ring = new T.Mesh(new T.RingGeometry(.5, .56, 64), led); ring.rotation.x = -Math.PI / 2; ring.position.y = .38; g.add(ring);
    } else {
      const dot = new T.Mesh(new T.BoxGeometry(.5, .02, .07), led); dot.position.set(0, .375, .3); g.add(dot);
    }
    group.add(g);
    const land = 7.7 + i * .13;
    const label = ctx.label(name, land + .5, 10.5, i < 2 ? 'center' : 'right');
    label.pos.set(x + (i < 2 ? 0 : .65), i < 2 ? .9 : .4, i < 2 ? z - .9 : z);
    return { g, led, land, i };
  });
  const screen = display(ctx, { w: 5.2, h: 3.15, video: 'automation/automation-loop', from: 7.6, to: 11, dim: .62, media: 'automation' });
  at(screen.group, -8, .02, -7.2); group.add(screen.group);
  return {
    group,
    update(t, time) {
      group.visible = t > 7.5;
      for (const n of nodes) {
        const e = outBack(span(t, n.land, n.land + .5));
        n.g.visible = t > n.land; n.g.position.y = (1 - e) * 4;
        const beat = Math.max(0, Math.sin(time * 2.2 - (n.i === 0 ? 0 : n.i === 1 ? .8 : 1.8))) ** 6;
        const on = ease(t, n.land + .4, n.land + .7);
        n.led.color.setRGB(1, .62, .38).multiplyScalar(on * (.35 + beat * 1.9));
      }
      screen.update(t, outCubic(span(t, 8, 8.8)));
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

// ---------------------------------------------------------------- vehicle connector and the capstone photos

export function telemetry(ctx) {
  const group = new T.Group();
  const wedge = (w1, w2, h, depth, material, r = .12) => {
    const s = new T.Shape();
    s.moveTo(-w1 / 2 + r, 0); s.lineTo(w1 / 2 - r, 0); s.quadraticCurveTo(w1 / 2, 0, w1 / 2, r);
    s.lineTo(w2 / 2, h - r); s.quadraticCurveTo(w2 / 2, h, w2 / 2 - r, h); s.lineTo(-w2 / 2 + r, h);
    s.quadraticCurveTo(-w2 / 2, h, -w2 / 2, h - r); s.lineTo(-w1 / 2, r); s.quadraticCurveTo(-w1 / 2, 0, -w1 / 2 + r, 0);
    const g = new T.ExtrudeGeometry(s, { depth, bevelSize: .03, bevelThickness: .03, bevelSegments: 2 });
    g.rotateY(Math.PI / 2);
    return shade(new T.Mesh(g, material));
  };
  // Socket on the board edge
  const socket = new T.Group(); at(socket, 11.3, .02, 1.4);
  socket.add(wedge(2.6, 2.2, 1.05, 1.1, mat.plastic));
  // 16-pin plug on its cable
  const plug = new T.Group();
  plug.add(at(wedge(2.3, 1.95, .8, .8, mat.white, .1), 0, .13, 0), at(wedge(2.8, 2.4, 1.2, 1.5, mat.epoxy), .75, -.05, 0));
  const pinM = new T.InstancedMesh(new T.BoxGeometry(.3, .07, .1), mat.gold, 16);
  const o = new T.Object3D();
  for (let i = 0; i < 16; i++) { o.position.set(-.1, .36 + (i > 7 ? .32 : 0), (i % 8 - 3.5) * .22); o.updateMatrix(); pinM.setMatrixAt(i, o.matrix); }
  plug.add(pinM);
  const curve = new T.CatmullRomCurve3([[2.2, .55, 0], [3.4, .55, 0], [5, .1, .4], [7, -1.6, 1.6], [10, -2.1, 1], [18, -2.1, -4]].map((p) => new T.Vector3(...p)));
  plug.add(shade(new T.Mesh(new T.TubeGeometry(curve, 80, .24, 14), mat.epoxy)));
  for (let i = 0; i < 5; i++) plug.add(at(cyl(.34 - i * .02, .34 - i * .02, .09, mat.plastic).rotateZ(Math.PI / 2), 2.35 + i * .17, .55, 0));
  group.add(socket, plug);
  const obd = ctx.label('OBD-II port', 11.1, 12.1); obd.pos.set(11.9, 1.5, 1.4); obd.el.dataset.align = 'center';

  const row = [
    ['carloop/vehicle-laptop.webp', 2.5, 3.33, 4.95, .8, 11.5, 13.3, 'setup'],
    ['carloop/obd-hardware.webp', 2.5, 3.33, 7.8, .8, 11.65, 13.4, 'hardware'],
    ['carloop/console-results.webp', 2.5, 3.33, 10.65, .8, 11.8, 13.5, 'console'],
    ['carloop/dashboard.webp', 4.3, 2.33, 5.55, 5, 12.8, 14.9, 'dashboard'],
    [null, 4.3, 2.42, 10.05, 5, 12.95, 15, 'drive'],
  ].map(([image, w, h, x, z, from, to, media]) => {
    const d = display(ctx, { w, h, image, video: image ? null : 'carloop/telemetry-drive', from, to: 15.4, media, dim: media === 'console' ? .6 : .85 });
    at(d.group, x, .02, z); group.add(d.group);
    return { d, from, to };
  });
  return {
    group,
    update(t) {
      group.visible = t > 9.8; plug.visible = t < 23;
      const drop = outCubic(span(t, 9.8, 10.4)); socket.position.y = .02 + (1 - drop) * 5;
      plug.position.set(11.75 + (1 - ease(t, 10.3, 11.3) * (1 - ease(t, 22.4, 23))) * 24, .12, 1.4);
      const back = ease(t, 13.0, 13.6);
      row.forEach((r, i) => {
        const open = outCubic(span(t, r.from, r.from + .6)) * (1 - ease(t, 15, 15.7));
        r.d.update(t, open, i < 3 ? 1 - back * .75 : 1);
      });
    },
  };
}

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
  const bed = new T.Mesh(new T.PlaneGeometry(1.7, 1.7), new T.MeshBasicMaterial({ color: 0x05070a })); bed.rotation.x = -Math.PI / 2; bed.position.y = .84; group.add(bed);
  const px = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: new T.Color(1.25, 1.25, 1.25) }), N * N);
  px.frustumCulled = false; px.visible = false; group.add(px);
  const lum = new Float32Array(N * N);
  let ready = false, last = -1;
  ctx.image('profile/joshua-valle-headshot-email.jpg').then((img) => {
    const c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, N, N);
    const d = g.getImageData(0, 0, N, N).data, col = new T.Color();
    for (let i = 0; i < N * N; i++) {
      const [r, gg, b] = [d[i * 4] / 255, d[i * 4 + 1] / 255, d[i * 4 + 2] / 255];
      lum[i] = r * .3 + gg * .59 + b * .11;
      px.setColorAt(i, col.setRGB(r, gg, b, T.SRGBColorSpace));
    }
    px.instanceColor.needsUpdate = true; ready = true; last = -1; ctx.invalidate();
  }).catch(() => {});

  return {
    group,
    update(t) {
      group.visible = t > 14.4;
      group.position.y = (1 - outCubic(span(t, 14.4, 15.1))) * 9;
      barrel.rotation.y = (1 - ease(t, 14.7, 16)) * -3.2;
      glassMat.opacity = .42 * (1 - ease(t, 16.0, 16.7)); glass.visible = glassMat.opacity > .01;
      const p = span(t, 16.0, 17.1);
      px.visible = ready && p > 0 && t < 18.4;
      if (!px.visible || p === last) return; last = p;
      const s = S / N;
      for (let i = 0; i < N * N; i++) {
        const x = i % N, y = Math.floor(i / N);
        const k = outCubic(clamp((p * 1.35 - Math.hypot(x - N / 2, y - N / 2) / N * 1.2) / .3));
        const h = .01 + k * (.02 + lum[i] * .1);
        o.position.set((x - N / 2 + .5) * s, .84 + h / 2, (y - N / 2 + .5) * s); o.rotation.set(0, 0, 0);
        o.scale.set(s * .93 * k, h, s * .93 * k); o.updateMatrix(); px.setMatrixAt(i, o.matrix);
      }
      px.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- small display: FiveM

export function scripting(ctx) {
  const d = display(ctx, { w: 5.1, h: 2.87, video: 'archive/fivem-demo', from: 17.4, to: 19.8, lean: .16, dim: .85, media: 'fivem' });
  at(d.group, .6, .02, 5.4);
  return { group: d.group, update: (t) => d.update(t, outCubic(span(t, 17.5, 18.2)) * (1 - ease(t, 19.5, 20))) };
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
      g.font = `650 92px ${INTER}`; g.fillText(role.company, 56, 44);
      g.font = `450 58px ${INTER}`; g.globalAlpha = .82; g.fillText(role.title, 58, 176);
      g.textAlign = 'right'; g.fillText(role.dates, 1990, 66);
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
      group.visible = t > 19;
      for (const { sock, stick, i } of sticks) {
        const a = outCubic(span(t, 19 + i * .06, 19.6 + i * .06)); sock.position.y = (1 - a) * 5; sock.visible = a > 0;
        const from = 19.9 + i * .38, b = outCubic(span(t, from, from + .5));
        stick.visible = t > from; stick.position.y = .06 + (1 - b) * 4.5;
        stick.rotation.z = (1 - b) * .16;
      }
    },
  };
}

// ---------------------------------------------------------------- the finished machine

export function laptop() {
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
  const o = new T.Object3D(); let n = 0;
  rows.forEach((c, r) => {
    const wide = r === 4 ? [2.2, 1.7, 1.7, 10, 1.7, 1.7, 2.2] : Array.from({ length: c }, (_, i) => (i === 0 || i === c - 1 ? 1.7 + (14 - c) * .85 : 1.7));
    const total = wide.reduce((a, b) => a + b); let x = -total / 2; const f = 24.1 / total;
    for (const k of wide) { o.position.set((x + k / 2) * f, .1, -7.2 + r * 1.8); o.scale.set(k * f - .2, 1, 1); o.updateMatrix(); keys.setMatrixAt(n++, o.matrix); x += k; }
  });
  keys.castShadow = keys.receiveShadow = true; deck.add(keys);
  deck.add(at(box(9.6, .03, 6.4, Object.assign(mat.alu.clone(), { roughness: .3 }), .01), 0, .01, 5.6));

  const lid = new T.Group(); lid.position.set(0, .3, -d / 2 + .15); deck.add(lid);
  const shell = plate(w, d - .3, .22, 1.1, mat.alu, mat.alu, [], .05); shell.position.set(0, .22, (d - .3) / 2); lid.add(shell);
  const bezel = plate(w - .3, d - .6, .04, 1, mat.epoxy, mat.epoxy, [], 0); bezel.position.set(0, .01, (d - .3) / 2); lid.add(bezel);
  const face = paint(1600, 1100, (g, W0, H0) => {
    g.fillStyle = accent; g.fillRect(0, 0, W0, H0);
    g.fillStyle = '#140500'; g.font = `650 210px ${INTER}`; g.textBaseline = 'alphabetic';
    g.fillText('Joshua', 84, H0 - 290); g.fillText('Valle', 84, H0 - 100);
  });
  const glow = new T.MeshBasicMaterial({ map: face, color: 0x000000 });
  const screen = new T.Mesh(new T.PlaneGeometry(27, 18.55), glow);
  screen.rotation.x = Math.PI / 2; screen.position.set(0, -.045, (d - .3) / 2); lid.add(screen);

  return {
    group,
    update(t) {
      group.visible = t > 22.4;
      tray.position.y = lerp(-26, 0, outCubic(span(t, 22.4, 23.4)));
      deck.position.y = lerp(26, top, outCubic(span(t, 23.1, 24.1)));
      lid.rotation.x = -ease(t, 24.0, 24.9) * 1.76;
      glow.color.setScalar(ease(t, 24.5, 24.9) * 1.0);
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
