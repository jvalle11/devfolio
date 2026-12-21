// Materials and canvas textures used across the scene.
import * as T from '../../vendor/three.min.js';

const phys = (o) => new T.MeshPhysicalMaterial(o);
const std = (o) => new T.MeshStandardMaterial(o);

export const mat = {
  mask: phys({ color: 0x0c0e0d, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4, envMapIntensity: 0.42 }),
  core: std({ color: 0x4a4230, roughness: 0.8 }),
  gold: std({ color: 0xdcae6c, metalness: 1, roughness: 0.3 }),
  steel: std({ color: 0xc9cbcc, metalness: 1, roughness: 0.24 }),
  tin: std({ color: 0xd9d9d6, metalness: 1, roughness: 0.38 }),
  alu: std({ color: 0xb9bbbd, metalness: 1, roughness: 0.42 }),
  darkAlu: std({ color: 0x2a2b2d, metalness: 0.9, roughness: 0.42 }),
  epoxy: std({ color: 0x17181a, roughness: 0.62 }),
  plastic: phys({ color: 0x0e0f10, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
  ceramic: std({ color: 0xb08a62, roughness: 0.55 }),
  white: std({ color: 0xe9e9e6, roughness: 0.55 }),
  substrate: phys({ color: 0x15261f, roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3, envMapIntensity: 0.5 }),
  die: phys({ color: 0x3a3d46, metalness: 0.85, roughness: 0.16, iridescence: 0.4, iridescenceIOR: 1.5, iridescenceThicknessMinimum: 200, iridescenceThicknessMaximum: 380, envMapIntensity: 0.8 }),
  glass: phys({ color: 0x101a24, metalness: 0.1, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.42 }),
};

const FONT = '"Host Grotesk", system-ui, sans-serif';

// Draw onto a canvas and hand it back as a texture.
export function paint(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Flat printed text, lying on the XZ plane unless rotated.
export function print(lines, { w, h, color = '#e9e7e0', size = 60, weight = 500, align = 'left', res = 160, opacity = 1, metal = false }) {
  const tex = paint(Math.round(w * res), Math.round(h * res), (g, W, H) => {
    g.fillStyle = color;
    g.textAlign = align;
    g.textBaseline = 'top';
    const x = align === 'center' ? W / 2 : align === 'right' ? W : 0;
    let y = 0;
    for (const line of [].concat(lines)) {
      const [text, k = 1, wt = weight] = [].concat(line);
      g.font = `${wt} ${size * k}px ${FONT}`;
      g.fillText(text, x, y);
      y += size * k * 1.2;
    }
  });
  const m = metal
    ? std({ map: tex, transparent: true, metalness: 1, roughness: 0.3, depthWrite: false, opacity })
    : std({ map: tex, transparent: true, roughness: 0.8, depthWrite: false, opacity });
  m.polygonOffset = true; m.polygonOffsetFactor = -2;
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), m);
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  return mesh;
}

export function box(w, h, d, material, r = 0.06, seg = 3) {
  const g = r ? new T.RoundedBoxGeometry(w, h, d, seg, Math.min(r, h / 2.01, w / 2.01, d / 2.01)) : new T.BoxGeometry(w, h, d);
  return shade(new T.Mesh(g, material));
}

export function cyl(r1, r2, h, material, seg = 48) {
  return shade(new T.Mesh(new T.CylinderGeometry(r1, r2, h, seg), material));
}

export function shade(o) {
  o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return o;
}

export function at(o, x, y, z) { o.position.set(x, y, z); return o; }

export function roundedRect(w, d, r) {
  const s = new T.Shape();
  const x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + d - r); s.absarc(x + w - r, y + d - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + d); s.absarc(x + r, y + d - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}

// Rounded plate lying flat, its top face at y = 0.
export function plate(w, d, h, r, material, sideMaterial = material, holes = [], bevel = 0.03) {
  const s = roundedRect(w, d, r);
  for (const [x, z, hr] of holes) {
    const p = new T.Path(); p.absarc(x, -z, hr, 0, Math.PI * 2, true); s.holes.push(p);
  }
  const g = new T.ExtrudeGeometry(s, { depth: h - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 16 });
  g.rotateX(-Math.PI / 2); g.translate(0, -h + bevel, 0);
  return shade(new T.Mesh(g, [material, sideMaterial]));
}
