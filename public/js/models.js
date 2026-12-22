// Every solid thing in the city. The buildings, cars, crates and people were made by artists (see CREDITS.md).
// Hyderabad's own things, such as the auto, the water tanker and the wedding horse, are built here in the same style.
// One unit is one metre in the game. Vehicles stand on y = 0 and face +x.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { clone as cloneRig } from '../vendor/utils/SkeletonUtils.js';

export const C = {
  yellow: '#ffbe0b', black: '#26222b', red: '#d9362b', green: '#1d8a5b', blue: '#2a63b8', cream: '#fff1d2', steel: '#b9c1c7', dark: '#3b3842', rubber: '#2b2a30', glass: '#a9dbe8', wood: '#a8683a',
  skin: '#b8764a', skinDark: '#8d5433', hair: '#241b1b', khaki: '#c3a467', orange: '#f0822a', pink: '#e2497f', clay: '#bd5f38', white: '#f7f4ec', cow: '#efe7da', concrete: '#b7afa6',
};
const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
const shine = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#332200' });

// A shape with soft edges, the way the artists' models have them.
function rounded(w, h, d, r = 0.08) {
  r = Math.min(r, w / 2.02, h / 2.02, d / 2.02); const x = w / 2 - r, y = h / 2 - r, s = new THREE.Shape();
  s.moveTo(-x, -y - 0.0001); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 2, curveSegments: 1 }); g.translate(0, 0, -(d - 2 * r) / 2); return g;
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();

// Collects coloured parts and welds them into one mesh, so a whole vehicle is one draw call.
export class Kit {
  constructor() { this.parts = []; }
  add(geo, color, x = 0, y = 0, z = 0, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const k = o.s ?? 1; g.applyMatrix4(M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0)), new THREE.Vector3((o.sx ?? 1) * k, (o.sy ?? 1) * k, (o.sz ?? 1) * k)));
    g.computeBoundingBox(); const { min, max } = g.boundingBox, P = g.attributes.position, N = g.attributes.normal, c = new THREE.Color(color), col = new Float32Array(P.count * 3);
    // Light at the top of each part and darker below, like the painted gradients on the artists' textures.
    for (let i = 0; i < P.count; i++) { const t = (P.getY(i) - min.y) / (max.y - min.y || 1), f = 0.74 + 0.3 * t + 0.05 * N.getY(i); col.set([c.r * f, c.g * f, c.b * f], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); this.parts.push(g); return this;
  }
  box(w, h, d, c, x, y, z, o = {}) { return this.add(rounded(w, h, d, o.r ?? Math.min(0.09, Math.min(w, h, d) * 0.3)), c, x, y, z, o); }
  cyl(r, h, c, x, y, z, o = {}) { return this.add(new THREE.CylinderGeometry(o.r2 ?? r, r, h, o.n ?? 16), c, x, y, z, o); }
  ball(r, c, x, y, z, o = {}) { return this.add(new THREE.SphereGeometry(r, o.n ?? 14, o.n2 ?? 10), c, x, y, z, o); }
  side(points, d, c, x, y, z, r = 0.05) { // a side view, given thickness
    const s = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b))), g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 2 }); g.translate(0, 0, -(d - 2 * r) / 2); return this.add(g, c, x, y, z);
  }
  lathe(points, c, x, y, z, o = {}) { return this.add(new THREE.LatheGeometry(points.map(([a, b]) => new THREE.Vector2(a, b)), o.n ?? 16), c, x, y, z, o); }
  wheel(x, y, z, r, w = 0.2) { return this.cyl(r, w, C.rubber, x, y, z, { rx: Math.PI / 2, n: 18 }).cyl(r * 0.52, w + 0.04, C.steel, x, y, z, { rx: Math.PI / 2, n: 12 }); }
  person(x, y, z, shirt, o = {}) { // a passenger, seen from the waist up
    this.box(0.36, 0.46, 0.4, shirt, x, y + 0.23, z, { r: 0.12 }).ball(0.23, o.skin || C.skin, x + 0.03, y + 0.68, z).ball(0.245, C.hair, x - 0.03, y + 0.75, z, { sy: 0.8 });
    if (o.cap) this.cyl(0.24, 0.12, o.cap, x, y + 0.86, z); if (o.arm) this.box(0.4, 0.12, 0.12, shirt, x + 0.26, y + 0.32, z + 0.18, { r: 0.05 }); return this;
  }
  bake(mat = paint) { const m = new THREE.Mesh(mergeGeometries(this.parts), mat); m.castShadow = m.receiveShadow = true; this.parts = []; return m; }
}

