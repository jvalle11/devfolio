// The foundation: bare board, gold pads, copper traces and the small parts.
import * as T from '../../vendor/three.min.js';
import { mat, print, plate, at, shade, box } from './kit.js';
import { rng, span, outCubic, clamp } from './util.js';

export const W = 25, D = 17;

// Areas owned by the big parts: [x0, z0, x1, z1].
const KEEP = [
  [-3.4, -3.9, 3.4, 2.9],
  [-11.9, -8, -3.9, 1.2],
  [-10.4, 2, -5.6, 6.8],
  [-2.8, 4.1, 4, 7],
  [3.3, -7.4, 11.9, -1.7],
  [3.5, 1.2, 12.4, 7.6],
];
const inside = (x, z, m = 0) => KEEP.some(([a, b, c, d]) => x > a - m && x < c + m && z > b - m && z < d + m);

export function buildBoard(lowPower, tools) {
  const group = new T.Group();
  const rand = rng(41);

  const hx = W / 2 - .75, hz = D / 2 - .75;
  const holes = [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]];
  group.add(plate(W, D, .3, .7, mat.mask, mat.core, holes.map(([x, z]) => [x, z, .24])));
  for (const [x, z] of holes) {
    const ring = new T.Mesh(new T.RingGeometry(.25, .46, 40), mat.gold);
    ring.rotation.x = -Math.PI / 2; group.add(at(ring, x, .004, z));
  }

  const traces = buildTraces(rand);
  group.add(traces.mesh, traces.vias);
  group.add(buildPads());

  // Silkscreen
  const ink = { color: '#d8d6cf', res: 130, opacity: .85 };
  group.add(at(print([['JOSHUA VALLE', 1, 700], ['DEVFOLIO  REV 2026', .55]], { w: 5, h: 1, size: 58, ...ink }), -1.4, .012, -7.2));
  const outline = (x0, z0, x1, z1) => {
    const pts = [];
    const c = .5, t = .025;
    for (const [x, z, sx, sz] of [[x0, z0, 1, 1], [x1, z0, -1, 1], [x0, z1, 1, -1], [x1, z1, -1, -1]]) {
      pts.push([x + sx * c / 2, z, c, t], [x, z + sz * c / 2, t, c]);
    }
    return pts.map(([x, z, w, d]) => { const g = new T.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); g.translate(x, .008, z); return g; });
  };
  const lines = KEEP.slice(0, 1).concat([[-10.2, 2.2, -5.8, 6.6], [-2.6, 4.4, 3.8, 6.8], [3.5, -7.2, 11.7, -1.9]]).flatMap((k) => outline(...k));
  const silk = new T.Mesh(T.mergeGeometries(lines), new T.MeshStandardMaterial({ color: 0xd8d6cf, roughness: .8 }));
  silk.receiveShadow = true; group.add(silk);

  const chips = buildChips(tools);
  const parts = buildParts(rand, lowPower);
  group.add(chips.group, parts.group);

  return {
    group,
    update(t, power, time) {
      traces.uniforms.uReveal.value = outCubic(span(t, .4, 2.8)) * 1.02;
      traces.uniforms.uPower.value = power;
      traces.uniforms.uTime.value = time;
      traces.vias.visible = t > .5;
      parts.update(span(t, 1.1, 3.2));
      chips.update(t);
    },
  };
}

// ---------------------------------------------------------------- pads