// ---- things that carry you ----
const auto = (body = C.yellow, top = C.black) => {
  const k = new Kit();
  k.side([[-1.2, 0.32], [-1.24, 1.0], [-1.16, 1.06], [0.42, 1.06], [0.62, 0.98], [0.98, 0.92], [1.2, 0.62], [1.22, 0.36], [0.4, 0.3]], 1.36, body, 0, 0, 0, 0.09); // tub and nose
  k.box(1.02, 0.5, 1.42, '#4a2a22', -0.32, 0.86, 0, { r: 0.05 }); // the open doorway
  k.box(0.62, 0.3, 1.1, '#8d2f2b', -0.72, 0.98, 0).box(0.2, 0.62, 1.12, '#8d2f2b', -1.02, 1.3, 0);
  k.side([[-1.28, 1.52], [-1.16, 1.94], [-0.98, 2.06], [0.42, 2.02], [0.62, 1.86], [0.56, 1.76], [-1.1, 1.72]], 1.5, top, 0, 0, 0, 0.07); // canopy
  k.box(0.14, 1.02, 1.42, top, -1.2, 1.36, 0, { r: 0.06 });
  for (const z of [-0.64, 0.64]) k.box(0.08, 0.98, 0.08, C.dark, 0.62, 1.44, z, { rz: 0.16 }).box(0.07, 0.8, 0.07, C.dark, -0.28, 1.42, z);
  k.box(0.05, 0.72, 1.18, C.glass, 0.68, 1.46, 0, { rz: 0.16, r: 0.02 });
  k.person(0.2, 0.86, 0, C.khaki, { arm: true });
  k.box(0.1, 0.2, 1.44, C.red, 0.3, 0.86, 0, { r: 0.03, sx: 9 }).box(0.06, 0.12, 0.62, C.white, 1.24, 0.5, 0, { r: 0.02 });
  k.ball(0.13, '#fff6c9', 1.18, 0.8, 0).box(0.1, 0.12, 0.2, C.orange, -1.27, 0.82, 0.5).box(0.1, 0.12, 0.2, C.orange, -1.27, 0.82, -0.5);
  k.side([[0.62, 0.36], [0.7, 0.56], [0.98, 0.62], [1.22, 0.44], [1.24, 0.3]], 0.42, top, 0, 0, 0, 0.04);
  return k.wheel(0.92, 0.27, 0, 0.27).wheel(-0.78, 0.27, 0.62, 0.27).wheel(-0.78, 0.27, -0.62, 0.27).bake();
};
const cardboard = () => { const k = new Kit(), b = '#c99a5f', d = '#a97b45'; k.box(2.4, 0.95, 1.3, b, 0, 0.78, 0, { r: 0.02 }).box(1.7, 0.75, 1.3, b, -0.3, 1.6, 0, { r: 0.02, rz: 0.03 }).box(0.8, 0.5, 1.36, '#6d4a28', -0.3, 1.52, 0, { r: 0.02 }); k.box(0.16, 1, 1.34, '#e8dcb4', 0.5, 0.78, 0, { r: 0.01 }).box(0.16, 0.8, 1.34, '#e8dcb4', -0.9, 1.6, 0, { r: 0.01, rz: 0.2 }); for (const x of [-0.75, 0.8]) for (const z of [-0.68, 0.68]) k.cyl(0.3, 0.08, d, x, 0.3, z, { rx: Math.PI / 2, n: 9 }); return k.bake(); };
const bus = (c) => {
  const k = new Kit(); k.box(5.1, 1.0, 1.7, c, 0, 0.92, 0, { r: 0.14 }).box(5.0, 1.05, 1.62, C.cream, 0, 1.84, 0, { r: 0.16 }).box(4.7, 0.14, 1.5, c, 0, 2.4, 0, { r: 0.06 }).box(5.14, 0.16, 1.74, C.yellow, 0, 1.36, 0, { r: 0.03 });
  for (let i = 0; i < 5; i++) { const x = -1.98 + i * 0.86; k.box(0.68, 0.6, 1.66, C.dark, x, 1.86, 0, { r: 0.05 }); if (i !== 1) k.person(x, 1.42, 0.62, [C.pink, C.white, C.green, C.orange, C.blue][i], { skin: i % 2 ? C.skin : C.skinDark }); }
  k.box(0.1, 0.72, 1.46, C.glass, 2.5, 1.86, 0, { r: 0.04 }).box(0.12, 0.22, 0.9, C.black, 2.56, 0.62, 0).ball(0.13, '#fff6c9', 2.56, 0.88, 0.62).ball(0.13, '#fff6c9', 2.56, 0.88, -0.62);
  k.box(1.1, 0.34, 0.9, C.wood, -1.4, 2.62, 0).box(0.7, 0.44, 0.7, C.blue, -0.3, 2.68, 0.1).box(0.6, 0.3, 0.8, C.red, 0.6, 2.6, -0.1);
  for (const x of [-1.6, 1.6]) for (const z of [-0.74, 0.74]) k.wheel(x, 0.42, z, 0.42, 0.26); return k.bake();
};
const cab = (k, x, c) => { // the nose of an Indian lorry: a crown, a wide screen and too much paint
  k.box(1.25, 1.5, 1.7, c, x, 1.22, 0, { r: 0.12 }).box(1.32, 0.34, 1.8, C.yellow, x, 2.1, 0, { r: 0.1 }).box(0.1, 0.6, 1.4, C.glass, x + 0.62, 1.56, 0, { r: 0.04 }).box(0.7, 0.5, 1.74, C.dark, x + 0.1, 1.54, 0, { r: 0.05 }).person(x + 0.05, 1.06, 0.5, C.white);
  k.box(0.12, 0.34, 1.2, C.cream, x + 0.64, 0.86, 0).box(0.16, 0.2, 1.84, C.black, x + 0.64, 0.5, 0); for (const z of [-0.62, 0.62]) k.ball(0.15, '#fff6c9', x + 0.66, 0.9, z); for (let i = 0; i < 5; i++) k.ball(0.09, [C.red, C.white, C.green][i % 3], x + 0.62, 2.12, -0.68 + i * 0.34);
};
const tanker = () => { const k = new Kit(); cab(k, 1.4, C.blue); k.cyl(0.82, 2.7, C.cream, -0.72, 1.55, 0, { rz: Math.PI / 2, n: 20 }); for (const x of [-1.9, -0.72, 0.46]) k.cyl(0.86, 0.14, C.blue, x, 1.55, 0, { rz: Math.PI / 2, n: 20 }); k.cyl(0.26, 0.3, C.steel, -0.9, 2.44, 0).box(3.1, 0.2, 1.3, C.dark, -0.6, 0.66, 0).cyl(0.07, 0.6, C.steel, -2.2, 0.9, 0.4); for (const [x, z] of [[-1.6, 0.7], [-1.6, -0.7], [-0.7, 0.7], [-0.7, -0.7], [1.4, 0.72], [1.4, -0.72]]) k.wheel(x, 0.4, z, 0.4, 0.26); return k.bake(); };
const truck = () => {
  const k = new Kit(); cab(k, 1.45, C.red); k.box(2.95, 1.5, 1.78, C.orange, -0.72, 1.5, 0, { r: 0.06 }).box(2.6, 1.4, 1.5, '#8a5a34', -0.72, 1.62, 0, { r: 0.05 }).box(3.0, 0.18, 1.84, C.green, -0.72, 0.84, 0, { r: 0.03 }).box(3.0, 0.14, 1.84, C.yellow, -0.72, 2.2, 0, { r: 0.03 });
  for (let i = 0; i < 6; i++) k.box(0.08, 1.24, 1.86, C.blue, -2.06 + i * 0.54, 1.5, 0, { r: 0.02 }); for (const [x, z, h] of [[-1.7, 0.2, 0.5], [-0.9, -0.3, 0.66], [-0.1, 0.2, 0.46]]) k.box(0.8, h, 0.9, '#d9c08c', x, 2.3 + h / 2 - 0.1, z, { r: 0.16 });
  k.box(3.6, 0.2, 1.2, C.dark, -0.3, 0.62, 0); for (const [x, z] of [[-1.5, 0.72], [-1.5, -0.72], [1.45, 0.74], [1.45, -0.74]]) k.wheel(x, 0.44, z, 0.44, 0.28); return k.bake();
};
const metro = () => { const k = new Kit(); k.box(9.6, 1.62, 1.8, '#eef0ec', 0, 1.1, 0, { r: 0.3 }).box(9.64, 0.26, 1.84, C.red, 0, 0.72, 0, { r: 0.05 }).box(9.2, 0.16, 1.5, C.steel, 0, 1.96, 0); for (let i = 0; i < 9; i++) k.box(0.76, 0.58, 1.84, '#28465c', -4 + i, 1.36, 0, { r: 0.06 }); k.box(0.12, 0.7, 1.3, '#28465c', 4.78, 1.34, 0); for (const x of [-3.2, -2.4, 2.4, 3.2]) k.cyl(0.24, 1.5, C.dark, x, 0.24, 0, { rx: Math.PI / 2 }); return k.bake(); };
const heli = () => { const k = new Kit(); k.ball(0.92, C.green, 0.3, 1.05, 0, { sx: 1.25, sy: 0.86, sz: 0.85 }).ball(0.72, C.glass, 0.82, 1.12, 0, { sy: 0.8, sz: 0.88 }).box(2.1, 0.26, 0.26, C.green, -1.5, 1.24, 0, { r: 0.1 }).box(0.16, 0.8, 0.12, C.yellow, -2.5, 1.5, 0, { rz: -0.2 }).box(1.9, 0.18, 1.6, C.yellow, 0.1, 0.72, 0, { r: 0.05, sz: 0.94 }); k.cyl(0.08, 0.4, C.dark, 0.2, 1.95, 0); for (const z of [-0.6, 0.6]) k.box(1.9, 0.08, 0.08, C.dark, 0.2, 0.06, z).cyl(0.04, 0.5, C.dark, 0.6, 0.3, z).cyl(0.04, 0.5, C.dark, -0.3, 0.3, z); const g = new THREE.Group(), r = new Kit().box(4.4, 0.05, 0.22, C.dark, 0, 0, 0).box(0.22, 0.05, 4.4, C.dark, 0, 0, 0).bake(); r.position.set(0.2, 2.15, 0); r.name = 'rotor'; g.add(k.bake(), r); return g; };
const beast = (k, body, spots) => { for (const [x, z] of [[-0.72, 0.28], [-0.72, -0.28], [0.62, 0.28], [0.62, -0.28]]) k.cyl(0.13, 0.7, body, x, 0.42, z, { r2: 0.16, n: 10 }).cyl(0.15, 0.14, C.dark, x, 0.07, z, { n: 10 }); k.box(1.95, 0.88, 0.9, body, 0, 1.12, 0, { r: 0.32 }); if (spots) k.ball(0.34, spots, -0.36, 1.3, 0.3, { sy: 0.8, sz: 0.6 }).ball(0.26, spots, 0.36, 1.0, 0.34, { sz: 0.5 }).ball(0.3, spots, 0.1, 1.42, -0.2, { sy: 0.5 }); };
const cow = () => { const k = new Kit(); beast(k, C.cow, '#7a4a35'); k.ball(0.3, C.cow, 0.42, 1.6, 0, { sy: 0.7 }).box(0.62, 0.52, 0.5, C.cow, 1.24, 1.42, 0, { r: 0.18 }).box(0.32, 0.36, 0.44, '#e7a596', 1.56, 1.3, 0, { r: 0.12 }); for (const z of [-1, 1]) k.box(0.12, 0.16, 0.34, C.cow, 1.02, 1.58, z * 0.38, { r: 0.05, rx: z * 0.3 }).ball(0.065, C.black, 1.5, 1.52, z * 0.22).cyl(0.07, 0.4, '#e9cf9a', 1.12, 1.84, z * 0.2, { r2: 0.02, rx: z * 0.35, n: 8 }); k.lathe([[0.27, 0], [0.33, 0.08], [0.27, 0.16]], C.orange, 0.92, 1.22, 0, { rz: -1.1 }).cyl(0.04, 0.8, C.cow, -1.02, 1.0, 0, { rz: -0.2, n: 6 }).ball(0.1, '#7a4a35', -1.1, 0.58, 0); return k.bake(); };
const horse = () => { const k = new Kit(); beast(k, C.white); k.box(0.42, 1.0, 0.4, C.white, 1.02, 1.72, 0, { r: 0.14, rz: -0.5 }).box(0.72, 0.38, 0.36, C.white, 1.42, 2.1, 0, { r: 0.13, rz: -0.3 }).box(0.16, 0.9, 0.16, '#cfc4b2', 0.8, 1.86, 0, { rz: -0.5 }).box(0.8, 0.16, 1.0, C.red, -0.1, 1.56, 0, { r: 0.06 }).box(0.84, 0.6, 1.02, C.red, -0.1, 1.24, 0, { r: 0.05 }).box(0.88, 0.1, 1.06, C.yellow, -0.1, 0.94, 0, { r: 0.03 }); for (const z of [-0.12, 0.12]) k.ball(0.055, C.black, 1.5, 2.2, z * 1.55); k.box(0.1, 0.4, 0.42, C.yellow, 1.24, 2.06, 0, { rz: -0.3 }); k.person(-0.1, 1.6, 0, '#e8c04a').ball(0.3, C.pink, -0.12, 2.48, 0, { sy: 0.6 }).box(0.08, 0.4, 0.1, C.yellow, 0, 2.72, 0).cyl(0.05, 0.9, C.white, -1.1, 1.0, 0, { rz: -0.4, n: 6 }); return k.bake(); };