function buildPads() {
  const boxes = [];
  const pad = (x, z, w, d) => boxes.push([x, z, w, d]);
  for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) {
    if (i > 7 && i < 16 && j > 7 && j < 16) continue;
    pad(-2.3 + i * .2, -2.8 + j * .2, .11, .11);
  }
  for (let r = 0; r < 5; r++) for (let i = 0; i < 44; i++) pad(4.35 + i * .148, -6.7 + r * 1.02, .07, .3);
  for (let i = 0; i < 18; i++) { pad(-1.9 + i * .3, 6.55, .14, .3); }
  for (let i = 0; i < 16; i++) { pad(-9.6 + i * .21, 2.35, .1, .28); pad(-9.6 + i * .21, 6.45, .1, .28); }
  const m = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), mat.gold, boxes.length);
  const o = new T.Object3D();
  boxes.forEach(([x, z, w, d], i) => { o.position.set(x, .006, z); o.scale.set(w, .012, d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------- traces

// Straight, 45 degrees, straight. Parallel copies never cross.
export const route = (ax, az, bx, bz, lead) => {
  const dx = bx - ax, dz = bz - az, sx = Math.sign(dx), sz = Math.sign(dz);
  const m = Math.min(Math.abs(dx), Math.abs(dz));
  if (Math.abs(dx) >= Math.abs(dz)) {
    const l = (Math.abs(dx) - m) * lead;
    return [[ax, az], [ax + sx * l, az], [ax + sx * (l + m), bz], [bx, bz]];
  }
  const l = (Math.abs(dz) - m) * lead;
  return [[ax, az], [ax, az + sz * l], [bx, az + sz * (l + m)], [bx, bz]];
};

function buildTraces(rand) {
  const paths = []; // { pts, w, start } where start is 0..1 reveal delay
  const taken = new Map();
  const cell = (x, z) => `${Math.round(x / .17)},${Math.round(z / .17)}`;
  const mark = (pts) => {
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) / .08);
      for (let k = 0; k <= n; k++) taken.set(cell(ax + (bx - ax) * k / n, az + (bz - az) * k / n), 1);
    }
  };

  const bundle = (n, a, b, step, lead, w = .045) => {
    for (let i = 0; i < n; i++) {
      const k = i - (n - 1) / 2;
      const pts = route(a[0] + step[0] * k, a[1] + step[1] * k, b[0] + step[0] * k, b[1] + step[1] * k, lead);
      paths.push({ pts, w, live: 1 }); mark(pts);
    }
  };

  bundle(9, [-3, -1.6], [-6.2, -1.9], [0, .17], .3);            // processor to automation hub
  bundle(8, [-3, 1.4], [-6, 4], [0, .17], .4);                  // processor to camera
  bundle(12, [.4, 2.6], [.8, 5], [.18, 0], .4);                 // processor to display
  bundle(16, [3, -1.9], [5, -3.4], [0, .16], .2);               // processor to memory
  bundle(12, [3, 1.1], [5.2, 4.3], [0, .15], .3);              // processor to the car
  // Automation: intake to hub, hub to each service.
  bundle(3, [-11, -2.6], [-9, -2.6], [0, .2], .5, .05);
  for (const z of [-5.6, -4.1, -2.6, -1.1, .4]) bundle(2, [-8.4, -2.6 + (z + 2.6) * .3], [-5.6, z], [0, .2], .3, .05);

  // Everything else a real board carries: wandering signals that end in vias.
  const dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  for (let n = 0; n < 900; n++) {
    let x = (rand() - .5) * (W - 1.4), z = (rand() - .5) * (D - 1.4);
    if (inside(x, z, -.4) || CHIP_AT.some(([a, b]) => Math.abs(x - a) < CW / 2 && Math.abs(z - b) < CD / 2) || taken.has(cell(x, z))) continue;
    let d = Math.floor(rand() * 4) * 2;
    const pts = [[x, z]]; let cx = x, cz = z, len = 0, run = 0;
    for (let s = 0; s < 90; s++) {
      const [dx, dz] = dirs[d];
      const nx = cx + dx * .17, nz = cz + dz * .17;
      const blocked = Math.abs(nx) > W / 2 - .5 || Math.abs(nz) > D / 2 - .5 || taken.has(cell(nx, nz)) || taken.has(cell(cx + dx * .34, cz + dz * .34)) || inside(nx, nz, -.5);
      if (blocked || (run > 5 && rand() < .09)) {
        pts.push([cx, cz]); run = 0;
        d = (d + (rand() < .5 ? 1 : 7)) % 8;
        if (blocked && rand() < .4) break;
        continue;
      }
      cx = nx; cz = nz; len += .17; run++;
    }
    pts.push([cx, cz]);
    if (len < 1) continue;
    mark(pts); paths.push({ pts, w: rand() < .1 ? .09 : .04, live: rand() < .16 ? .8 : 0, vias: true });
  }

  const pos = [], info = [], idx = [], viaAt = [];
  for (const p of paths) {
    const pts = p.pts.filter((q, i, a) => !i || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > .01);
    if (pts.length < 2) continue;
    const start = clamp(Math.hypot(pts[0][0], pts[0][1]) / 15) * .6, seed = rand();
    if (p.vias) viaAt.push(pts[0], pts[pts.length - 1]);
    let dist = 0; const base = pos.length / 3;
    pts.forEach(([x, z], i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const n1 = i ? norm(x - a[0], z - a[1]) : norm(b[0] - x, b[1] - z);
      const n2 = i < pts.length - 1 ? norm(b[0] - x, b[1] - z) : n1;
      let mx = -(n1[1] + n2[1]), mz = n1[0] + n2[0]; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
      const k = p.w / 2 / Math.max(.5, mx * -n1[1] + mz * n1[0]);
      if (i) dist += Math.hypot(x - a[0], z - a[1]);
      pos.push(x + mx * k, .009, z + mz * k, x - mx * k, .009, z - mz * k);
      info.push(start, dist, seed, p.live, start, dist, seed, p.live);
      if (i) { const v = base + i * 2; idx.push(v - 2, v - 1, v, v - 1, v + 1, v); }
    });
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('aInfo', new T.Float32BufferAttribute(info, 4));
  g.setIndex(idx);

  const uniforms = { uReveal: { value: 0 }, uPower: { value: 0 }, uTime: { value: 0 } };
  const m = mat.gold.clone();
  m.side = T.DoubleSide; m.roughness = .32;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aInfo; varying vec4 vInfo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInfo = aInfo;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vInfo; uniform float uReveal, uPower, uTime;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float head = (uReveal - vInfo.x) * 26.0 - vInfo.y;
        if (head < 0.0) discard;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float draw = exp(-head * 2.2) * (1.0 - step(1.0, uReveal));
        totalEmissiveRadiance += vec3(1.0, .55, .2) * draw * 1.6;
        float f = fract(vInfo.y * .14 - uTime * .34 + vInfo.z);
        float pulse = pow(f, 14.0) * vInfo.w * uPower;
        totalEmissiveRadiance += (vec3(1.0, .82, .62) * pulse * 3.4) + vec3(.9, .5, .22) * .05 * uPower * vInfo.w;`);
  };
  const mesh = new T.Mesh(g, m);
  mesh.receiveShadow = true;

  const vias = new T.InstancedMesh(new T.RingGeometry(.03, .075, 14), mat.gold, viaAt.length);
  const o = new T.Object3D(); o.rotation.x = -Math.PI / 2;
  viaAt.forEach(([x, z], i) => { o.position.set(x, .011, z); o.updateMatrix(); vias.setMatrixAt(i, o.matrix); });
  return { mesh, vias, uniforms };
}
const norm = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };

// ---------------------------------------------------------------- small parts

// The tools the work is built with, each on its own chip.
const CW = 2.15, CD = .86;
const CHIP_AT = [[-2.35, -5.6], [0, -5.6], [2.2, -5.6], [-2.35, -4.55], [0, -4.55], [2.2, -4.55], [4.75, -.85], [7.1, -.85], [9.45, -.85], [4.75, .25], [7.1, .25], [9.45, .25], [-2.3, 3.45], [0, 3.45], [2.3, 3.45], [-4.65, 3.45]];

function buildChips(names) {
  const group = new T.Group();
  const chips = names.slice(0, CHIP_AT.length).map(({ name, kind }, i) => {
    const light = kind === 0, g = new T.Group();
    g.add(at(box(CW, .26, CD, light ? mat.white : kind === 1 ? mat.plastic : mat.alu, .07), 0, .16, 0));
    const label = print([[name, 1, 620]], { w: CW - .2, h: .42, size: 62, color: kind === 1 ? '#f3f1ec' : '#141514', align: 'center', res: 190 });
    g.add(at(label, 0, .296, .04));
    const [x, z] = CHIP_AT[i]; g.position.set(x, 0, z); group.add(g);
    return { g, land: 1.7 + ((x + 5) / 15) * .9 + (i % 3) * .08, tilt: (i % 2 ? 1 : -1) * .5 };
  });
  return {
    group,
    update(t) {
      group.visible = t > 1.6;
      for (const c of chips) {
        const e = outCubic(span(t, c.land, c.land + .55));
        c.g.visible = t > c.land; c.g.position.y = (1 - e) * 7; c.g.rotation.set((1 - e) * c.tilt, 0, (1 - e) * -c.tilt);
      }
    },
  };
}

function multi(list) {
  const g = T.mergeGeometries(list.map(([geo]) => (geo.index ? geo.toNonIndexed() : geo)), true);
  return [g, list.map(([, m]) => m)];
}
const slab = (w, h, d, x = 0, y = 0, z = 0) => { const g = new T.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
const pole = (r, h, y, seg = 28, r2 = r) => { const g = new T.CylinderGeometry(r2, r, h, seg); g.translate(0, y, 0); return g; };

function buildParts(rand, lowPower) {
  const rounded = (w, h, d, y, r) => { const g = new T.RoundedBoxGeometry(w, h, d, 2, r); g.translate(0, y, 0); return g; };
  const pins = [];
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) pins.push(slab(.05, .03, .16, -.36 + i * .12, .03, s * .44), slab(.05, .13, .03, -.36 + i * .12, .08, s * .38));
  const pinGeo = T.mergeGeometries(pins);
  const kinds = [
    { n: 90, r: .17, make: multi([[slab(.13, .13, .16, 0, .07), mat.ceramic], [T.mergeGeometries([slab(.06, .14, .17, -.095, .07), slab(.06, .14, .17, .095, .07)]), mat.tin]]) },
    { n: 70, r: .17, make: multi([[slab(.16, .07, .15, 0, .045), mat.epoxy], [T.mergeGeometries([slab(.05, .08, .155, -.1, .04), slab(.05, .08, .155, .1, .04)]), mat.tin]]) },
    { n: 5, r: .62, make: multi([[rounded(.9, .17, .72, .13, .03), mat.epoxy], [pinGeo, mat.tin]]) },
    { n: 4, r: .42, make: multi([[pole(.32, .62, .42), mat.alu], [T.mergeGeometries([rounded(.7, .1, .7, .06, .03), pole(.325, .06, .15).toNonIndexed()]), mat.plastic]]) },
    { n: 3, r: .5, make: multi([[rounded(.78, .42, .78, .23, .08), mat.darkAlu], [slab(.86, .05, .3, 0, .03), mat.tin]]) },
  ];
  // Big ones choose their spot first, small ones fill in around them.
  const placed = [];
  const spot = (r) => {
    for (let k = 0; k < 160; k++) {
      const x = (rand() - .5) * (W - 1.6), z = (rand() - .5) * (D - 1.4);
      if (inside(x, z, r) || CHIP_AT.some(([a, b]) => Math.abs(x - a) < CW / 2 + r && Math.abs(z - b) < CD / 2 + r) || Math.hypot(Math.abs(x) - 11.75, Math.abs(z) - 7.75) < r + .6) continue;
      if (x > -4.2 && x < 1.6 && z < -6.4) continue; // silkscreen name
      if (placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < p[2] + r)) continue;
      placed.push([x, z, r]); return [x, z];
    }
    return null;
  };
  const group = new T.Group();
  const o = new T.Object3D();
  const sets = kinds.slice().sort((a, b) => b.r - a.r).map((k) => {
    const items = [];
    const n = lowPower ? Math.ceil(k.n * .7) : k.n;
    for (let i = 0; i < n; i++) {
      const p = spot(k.r); if (!p) break;
      items.push({ x: p[0], z: p[1], ry: Math.floor(rand() * 4) * Math.PI / 2, delay: clamp((p[0] + 12.5) / 25) * .55 + rand() * .15, spin: (rand() - .5) * 1.6 });
    }
    const m = new T.InstancedMesh(k.make[0], k.make[1], items.length);
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m);
    return { m, items };
  });
  let last = -1;
  return {
    group,
    update(p) {
      if (p === last) return; last = p;
      group.visible = p > 0;
      for (const { m, items } of sets) {
        items.forEach((it, i) => {
          const k = clamp((p - it.delay) / .3), e = outCubic(k);
          o.position.set(it.x, (1 - e) * 7, it.z);
          o.rotation.set((1 - e) * it.spin, it.ry + (1 - e) * it.spin, (1 - e) * it.spin * .7);
          o.scale.setScalar(k <= 0 ? 0 : Math.min(1, k * 5));
          o.updateMatrix(); m.setMatrixAt(i, o.matrix);
        });
        m.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