// ---- things that break ----
const pigeon = () => { const k = new Kit(), g = '#9aa3b5'; k.ball(0.3, g, 0, 0, 0, { sx: 1.35, sy: 0.85, sz: 0.8 }).ball(0.17, '#5e7a86', 0.36, 0.22, 0).box(0.16, 0.05, 0.06, C.orange, 0.56, 0.2, 0, { r: 0.02 }).box(0.36, 0.06, 0.26, '#707a8e', -0.5, 0.04, 0, { r: 0.02 }); for (const z of [-1, 1]) k.ball(0.035, C.orange, 0.44, 0.28, z * 0.13); const wing = () => new Kit().box(0.4, 0.05, 0.6, '#c3cad6', 0, 0, 0.3, { r: 0.02 }).bake(), p = new THREE.Group(), l = wing(), r = wing(); l.name = 'wingL'; r.name = 'wingR'; r.scale.z = -1; l.position.y = r.position.y = 0.1; p.add(k.bake(), l, r); return p; };
const cloth = (c, w = 0.8, h = 1) => { const k = new Kit(); k.box(w, h, 0.05, c, 0, -h / 2, 0, { r: 0.02 }); return k; };
const laundry = () => { const g = new THREE.Group(); g.add(new Kit().cyl(0.025, 4.8, C.white, 0, 0.95, 0, { rz: Math.PI / 2, n: 6 }).bake()); [[C.pink, 0.95, 1.6], [C.white, 0.7, 0.9], [C.blue, 0.62, 1.1], [C.orange, 0.95, 1.3], [C.green, 0.6, 0.8]].forEach(([c, w, h], i) => { const k = cloth(c, w, h); k.box(0.07, 0.16, 0.1, C.yellow, -w * 0.3, 0.02, 0).box(0.07, 0.16, 0.1, C.yellow, w * 0.3, 0.02, 0); if (i % 2) k.box(w * 0.5, 0.26, 0.06, c, w * 0.62, -0.2, 0, { r: 0.02, rz: -0.5 }).box(w * 0.5, 0.26, 0.06, c, -w * 0.62, -0.2, 0, { r: 0.02, rz: 0.5 }); const m = k.bake(); m.name = 'cloth'; m.position.set(-1.8 + i * 0.95, 0.95, 0); g.add(m); }); return g; };
const kite = () => { const k = new Kit(); k.box(1.0, 1.0, 0.05, C.red, 0, 0, 0, { rz: Math.PI / 4, r: 0.02 }).box(0.5, 0.5, 0.07, C.yellow, 0, 0, 0, { rz: Math.PI / 4, r: 0.02 }).box(1.36, 0.04, 0.09, C.wood, 0, 0, 0).box(0.04, 1.36, 0.09, C.wood, 0, 0, 0); for (let i = 0; i < 4; i++) k.box(0.2, 0.16, 0.05, [C.green, C.white][i % 2], -0.12 * i, -0.9 - i * 0.24, 0, { rz: i, r: 0.02 }); return k.bake(); };
const flex = (texture) => { const g = new THREE.Group(), k = new Kit(); k.box(4.9, 0.1, 0.1, C.wood, 0, 1.12, -0.05).box(4.9, 0.1, 0.1, C.wood, 0, -1.12, -0.05).box(0.1, 2.3, 0.1, C.wood, -2.4, 0, -0.05).box(0.1, 2.3, 0.1, C.wood, 2.4, 0, -0.05); const face = new THREE.Mesh(new THREE.PlaneGeometry(4.75, 2.15), new THREE.MeshLambertMaterial({ map: texture, side: THREE.DoubleSide })); face.castShadow = true; g.add(k.bake(), face); return g; };
const thela = (k, c) => { k.box(2.9, 0.16, 1.4, c, 0, 0.86, 0, { r: 0.05 }).box(2.94, 0.24, 1.44, C.wood, 0, 0.74, 0, { r: 0.04 }); for (const x of [-0.95, 0.95]) for (const z of [-0.62, 0.62]) k.wheel(x, 0.36, z, 0.36, 0.09); k.box(0.7, 0.08, 0.08, C.wood, -1.7, 0.86, 0.4).box(0.7, 0.08, 0.08, C.wood, -1.7, 0.86, -0.4); };
const awning = (k, w, y, a, b) => { const n = 6; for (let i = 0; i < n; i++) k.box(w / n + 0.01, 0.1, 1.9, i % 2 ? a : b, -w / 2 + (i + 0.5) * (w / n), y, 0.12, { rx: 0.22, r: 0.03 }).box(w / n + 0.01, 0.3, 0.06, i % 2 ? a : b, -w / 2 + (i + 0.5) * (w / n), y - 0.34, 1.06, { r: 0.03 }); for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) k.cyl(0.05, y, C.wood, x, y / 2, 0.8, { n: 8 }).cyl(0.05, y + 0.3, C.wood, x, y / 2 + 0.1, -0.7, { n: 8 }); };
const chai = () => { const k = new Kit(); k.box(2.7, 0.95, 1.1, C.blue, 0, 0.48, 0, { r: 0.07 }).box(2.84, 0.12, 1.24, C.cream, 0, 1.0, 0, { r: 0.04 }); awning(k, 3.0, 2.45, C.red, C.white); k.lathe([[0.02, 0], [0.34, 0.02], [0.38, 0.22], [0.24, 0.44], [0.05, 0.5]], C.steel, -0.7, 1.06, 0.1).cyl(0.05, 0.42, C.steel, -0.3, 1.34, 0.1, { rz: -0.9, n: 8 }).cyl(0.34, 0.1, C.dark, -0.7, 1.07, 0.1).box(0.7, 0.34, 0.5, C.orange, 0.75, 1.22, -0.2); for (let i = 0; i < 5; i++) k.cyl(0.075, 0.17, '#c98042', 0.1 + i * 0.22, 1.15, 0.42, { r2: 0.09, n: 8 }); k.person(0.1, 0.95, -0.55, C.white, { skin: C.skinDark }); return k.bake(); };
const pots = () => { const k = new Kit(), P = [[0.05, 0], [0.34, 0.06], [0.46, 0.34], [0.3, 0.6], [0.2, 0.66], [0.27, 0.76]]; for (const [x, y, z, s, c] of [[-0.8, 0, 0.1, 1.15, C.clay], [0.05, 0, 0.35, 1.05, '#a84f2e'], [0.85, 0, 0, 1.2, C.clay], [-0.4, 0, -0.55, 1.1, '#cf7a4c'], [0.45, 0, -0.55, 1.1, C.clay], [-0.36, 0.74, 0, 0.95, '#cf7a4c'], [0.46, 0.76, -0.1, 0.95, '#a84f2e'], [0.05, 1.4, -0.05, 0.8, C.clay]]) k.lathe(P, c, x, y, z, { s }).lathe([[0.462, 0.3], [0.475, 0.34], [0.462, 0.38]], C.cream, x, y, z, { s }); return k.bake(); };
const crackers = () => { const k = new Kit(); k.box(1.7, 0.75, 1.1, C.red, 0, 0.38, 0, { r: 0.05 }).box(1.74, 0.2, 1.14, C.yellow, 0, 0.4, 0, { r: 0.03 }); for (let i = 0; i < 6; i++) { const x = -0.62 + i * 0.25; k.cyl(0.1, 0.56, [C.green, C.yellow, C.pink][i % 3], x, 1.0, (i % 2) * 0.3 - 0.1, { rz: (i - 2.5) * 0.06, n: 10 }).cyl(0.12, 0.2, C.white, x + (2.5 - i) * -0.035, 1.36, (i % 2) * 0.3 - 0.1, { r2: 0.01, rz: (i - 2.5) * 0.06, n: 10 }); } return k.bake(shine); };

// ---- small things ----
const coin = () => { const k = new Kit(); k.cyl(0.36, 0.11, '#ffc21a', 0, 0, 0, { rx: Math.PI / 2, n: 22 }).cyl(0.27, 0.13, '#e79a0c', 0, 0, 0, { rx: Math.PI / 2, n: 22 }).box(0.26, 0.05, 0.16, '#fff0b0', 0, 0.12, 0, { r: 0.01 }).box(0.26, 0.05, 0.16, '#fff0b0', 0, 0.02, 0, { r: 0.01 }).box(0.05, 0.3, 0.16, '#fff0b0', 0.02, -0.06, 0, { r: 0.01, rz: 0.6 }); const m = k.bake(shine); m.receiveShadow = false; return m; };
const tiffin = () => { const k = new Kit(); for (let i = 0; i < 3; i++) k.cyl(0.34, 0.26, C.steel, 0, -0.34 + i * 0.29, 0, { n: 20 }).cyl(0.36, 0.05, '#e8edf0', 0, -0.2 + i * 0.29, 0, { n: 20 }); return k.box(0.07, 0.96, 0.12, C.red, 0.38, 0, 0).box(0.07, 0.96, 0.12, C.red, -0.38, 0, 0).box(0.8, 0.08, 0.14, C.red, 0, 0.5, 0).bake(); };
const slipper = () => new Kit().box(0.56, 0.09, 0.26, C.blue, 0, 0, 0, { r: 0.04 }).box(0.08, 0.1, 0.24, C.white, 0.06, 0.08, 0, { r: 0.03 }).bake();
const sintex = () => { const k = new Kit(); k.cyl(0.62, 1.15, '#2d2c33', 0, 0.62, 0, { n: 18 }).cyl(0.4, 0.22, '#2d2c33', 0, 1.3, 0, { r2: 0.2 }); for (let i = 0; i < 4; i++) k.cyl(0.66, 0.08, '#3d3c45', 0, 0.22 + i * 0.27, 0, { n: 18 }); return k.bake(); };
const dish = () => new Kit().cyl(0.05, 0.7, C.steel, 0, 0.35, 0, { n: 6 }).lathe([[0.02, 0], [0.3, 0.05], [0.52, 0.2]], C.white, 0, 0.75, 0, { rx: 1.0, rz: -0.4 }).bake();
const tree = () => new Kit().cyl(0.26, 2.4, '#7a4b30', 0, 1.2, 0, { r2: 0.17, n: 8 }).ball(1.35, '#3f9a4f', 0, 3.2, 0, { n: 9, n2: 7 }).ball(1.0, '#57b05c', 0.85, 2.8, 0.4, { n: 8, n2: 6 }).ball(0.95, '#338845', -0.9, 2.9, 0.1, { n: 8, n2: 6 }).ball(0.8, '#66bd62', 0.1, 4.1, 0.2, { n: 8, n2: 6 }).bake();
const palm = () => { const k = new Kit(); for (let i = 0; i < 5; i++) k.cyl(0.2 - i * 0.02, 1.1, i % 2 ? '#8b6440' : '#7a5636', Math.sin(i * 0.25) * 0.5, 0.5 + i * 1.0, 0, { n: 8, rz: -0.12 }); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; k.box(1.9, 0.08, 0.42, i % 2 ? '#3f9a4f' : '#57b05c', 0.45 + Math.cos(a) * 0.8, 5.35, Math.sin(a) * 0.8, { ry: -a, rz: -0.35, r: 0.03 }); } return k.bake(); };
const cloud = () => { const k = new Kit(); for (const [x, y, z, r] of [[0, 0, 0, 1.7], [1.7, -0.3, 0.2, 1.2], [-1.8, -0.35, 0, 1.25], [0.7, 0.7, -0.2, 1.2], [3, -0.7, 0, 0.7], [-3.1, -0.7, 0, 0.7]]) k.ball(r, '#ffffff', x, y, z, { n: 12, n2: 9, sy: 0.8 }); const m = k.bake(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.92 })); m.castShadow = m.receiveShadow = false; return m; };
const pier = () => new Kit().box(1.0, 9.4, 1.5, C.concrete, 0, 4.7, 0, { r: 0.18 }).box(2.0, 0.7, 4.4, C.concrete, 0, 9.55, 0, { r: 0.2 }).box(1.4, 0.7, 1.9, '#8f8780', 0, 0.35, 0, { r: 0.1 }).box(1.02, 0.34, 1.52, C.yellow, 0, 1.3, 0, { r: 0.05 }).box(1.02, 0.34, 1.52, C.black, 0, 1.64, 0, { r: 0.05 }).bake();
const tallPier = () => new Kit().box(0.9, 14, 1.2, '#c4bcb3', 0, 7, 0, { r: 0.16 }).box(1.8, 0.7, 4.0, '#c4bcb3', 0, 14.1, 0, { r: 0.2 }).bake();
const charminar = () => { const k = new Kit(), s = '#e9cfa0', d = '#c79f69'; k.box(7, 7, 7, s, 0, 3.5, 0, { r: 0.1 }); for (const a of [0, 1]) k.side([[-1.7, 0], [-1.7, 3], [-1.2, 4.3], [0, 5.3], [1.2, 4.3], [1.7, 3], [1.7, 0]], 7.12, '#7b5334', 0, 0, 0, 0.02); k.box(7.4, 0.5, 7.4, d, 0, 7.2, 0).box(6.6, 1.5, 6.6, s, 0, 8.1, 0).box(7.0, 0.35, 7.0, d, 0, 8.95, 0); for (let i = 0; i < 6; i++) k.side([[-0.32, 0], [-0.32, 0.6], [0, 1.0], [0.32, 0.6], [0.32, 0]], 6.72, '#7b5334', -2.6 + i * 1.04, 7.5, 0, 0.02); for (const x of [-3.5, 3.5]) for (const z of [-3.5, 3.5]) { k.cyl(0.72, 13, s, x, 6.5, z, { r2: 0.6, n: 12 }); for (const y of [4, 7.4, 10, 12]) k.cyl(0.95, 0.35, d, x, y, z, { n: 12 }); k.lathe([[0.68, 0], [0.86, 0.5], [0.6, 1.1], [0.12, 1.6], [0.06, 2.4]], s, x, 13, z, { n: 12 }); } return k.bake(); };
const tower = (seed) => { const k = new Kit(), c = ['#4f8fb0', '#5c7fa8', '#6aa3a8'][seed % 3], h = 15 + (seed % 4) * 3.4; k.box(6, h, 5, c, 0, h / 2, 0, { r: 0.25 }); for (let y = 1.4; y < h - 0.6; y += 1.5) k.box(6.08, 0.5, 5.08, '#d5ecf2', 0, y, 0, { r: 0.04 }); k.box(3, 1.2, 2.6, C.steel, 0.4, h + 0.5, 0).cyl(0.07, 3, C.red, 1.4, h + 2.4, 0, { n: 6 }); return k.bake(); };
const boat = () => new Kit().side([[-2, 0.5], [-1.6, 0], [1.5, 0], [2.3, 0.7]], 1.3, C.white, 0, 0, 0, 0.1).box(1.9, 0.12, 1.2, C.red, -0.2, 1.7, 0).box(3.9, 0.14, 1.36, C.blue, 0.1, 0.42, 0).cyl(0.05, 1.2, C.wood, -1, 1.1, 0.5).cyl(0.05, 1.2, C.wood, 0.6, 1.1, 0.5).bake();
const balcony = () => { const k = new Kit(); k.cyl(0.16, 7, C.concrete, 0, 3.4, -0.4).box(2.9, 0.26, 1.7, C.cream, 0, 7.0, 0, { r: 0.05 }).box(2.9, 0.1, 0.1, C.dark, 0, 7.9, 0.75); for (let i = 0; i < 9; i++) k.box(0.07, 0.85, 0.07, C.dark, -1.36 + i * 0.34, 7.5, 0.75, { r: 0.02 }); return k.bake(); };

// ---- hats, for the shop ----
const HATS = {
  helmet: () => new Kit().ball(0.56, C.blue, 0, 0.1, 0, { sy: 0.86 }).box(0.42, 0.07, 0.7, C.blue, 0.5, 0.06, 0, { r: 0.03 }).box(0.05, 0.05, 0.62, C.steel, 0.58, -0.18, 0).box(0.05, 0.05, 0.62, C.steel, 0.58, -0.32, 0),
  pagdi: () => new Kit().ball(0.6, C.pink, -0.04, 0.16, 0, { sy: 0.62 }).lathe([[0.5, 0], [0.63, 0.1], [0.52, 0.2]], C.yellow, 0, 0.06, 0, { rz: 0.16 }).box(0.08, 0.5, 0.12, C.yellow, 0.42, 0.62, 0).box(0.4, 0.8, 0.06, C.pink, -0.6, -0.2, 0, { rz: -0.2 }),
  crown: () => { const k = new Kit().cyl(0.47, 0.26, '#ffc21a', 0, 0.3, 0, { r2: 0.52 }); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; k.cyl(0.13, 0.32, '#ffc21a', Math.cos(a) * 0.46, 0.55, Math.sin(a) * 0.46, { r2: 0.01, n: 6 }).ball(0.07, C.red, Math.cos(a) * 0.5, 0.32, Math.sin(a) * 0.5, { n: 8 }); } return k; },
  shades: () => new Kit().box(0.08, 0.17, 0.34, C.black, 0.5, -0.17, 0.2, { r: 0.03 }).box(0.08, 0.17, 0.34, C.black, 0.5, -0.17, -0.2, { r: 0.03 }).box(0.06, 0.06, 0.9, C.black, 0.47, -0.12, 0),
  cap: () => new Kit().cyl(0.5, 0.26, '#8a7440', -0.02, 0.32, 0, { r2: 0.6 }).cyl(0.51, 0.1, C.black, -0.02, 0.22, 0).box(0.34, 0.06, 0.66, C.black, 0.5, 0.18, 0, { r: 0.03, rz: -0.15 }).ball(0.08, '#ffc21a', 0.52, 0.36, 0),
};

// ---- people ----
// The artists paint a character from one small sheet of colour patches, 8 across and 4 down. Changing patches changes the clothes.
function dress(image, patches) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), W = (c.width = 256), H = (c.height = 128 * 2), w = W / 8, h = H / 4; g.drawImage(image, 0, 0, W, H); const col = new THREE.Color();
  for (const [cell, hex] of Object.entries(patches)) { const [x, y] = cell.split(',').map(Number), f = g.createLinearGradient(0, y * h, 0, (y + 1) * h), tone = (k) => `#${col.set(hex).multiplyScalar(k).getHexString()}`; f.addColorStop(0, tone(1.12)); f.addColorStop(1, tone(0.62)); g.fillStyle = f; g.fillRect(x * w, y * h, w, h); }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; return t;
}
const BODY = { // which patches are skin, hair, shirt, trim and trousers on each character
  Mage: { skin: ['0,0', '7,2'], hair: ['1,0'], shirt: ['0,1', '4,0'], trim: ['3,0'], belt: ['5,0', '2,2'], legs: ['3,2', '7,1'] },
  Rogue: { skin: ['0,0'], hair: ['1,0'], shirt: ['0,1', '5,2', '6,0'], trim: ['1,1', '3,0'], belt: ['5,0'], legs: ['3,2', '7,1'] },
  Barbarian: { skin: ['0,0', '7,2'], hair: ['1,0'], shirt: ['0,1', '1,1', '2,1', '6,0'], trim: ['3,0'], belt: ['7,0'], legs: ['3,2', '7,1'] },
  Knight: { skin: ['0,0'], hair: ['1,0'], shirt: ['3,0', '0,1'], trim: ['7,0', '1,1'], belt: ['6,0'], legs: ['7,1', '4,0'] },
};
const REST = new THREE.Vector3(0, 1, 0), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();

export class Models {
  async load() {
    const L = new GLTFLoader(), [city, people] = await Promise.all(['models/city.glb', 'models/people.glb'].map((u) => L.loadAsync(u)));
    this.pack = {}; this.clips = people.animations; this.rigs = {}; this.shirts = new Map();
    for (const o of city.scene.children) this.pack[o.name] = this.flat(o); for (const o of people.scene.children) { this.rigs[o.name.slice(2)] = o; o.traverse((n) => { n.name = n.name.replace(/_\d+$/, ''); }); } // the loader numbers repeated bone names
    return this;
  }
  // One mesh per material, with the artists' texture kept.
  flat(root) {
    root.updateMatrixWorld(true); const geos = []; let map = null;
    root.traverse((o) => { if (!o.isMesh) return; const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); geos.push(g); map = o.material.map; });
    const m = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshLambertMaterial({ map })); m.castShadow = m.receiveShadow = true; return m;
  }
  // A pack model at a given size, standing on y = 0. fit: 'x' length, 'y' height.
  take(name, size, by = 'y', turn = 0) { const m = this.pack[name].clone(); m.rotation.y = turn; m.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(m), k = size / (b.max[by] - b.min[by]); m.scale.setScalar(k); m.position.y = -b.min.y * k; const g = new THREE.Group(); g.add(m); return g; }
  car(name) { return this.take(name, 2.9, 'x', Math.PI / 2); }

  clothes(kind, fit) {
    const key = kind + JSON.stringify([fit.shirt, fit.pants, fit.stripe, fit.skin, fit.hair, fit.trim]); if (this.shirts.has(key)) return this.shirts.get(key); let src; this.rigs[kind].traverse((o) => { if (o.isMesh) src = o.material.map.image; });
    const B = BODY[kind], P = {}, set = (part, c) => { for (const cell of B[part]) P[cell] = c; }; set('skin', fit.skin || C.skin); set('hair', fit.hair || C.hair); set('shirt', fit.shirt || C.red); set('trim', fit.trim || C.cream); set('belt', fit.stripe || '#5b3a28'); set('legs', fit.pants || '#33508f');
    const mat = new THREE.MeshLambertMaterial({ map: dress(src, P) }); this.shirts.set(key, mat); return mat;
  }
  // A jointed person. Bones are turned by the game's own ragdoll, or by one of the artists' animations.
  person(kind, fit = {}) {
    const g = cloneRig(this.rigs[kind]), mat = this.clothes(kind, fit), bones = {}, rest = {}; g.position.set(0, 0, 0);
    g.traverse((o) => { if (o.isMesh) { o.material = mat; o.castShadow = true; o.frustumCulled = false; if (/Hat|Helmet/.test(o.name) || (/Cape/.test(o.name) && !fit.cape)) o.visible = false; if (/Cape/.test(o.name) && fit.cape) o.material = new THREE.MeshLambertMaterial({ color: fit.cape, side: THREE.DoubleSide }); } bones[o.name] = o; });
    g.updateMatrixWorld(true); for (const n of ['chest', 'hips', 'head', 'upperarml', 'upperarmr', 'lowerarml', 'lowerarmr', 'upperlegl', 'upperlegr', 'lowerlegl', 'lowerlegr', 'handr', 'handl', 'footl', 'footr', 'spine']) { const b = bones[n]; rest[n] = { q: b.getWorldQuaternion(new THREE.Quaternion()), local: b.quaternion.clone(), up: b.parent.getWorldQuaternion(new THREE.Quaternion()).invert(), dir: REST.clone().applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion())) }; }
    if (fit.hat && HATS[fit.hat]) { const h = HATS[fit.hat]().bake(); h.scale.setScalar(1); h.rotation.y = -Math.PI / 2; h.position.y = 0.72; bones.head.add(h); }
    const shoes = ['l', 'r'].map((s) => { const m = slipper(); m.rotation.y = -Math.PI / 2; m.name = 'slipper'; bones[`foot${s}`].add(m); m.position.copy(bones[`foot${s}`].worldToLocal(v1.set(s === 'l' ? 0.17 : -0.17, -0.02, 0.06))); m.quaternion.copy(bones[`foot${s}`].getWorldQuaternion(q1).invert()).multiply(q2.setFromAxisAngle(REST, -Math.PI / 2)); return m; });
    if (kind === 'Mage' && !fit.cape && !fit.hat) { const k = new Kit(); k.box(0.62, 0.66, 0.3, '#2b5fb0', 0, 0.98, -0.42).box(0.44, 0.3, 0.12, '#ffbe0b', 0, 0.86, -0.6).box(0.1, 0.5, 0.05, '#1f3f78', -0.23, 1.06, 0.31).box(0.1, 0.5, 0.05, '#1f3f78', 0.23, 1.06, 0.31).box(0.2, 0.26, 0.03, '#ffffff', 0, 0.86, 0.37).box(0.2, 0.08, 0.035, '#1d8a5b', 0, 0.95, 0.372).box(0.07, 0.08, 0.036, '#8d5433', -0.04, 0.85, 0.372); const bag = k.bake(); g.add(bag); g.updateMatrixWorld(true); bones.chest.attach(bag); } // a college bag and an ID card
    const root = new THREE.Group(); root.add(g); root.userData = { g, bones, rest, shoes, mat, mixer: null }; return root;
  }
  // Points one limb along a direction given in the person's own space.
  aim(person, name, dir, bend = 0) { const { bones, rest } = person.userData, r = rest[name], b = bones[name]; q1.setFromUnitVectors(r.dir, v1.copy(dir).normalize()); b.quaternion.copy(r.up).multiply(q1).multiply(r.q); const low = name.replace('upper', 'lower'); if (low !== name) bones[low].quaternion.copy(rest[low].local).multiply(q2.setFromAxisAngle(v2.set(1, 0, 0), bend)); }
  play(person, clip, speed = 1) { const u = person.userData; u.mixer ||= new THREE.AnimationMixer(u.g); const a = u.mixer.clipAction(this.clips.find((c) => c.name === clip)); if (u.now === a) return; u.now?.stop(); a.reset().play(); a.timeScale = speed; u.now = a; }

  make(kind, arg) {
    const K = { auto: () => auto(), sauto: () => auto('#2f9e62', C.yellow), fake: cardboard, tank: tanker, truck, metro, heli, horse, cow, pigeon, laundry, kite, chai, pots, crackers, coin, tiffin, slipper, sintex, dish, tree, palm, cloud, pier, tallPier, charminar, boat, balcony };
    if (K[kind]) return K[kind](); if (kind.startsWith('bus#')) return bus(kind.slice(3)); if (kind.startsWith('tower')) return tower(+kind.slice(5)); if (kind === 'flex') return flex(arg);
    if (kind === 'pigeons') { const g = new THREE.Group(); [[-0.9, 0.3, 0.2, 1], [0, -0.2, 0.5, 1.15], [0.9, 0.35, -0.1, 0.95], [0.3, 0.8, -0.5, 0.85]].forEach(([x, y, z, s]) => { const p = pigeon(); p.position.set(x, y, z); p.scale.setScalar(s); g.add(p); }); return g; }
    if (kind === 'fruit') { const g = new THREE.Group(), k = new Kit(); thela(k, C.green); k.cyl(0.05, 2.3, C.wood, -0.2, 1.9, -0.5, { n: 8 }).lathe([[1.5, 0], [0.9, 0.4], [0.05, 0.62]], C.orange, -0.2, 2.7, -0.4, { n: 8 }).person(-1.9, 0.5, 0, C.white, { skin: C.skinDark }); g.add(k.bake()); ['crate_tomatoes', 'crate_carrots', 'crate_lettuce'].forEach((n, i) => { const c = this.take(n, 0.92, 'x'); c.position.set(-0.94 + i * 0.94, 0.94, 0.12); g.add(c); }); return g; }
    if (kind.startsWith('cabcar')) return this.car(arg); if (kind === 'scooter') { const m = this.take('moto', 2.7, 'x', Math.PI / 2); return m; }
    const [name, size, by, turn] = kind.split('|'); return this.take(name, +size, by || 'y', +turn || 0);
  }
}
export { THREE };
