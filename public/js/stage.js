// Puts the world on screen in 3D. Reads the world, never changes it.
// The rules in world.js work in pixels with y pointing down. Here 40 pixels are one unit and y points up.
import { Models, THREE, C } from './models.js';
import { L1, L2, PX, START, GOAL, STAGE, JUGAAD_TIME } from './world.js';
const U = 40, FOV = 30, PLAY = 1.2, INK = '#1c1820', YEL = '#ffbe0b', DISPLAY = '"Bowlby One", "Arial Black", sans-serif', TEXT = '"Baloo 2", sans-serif';
// top, middle and horizon of the sky, then the sun: colour, strength, and how bright the shade is
const SKY = {
  dawn: ['#5a7fb5', '#f0b196', '#ffe0b0', '#ffc894', 2.5, 1.5], morning: ['#3f9fd8', '#9fd9ea', '#fdf0cf', '#fff0cf', 2.9, 1.7], haze: ['#c9a96a', '#ecd49a', '#fbecc6', '#ffe0a0', 2.4, 1.7], noon: ['#2287d6', '#86cff0', '#e6f6f0', '#ffffff', 3.1, 1.7],
  rain: ['#54697c', '#8296a3', '#b6c3c6', '#cfdde6', 1.3, 1.9], sunset: ['#7c3f86', '#f07f52', '#ffd07a', '#ffa25e', 2.9, 1.35], night: ['#0c1330', '#223368', '#5a5f98', '#a9bcff', 1.3, 1.15], jugaad: ['#ff5a36', '#ff9a1f', '#ffe066', '#fff0a0', 3.1, 1.9],
};
const hash = (n) => Math.abs(Math.sin(n * 12.9898 + 4.1) * 43758.5453) % 1, mod = (a, n) => ((a % n) + n) % n, clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const A = new THREE.Color(), B = new THREE.Color(), V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), X = new THREE.Matrix4(), S = new THREE.Vector3(), EU = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0);
const CROWD = [['Mage', '#2f7fe0', '#4b4f5c'], ['Rogue', C.pink, '#5b2a63'], ['Knight', C.white, '#6d5a43'], ['Mage', C.orange, '#33508f'], ['Rogue', C.green, C.cream], ['Knight', '#7a4bd1', '#2b2a30']];
const FLEX = [['VOTE BUNTY', 'Symbol: pressure cooker'], ['HAPPY BIRTHDAY BHAI', 'From: the whole lane'], ['VOTE BUNTY', 'He filled one pothole'], ['GRAND OPENING', 'Third time this month']];

// ---- painted signs ----
const signs = new Map();
function sign(key, w, h, draw) { if (signs.has(key)) return signs.get(key); const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; signs.set(key, t); return t; }
function fitText(g, text, w, h, size, font, max = 3) { let lines; do { g.font = font(size); lines = []; let l = ''; for (const q of text.split(' ')) { if (l && g.measureText(`${l} ${q}`).width > w) { lines.push(l); l = q; } else l = l ? `${l} ${q}` : q; } lines.push(l); size -= 3; } while ((lines.length > max || lines.length * size * 1.12 > h || lines.some((l) => g.measureText(l).width > w)) && size > 14); return [lines, size + 3]; }
const hoarding = (text, i) => sign(`h${text}`, 768, 340, (g, w, h) => {
  const [bg, fg, edge] = [['#ffc21a', '#1c1820', '#d9362b'], ['#b9281f', '#fff1d2', '#ffc21a'], ['#fff1d2', '#1d5c44', '#1d8a5b'], ['#1f4f96', '#fff1d2', '#ffc21a']][i % 4]; g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.1)'; for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(w / 2, h * 1.2); g.arc(w / 2, h * 1.2, w, Math.PI + (k * Math.PI) / 9, Math.PI + ((k + 0.5) * Math.PI) / 9); g.fill(); }
  g.strokeStyle = edge; g.lineWidth = 16; g.strokeRect(16, 16, w - 32, h - 32); g.lineWidth = 4; g.strokeRect(34, 34, w - 68, h - 68); g.textAlign = 'center'; g.textBaseline = 'middle'; const [lines, s] = fitText(g, text, w - 130, h - 96, 92, (n) => `${n}px ${DISPLAY}`);
  lines.forEach((l, k) => { const y = h / 2 + (k - (lines.length - 1) / 2) * s * 1.1 + 4; g.fillStyle = 'rgba(0,0,0,.28)'; g.fillText(l, w / 2 + 5, y + 6); g.fillStyle = fg; g.fillText(l, w / 2, y); });
});
const board = (text, end) => sign(`b${text}${end}`, 640, 150, (g, w, h) => { g.fillStyle = end ? '#c42a20' : '#13694a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 7; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; const [l, s] = fitText(g, text.toUpperCase(), w - 70, h, 76, (n) => `800 ${n}px ${TEXT}`, 1); g.font = `800 ${s}px ${TEXT}`; g.fillText(l[0], w / 2, h / 2 + 7); });
const banner = (i) => sign(`f${i}`, 640, 290, (g, w, h) => { const [a, b] = FLEX[i]; g.fillStyle = ['#ff8c1a', '#e2497f', '#1d8a5b', '#ffc21a'][i]; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.24)'; g.beginPath(); g.arc(120, 170, 96, 0, 7); g.fill(); g.fillStyle = '#8d5433'; g.beginPath(); g.arc(120, 150, 52, 0, 7); g.fill(); g.fillStyle = '#241b1b'; g.beginPath(); g.arc(120, 136, 54, 3.0, 6.4); g.fill(); g.fillRect(92, 160, 56, 11); g.fillStyle = '#fff'; g.fillRect(56, 205, 128, 90); g.fillStyle = INK; g.fillRect(84, 138, 28, 15); g.fillRect(126, 138, 28, 15); g.textAlign = 'left'; g.textBaseline = 'middle'; const [l, s] = fitText(g, a, w - 270, 170, 78, (n) => `${n}px ${DISPLAY}`, 3); g.fillStyle = '#fff'; l.forEach((t, k) => g.fillText(t, 236, 110 + (k - (l.length - 1) / 2) * s * 1.05)); g.font = `800 30px ${TEXT}`; g.fillStyle = INK; g.fillText(b, 236, 240); });
const shopfront = (text, i) => sign(`s${text}`, 512, 96, (g, w, h) => { g.fillStyle = ['#b9281f', '#1f4f96', '#13694a', '#7a3a86'][i % 4]; g.fillRect(0, 0, w, h); g.fillStyle = '#ffc21a'; g.fillRect(0, h - 10, w, 10); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; const [l, s] = fitText(g, text, w - 40, h, 56, (n) => `${n}px ${DISPLAY}`, 1); g.font = `${s}px ${DISPLAY}`; g.fillText(l[0], w / 2, h / 2 - 2); });
const stripes = (a, b) => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.fillStyle = a; g.fillRect(0, 0, 32, 32); g.fillStyle = b; for (const k of [-32, 0]) { g.beginPath(); g.moveTo(0, k + 32); g.lineTo(32, k + 16); g.lineTo(32, k + 32); g.lineTo(0, k + 48); g.fill(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; };

// Many small copies of one shape in a single draw.
class Swarm {
  constructor(scene, geo, n, mat) { this.m = new THREE.InstancedMesh(geo, mat, n); this.m.frustumCulled = false; this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.n = n; this.i = 0; for (let i = 0; i < n; i++) this.m.setColorAt(i, A.set('#fff')); scene.add(this.m); }
  put(x, y, z, rx, ry, rz, sx, sy, sz, c) { if (this.i >= this.n) return; X.compose(V.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz)), S.set(sx, sy, sz)); this.m.setMatrixAt(this.i, X); if (c) this.m.setColorAt(this.i, A.set(c)); this.i++; }
  done() { this.m.count = this.i; this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor.needsUpdate = true; this.i = 0; }
}

export class Painter {
  constructor(canvas) {
    this.cv = canvas; this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.ink = document.createElement('canvas'); this.ink.id = 'ink'; this.ink.setAttribute('aria-hidden', 'true'); canvas.after(this.ink); this.g = this.ink.getContext('2d');
    this.scene = new THREE.Scene(); this.lens = new THREE.PerspectiveCamera(FOV, 1, 4, 260); this.cam = { x: 0, y: 0 }; this.shake = 0; this.fit = {}; this.zoom = 1; this.live = new Map(); this.pools = {}; this.tick_ = 0; this.parts = []; this.pops = []; this.bits = []; this.papers = []; this.load_ = [0, 0]; this.grade = Math.min(2, devicePixelRatio || 1);
    this.back = document.createElement('canvas'); this.back.width = 2; this.back.height = 256; this.sky = new THREE.CanvasTexture(this.back); this.sky.colorSpace = THREE.SRGBColorSpace; this.scene.background = this.sky; this.scene.fog = new THREE.Fog('#fff', 60, 150);
    this.hemi = new THREE.HemisphereLight('#fff', '#b08a6a', 1.6); this.sun = new THREE.DirectionalLight('#fff', 2.8); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03; const s = this.sun.shadow.camera; s.near = 1; s.far = 110; s.left = -30; s.right = 30; s.top = 26; s.bottom = -22; this.scene.add(this.hemi, this.sun, this.sun.target);
    this.loaded = this.build(); this.resize(); addEventListener('resize', () => this.resize());
  }

  resize() {
    this.W = innerWidth; this.H = innerHeight; const d = (this.d = Math.min(this.grade, devicePixelRatio || 1)); this.r.setPixelRatio(d); this.r.setSize(this.W, this.H, false); this.ink.width = this.W * d; this.ink.height = this.H * d;
    this.S = Math.min(this.H / 820, this.W / 600); this.VW = this.W / this.S; this.VH = this.H / this.S; this.lens.aspect = this.W / this.H;
    // On a tall phone the road sits higher, so the thumb never covers the action.
    this.floor = this.VH > this.VW * 1.3 ? this.VH * 0.24 : 96;
  }

  async build() {
    const M = (this.models = await new Models().load()), add = (m, x, y, z, shade = true) => { m.position.set(x, y, z); m.receiveShadow = shade; this.ground.add(m); return m; }, flat = (w, d, c) => new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, d), new THREE.MeshLambertMaterial({ color: c }));
    await document.fonts?.ready; const long = 220; this.ground = new THREE.Group(); this.scene.add(this.ground);
    this.road = add(flat(long, 8.6, '#5d5964'), 0, -0.1, -0.6); this.soil = add(flat(400, 90, '#a89a6a'), 0, -0.32, -52); add(flat(long, 3.2, '#c9b9a4'), 0, 0.02, -6.4); add(flat(long, 3.0, '#c9b9a4'), 0, 0.02, 5.2); add(flat(long, 60, '#5d5964'), 0, -0.14, 36.6);
    this.water = add(new THREE.Mesh(new THREE.PlaneGeometry(400, 70), new THREE.MeshLambertMaterial({ color: '#4fa9c6' })), 0, -0.1, -44, false); this.water.rotation.x = -Math.PI / 2;
    for (const [y, c] of [[-L1 / U, '#b9b1a9'], [-L2 / U, '#c8c1b8']]) { add(flat(long, 5.2, '#6b6670'), 0, y - 0.1, -2.7).castShadow = true; const k = flat(long, 5.4, c); k.scale.y = 3.2; add(k, 0, y - 0.52, -2.7).castShadow = true; const rail = flat(long, 0.22, c); rail.scale.y = 2; add(rail, 0, y + 0.16, -5.2); add(flat(long, 0.24, c), 0, y + 0.04, 0.02); }
    const box = new THREE.BoxGeometry(1, 1, 1), lam = () => new THREE.MeshLambertMaterial(); this.dash = new Swarm(this.scene, box, 260, lam()); this.dash.m.receiveShadow = true;
    const ball = new THREE.IcosahedronGeometry(0.5, 1), soft = new THREE.MeshLambertMaterial({ emissive: '#555' }); this.puffs = new Swarm(this.scene, ball, 260, soft); this.chips = { ball: new Swarm(this.scene, new THREE.IcosahedronGeometry(0.24, 1), 90, lam()), cloth: new Swarm(this.scene, box, 90, lam()), cup: new Swarm(this.scene, new THREE.CylinderGeometry(0.16, 0.12, 0.34, 8), 60, lam()), shard: new Swarm(this.scene, new THREE.TetrahedronGeometry(0.34), 90, lam()) }; for (const s of Object.values(this.chips)) s.m.castShadow = true;
    this.ropes = { plain: stripes('#c92f25', '#fff1d2'), gold: stripes('#ffc21a', '#fff6c0') }; const rg = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true); rg.translate(0, 0.5, 0); this.rope = new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ map: this.ropes.plain, emissive: '#000' })); this.rope.castShadow = true; this.scene.add(this.rope);
    this.rays = new THREE.Mesh(new THREE.CircleGeometry(80, 40), new THREE.MeshBasicMaterial({ map: this.burstTexture(), transparent: true, fog: false, depthWrite: false, opacity: 0 })); this.scene.add(this.rays);
    this.disc = new THREE.Mesh(new THREE.CircleGeometry(6, 32), new THREE.MeshBasicMaterial({ color: '#fff4cf', fog: false })); this.scene.add(this.disc);
    this.finish = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 18), new THREE.MeshBasicMaterial({ color: YEL, transparent: true, opacity: 0.6, side: THREE.DoubleSide })); this.scene.add(this.finish);
    this.crowd = CROWD.map(([k, shirt, pants], i) => this.statue(k, { shirt, pants }, i % 2 ? 'Idle' : 'Cheer', 0.3 + i * 0.13)); this.lying = CROWD.map(([k, shirt, pants]) => this.statue(k, { shirt, pants }, 'Lie_Idle', 0)); this.aunty = this.statue('Rogue', { shirt: C.pink, pants: C.pink, trim: C.yellow }, 'Throw', 0.35);
    this.cop = new THREE.Group(); const man = (this.rider = M.person('Barbarian', { shirt: C.khaki, pants: '#a48a50', hat: 'cap', stripe: '#4a3a20', trim: C.khaki })); man.userData.shoes.forEach((s) => { s.visible = false; }); M.play(man, 'Sit_Chair_Idle'); man.rotation.y = Math.PI / 2; man.position.set(-0.55, 0.62, 0); man.scale.setScalar(1.05); this.cop.add(M.make('scooter'), man); this.scene.add(this.cop); this.cop.visible = false;
    this.ready = true; this.resize();
  }
  burstTexture() { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 512; for (let i = 0; i < 24; i++) { g.fillStyle = i % 2 ? '#ffd447' : '#ff7a2a'; g.beginPath(); g.moveTo(256, 256); g.arc(256, 256, 370, (i * Math.PI) / 12, ((i + 1) * Math.PI) / 12); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
  // A person frozen in one pose, as a plain mesh that is cheap to repeat.
  statue(kind, fit, clip, at) {
    const p = this.models.person(kind, fit), u = p.userData; u.shoes.forEach((s) => s.removeFromParent()); this.models.play(p, clip); u.mixer.setTime(at); p.updateMatrixWorld(true); const pos = [], nor = [], uv = [];
    p.traverse((o) => { if (!o.isSkinnedMesh || !o.visible) return; o.skeleton.update(); const g = o.geometry, idx = g.index, n = idx ? idx.count : g.attributes.position.count; for (let i = 0; i < n; i++) { const k = idx ? idx.getX(i) : i; V.fromBufferAttribute(g.attributes.position, k); o.applyBoneTransform(k, V); V.applyMatrix4(o.matrixWorld); pos.push(V.x, V.y, V.z); uv.push(g.attributes.uv.getX(k), g.attributes.uv.getY(k)); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); const m = new THREE.Mesh(g, u.mat); m.castShadow = true; return m;
  }

  clear(w) { this.parts = []; this.pops = []; this.papers = []; this.bits = []; this.shake = 0; this.zoom = 1; this.cam.x = w.p.x - this.VW * 0.3; this.cam.y = 0; }

  // ---- effects ----
  burst(x, y, n, c, s) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, b = Math.random() * 2 - 1, q = (0.3 + Math.random() * 0.7) * s; this.parts.push({ x, y, z: PLAY * U + b * 20, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 60, vz: b * q * 0.5, l: 0.35 + Math.random() * 0.5, c: Array.isArray(c) ? c[i % c.length] : c, r: 0.25 + Math.random() * 0.45 }); } }
  // Sweat flies off the hands, more of it the wetter they are.
  drip(dt, w) { this.owed = w.wet > 0 ? (this.owed || 0) + dt * (3 + w.wet * 27) : 0; while (this.owed >= 1) { this.owed--; const h = w.joints[w.rope || Math.random() < 0.5 ? 3 : 4], a = Math.random() * 6.28, q = 60 + Math.random() * 130; this.parts.push({ x: h.x, y: h.y, z: PLAY * U + 14, vx: w.v.x * 0.55 + Math.cos(a) * q, vy: w.v.y * 0.4 + Math.sin(a) * q - 90, vz: Math.random() * 60, l: 0.4 + Math.random() * 0.35, c: Math.random() < 0.3 ? '#d8f3ff' : '#2fa8ee', r: 0.2 + w.wet * 0.14 + Math.random() * 0.1 }); } }
  // Shouts stack upwards when they would land on top of each other.
  pop(x, y, t, c = '#fff', s = 24) { for (let i = 0; i < 4; i++) { const q = this.pops.find((o) => o.l > 0.3 && Math.abs(o.x - x) < 420 && Math.abs(o.y - (1 - o.l) * 46 - y) < (o.s + s) * 0.62); if (!q) break; y = q.y - (1 - q.l) * 46 - (q.s + s) * 0.66; } this.pops.push({ x, y, t, c, s, l: 1 }); }
  wreck(t, v) {
    if (this.bits.length > 200) return; const [n, k, cs, light] = { pigeon: [14, 'cloth', ['#c3cad6', '#9aa3b5', '#fff'], 0.35], laundry: [9, 'cloth', [C.pink, C.white, C.blue, C.orange, C.green], 1.7], kite: [7, 'cloth', [C.red, C.yellow], 0.7], flex: [14, 'cloth', ['#ff8c1a', '#fff', C.wood], 1.1], chai: [22, 'cup', ['#fff1d2', '#c98042', C.steel], 1], fruit: [26, 'ball', ['#ff8f1f', '#e4402f', '#6db04a'], 1.2], pots: [24, 'shard', [C.clay, '#a84f2e', '#cf7a4c'], 1.3], crackers: [26, 'shard', [C.yellow, C.pink, C.green, '#fff'], 0.8] }[t.t];
    for (let i = 0; i < n; i++) this.bits.push({ k, soft: k === 'cloth', c: cs[i % cs.length], s: light * (0.7 + Math.random() * 0.6), x: t.x + (Math.random() - 0.5) * t.w * 0.8, y: t.y + (Math.random() - 0.5) * t.h * 0.7, z: PLAY * U + (Math.random() - 0.5) * 50, vx: v.x * (0.35 + Math.random() * 0.7) + (Math.random() - 0.5) * 340, vy: -140 - Math.random() * 560, vz: (Math.random() - 0.35) * 420, a: Math.random() * 6, b: Math.random() * 6, va: (Math.random() - 0.5) * 16, vb: (Math.random() - 0.5) * 16, l: 1.4 + Math.random() * 1.3 });
    if (t.t === 'chai' || t.t === 'fruit' || t.t === 'flex') for (let i = 0; i < 5; i++) this.bits.push({ k: 'cloth', c: [C.wood, C.red, C.white][i % 3], s: 1.4, long: true, x: t.x, y: t.y, z: PLAY * U, vx: v.x * 0.6 + (Math.random() - 0.5) * 420, vy: -300 - Math.random() * 380, vz: (Math.random() - 0.4) * 300, a: 0, b: 0, va: 9 - Math.random() * 18, vb: 5, l: 2 });
  }
  spill(p, v) { for (let i = 0; i < 18; i++) this.bits.push({ k: 'cloth', soft: true, c: '#fffdf5', s: 0.8, x: p.x, y: p.y - 20, z: PLAY * U, vx: Math.random() * 640 - 160 + v.x * 0.3, vy: -220 - Math.random() * 460, vz: (Math.random() - 0.3) * 300, a: 0, b: 0, va: Math.random() * 9, vb: Math.random() * 9, l: 5 }); }

  tick(dt, w) {
    this.dt = dt; this.t = (this.t || 0) + dt; if (this.set) return;
    this.shake *= Math.pow(0.87, dt * 60); const dead = w.state === 'dead', b = w.joints[0], fx = dead ? b.x : w.p.x + Math.min(130, w.v.x * 0.1); this.zoom += ((dead ? 0.62 : 1) - this.zoom) * Math.min(1, dt * 4); this.front = dead ? Math.min(1.9, (this.front || 0) + dt * 14) : 0;
    this.cam.x += (fx - this.VW * 0.3 - this.cam.x) * Math.min(1, dt * 9); const ty = Math.min(0, (dead ? b.y : w.p.y) + this.VH - this.floor - 150); this.cam.y += (ty - this.cam.y) * Math.min(1, dt * 7);
    this.drip(dt, w); for (const q of this.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vy += 500 * dt; q.l -= dt; } this.parts = this.parts.filter((q) => q.l > 0); for (const q of this.pops) q.l -= dt * 1.1; this.pops = this.pops.filter((q) => q.l > 0);
    for (const q of this.bits) { q.vy += (q.soft ? 330 : 1200) * dt; if (q.soft) { q.vx *= 0.975; q.vz *= 0.975; q.vy = Math.min(q.vy, 170); } q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.a += q.va * dt; q.b += q.vb * dt; q.l -= dt; if (q.y > -5) { q.y = -5; q.vy *= -0.4; q.vx *= 0.72; q.vz *= 0.7; q.va *= 0.5; q.vb *= 0.4; } } this.bits = this.bits.filter((q) => q.l > 0);
    if (this.ready) this.rider.userData.mixer.update(dt);
  }

  // ---- finding and reusing models ----
  use(kind, key, arg) { let e = this.live.get(key); if (!e) { e = (this.pools[kind] ||= []).pop(); if (!e) { e = this.models.make(kind, arg); this.scene.add(e); } e.visible = true; e.userData.kind = kind; e.scale.setScalar(1); e.rotation.set(0, 0, 0); this.live.set(key, e); } e.userData.seen = this.tick_; return e; }
  own(kind, key, make) { let e = this.live.get(key); if (!e) { e = (this.pools[kind] ||= []).pop(); if (!e) { e = make(); this.scene.add(e); } e.visible = true; e.userData.kind = kind; this.live.set(key, e); } e.userData.seen = this.tick_; return e; }
  sweep() { for (const [k, e] of this.live) if (e.userData.seen !== this.tick_) { e.visible = false; this.pools[e.userData.kind].push(e); this.live.delete(k); } }
  at(x, y, z = PLAY) { W.set(x / U, -y / U, z).project(this.lens); return [(W.x * 0.5 + 0.5) * this.W, (0.5 - W.y * 0.5) * this.H]; }

  // ---- light and sky ----
  weather(w, view) {
    const m = Math.max(0, (this.cam.x + this.VW * 0.3 - START) / PX), s = Math.floor(m / STAGE), f = Math.max(0, (m % STAGE) / STAGE - 0.8) / 0.2, pickSky = (i) => { const q = w.stopAt(i * STAGE); return q.home && q.sky !== 'rain' ? 'night' : q.sky; };
    const a = SKY[pickSky(s)], b = SKY[pickSky(s + 1)], j = w.jug > 0 ? Math.min(1, w.jug, (JUGAAD_TIME - w.jug) * 4) : 0, J = SKY.jugaad, mix = (i) => A.set(a[i]).lerp(B.set(b[i]), f).lerp(B.set(J[i]), j * 0.85), num = (i) => { const n = a[i] + (b[i] - a[i]) * f; return n + (J[i] - n) * j; };
    this.here = w.stopAt(s * STAGE); this.dark = pickSky(s) === 'night'; const cols = [0, 1, 2].map((i) => `#${mix(i).getHexString()}`), key = cols.join();
    if (key !== this.skyKey) { this.skyKey = key; const g = this.back.getContext('2d'), G = g.createLinearGradient(0, 0, 0, 256); G.addColorStop(0, cols[0]); G.addColorStop(0.42, cols[1]); G.addColorStop(0.72, cols[2]); G.addColorStop(1, cols[2]); g.fillStyle = G; g.fillRect(0, 0, 2, 256); this.sky.needsUpdate = true; this.scene.fog.color.set(cols[1]).lerp(B.set(cols[2]), 0.45); this.sun.color.copy(mix(3)); this.hemi.color.set(cols[1]).lerp(B.set('#ffffff'), 0.6); this.sun.intensity = num(4); this.hemi.intensity = num(5); this.disc.material.color.copy(mix(3)); }
    this.scene.fog.near = view.dist + 1; this.scene.fog.far = view.dist + 78; const x = view.x; this.sun.position.set(x - 13, view.y + 27, 25); this.sun.target.position.set(x + 3, view.y - 2, -3);
    this.disc.position.set(x + view.dist * 0.34, view.y + (this.dark ? 25 : 21), -110); this.rays.position.set(x + 4, view.y + 2, -100); this.rays.rotation.z = w.time * 0.35; this.rays.material.opacity = j * 0.8; this.rays.visible = j > 0; this.road.material.color.set(this.here.sky === 'rain' ? '#4a4d5a' : '#5d5964');
  }

  aimCamera(w) { // pixels on screen match pixels in the world at the player's depth
    const dead = this.zoom < 0.995, wide = (this.VH / U) * this.zoom, dist = wide / 2 / Math.tan((FOV * Math.PI) / 360); let x = (this.cam.x + this.VW / 2) / U, y = -(this.cam.y + this.floor - this.VH / 2) / U;
    if (dead) { const k = (1 - this.zoom) / 0.38, b = w.joints[0]; x += (b.x / U + (this.VW / U) * 0.06 - x) * k * 0.9; y += (this.VH > this.VW * 1.3 ? -3 - y : 3.2 - y) * k * 0.9; }
    const yaw = -0.13, pitch = 0.13, j = this.shake > 0.3 ? this.shake / 55 : 0; this.lens.position.set(x + Math.sin(yaw) * Math.cos(pitch) * dist + (Math.random() - 0.5) * j, y + Math.sin(pitch) * dist + (Math.random() - 0.5) * j, PLAY + Math.cos(yaw) * Math.cos(pitch) * dist); this.lens.lookAt(x, y, PLAY); this.lens.fov = FOV; this.lens.updateProjectionMatrix(); this.lens.updateMatrixWorld(); return { x, y, dist, half: (wide * this.lens.aspect) / 2 };
  }

  // ---- the city ----
  city(w, view) {
    const { x, half, dist } = view, reach = (z) => half * (1 + (PLAY - z) / dist) + 9, lineAt = (x3) => w.stopAt(Math.max(0, (x3 * U - START) / PX)).skyline, names = w.route.stalls?.length ? w.route.stalls : ['LATE CHAI', 'RAJU CHAI', 'PROXY CHAI', 'BABU CHAI'], L = w.route.billboards;
    const each = (gap, z, fn) => { const r = reach(z), shift = (PLAY - z) * 0.2; for (let i = Math.floor((x + shift - r) / gap); i <= (x + shift + r) / gap; i++) fn(i, i * gap, hash(i + z * 7)); };
    this.ground.position.x = Math.round(x / 10) * 10; const here = lineAt(x + 4); this.water.visible = here === 'lake'; this.soil.material.color.lerp(A.set({ lake: '#79a85e', highway: '#8bab58', itpark: '#a9b58a', oldcity: '#c9ab7a' }[here] || '#a89a6a'), 0.05);
    each(7.3, -11, (i, X3, n) => {
      const kind = lineAt(X3); if (kind === 'lake') { if (i % 3 === 0) { const b = this.use('boat', `bo${i}`); b.position.set(X3, 0, -20 - n * 10); } const p = this.use('palm', `pl${i}`); p.position.set(X3, 0, -8.6 - n); p.scale.setScalar(1.15 + n * 0.4); p.rotation.y = n * 6; return; }
      if (kind === 'highway' || (kind === 'itpark' && i % 2) || (kind === 'colony' && i % 3 === 0)) { const t = this.use(n > 0.7 ? 'palm' : 'tree', `tr${i}`); t.position.set(X3, 0, -9 - n * 2); t.scale.setScalar(1.35 + n * 0.5); t.rotation.y = n * 6; return; }
      if (kind === 'oldcity') { const q = mod(i, 8); if (q === 3) { const c = this.use('charminar', `cm${i}`); c.position.set(X3 + 3.6, 0, -15); return; } if (q === 4) return; }
      const model = ['bA', 'bB', 'bE', 'bF', 'bC', 'bG', 'bD', 'bH'][(n * 8) | 0], b = this.use(`${model}|7.1|x`, `b${i}`); b.position.set(X3, 0, -11.2); const top = b.userData.top ||= new THREE.Box3().setFromObject(b).max.y, prop = this.use(n > 0.45 ? 'sintex' : 'dish', `rf${i}`); prop.position.set(X3 - 1.8 + n * 3, top - 0.1, -10.4);
      const s = this.own('shop', `sh${i}`, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.02, 0.16), new THREE.MeshLambertMaterial()); m.castShadow = true; return m; }); s.material.map = shopfront(mod(i, 3) ? names[mod(i, names.length)] : ['XEROX 1 RS', 'MOBILE REPAIR', 'BIRYANI POINT', 'PAN CENTRE'][mod(i, 4)], mod(i, 7)); s.material.needsUpdate ||= !s.userData.on; s.userData.on = true; s.position.set(X3, 3.45, -7.35);
    });
    each(10.5, -24, (i, X3, n) => { const kind = lineAt(X3 - 4); if (kind === 'lake') return; if (kind === 'itpark') { const t = this.use(`tower${(n * 8) | 0}`, `t${i}`); t.position.set(X3, 0, -25); return; } if (kind === 'highway' && n < 0.7) return; const b = this.use(`${['bC', 'bD', 'bG', 'bH', 'bF'][(n * 5) | 0]}|8|x`, `m${i}`); if (mod(i, 5) === 2) { b.visible = false; return; } b.visible = true; b.position.set(X3, 0, -25); b.scale.y = 0.85 + n * 0.4; });
    each(15, -46, (i, X3, n) => { const t = this.use(n > 0.5 ? `tower${(n * 9) | 0}` : `${['bG', 'bH', 'bD'][(n * 6) | 0]}|12|x`, `f${i}`); t.position.set(X3, 0, -58); t.scale.set(1.2, 0.75 + n * 0.55, 1.2); });
    each(17, -90, (i, X3, n) => { const c = this.use('cloud', `c${i}`); c.position.set(X3 + n * 9, 27 + n * 17, -84); c.scale.setScalar(1.3 + n); });
    each(17, -2.7, (i, X3) => { this.use('pier', `p1${i}`).position.set(X3, 0, -2.9); this.use('tallPier', `p2${i}`).position.set(X3 + 8.5, 0, -4.2); });
    each(12, -5.4, (i, X3, n) => { const l = this.use('streetlight|6.6|y', `l${i}`); l.position.set(X3 + 3, 0.1, -5.2); l.rotation.y = -Math.PI / 2; const kind = lineAt(X3); if (n > 0.3) { const c = this.crowd[(n * 60 | 0) % 6], p = this.own(`crowd${(n * 60 | 0) % 6}`, `cw${i}`, () => c.clone()); p.position.set(X3 + n * 5, 0.12, -6.1); p.rotation.y = 0.3 - n * 0.9; p.scale.setScalar(0.86); } else this.use('bench|2.4|x', `be${i}`).position.set(X3 - 1, 0.12, -6.3); if (kind === 'market' || n > 0.72) { const c = this.use(`${['crate_tomatoes', 'crate_carrots', 'crate_lettuce', 'crate_onions'][mod(i, 4)]}|1.3|x`, `cr${i}`); c.position.set(X3 - 3, 0.12, -6.4); } });
    each(27, -6.6, (i, X3) => { if (X3 < 12 || lineAt(X3) === 'nothing') return; const h = this.own('hoard', `h${i}`, () => { const g = new THREE.Group(), f = new THREE.Mesh(new THREE.BoxGeometry(9.4, 4.2, 0.2), new THREE.MeshLambertMaterial({ map: hoarding(L[0], 0) })), wood = new THREE.MeshLambertMaterial({ color: '#6a5446' }); f.position.y = 6.5; f.castShadow = true; g.add(f); for (const px of [-3.2, 3.2]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.5, 0.32), wood); p.position.set(px, 2.2, -0.1); g.add(p); } g.userData.face = f; return g; }); const k = mod(i, L.length); h.userData.face.material.map = hoarding(L[k], k); h.position.set(X3 + 4, 0, -5.9); });
    if (!this.set) each(8.5, 5.4, (i, X3, n) => { if (n < 0.34) return; const kind = n < 0.72 ? 'bush|1.5|y' : n < 0.86 ? 'box_A|0.9|y' : 'bench|2.2|x', e = this.use(kind, `fg${i}`); e.position.set(X3 + n * 3, 0.12, 5.4); e.rotation.y = n * 5 * (n < 0.86 ? 1 : 0); });
    const D = this.dash, a = Math.floor((x - half - 14) / 3) * 3, b = x + half + 16; for (let i = a; i < b; i += 3) { D.put(i, 0.005, -0.9, 0, 0, 0, 1.6, 0.02, 0.13, '#f3ead6'); D.put(i, 0.005, 11, 0, 0, 0, 1.6, 0.02, 0.16, '#f3ead6'); D.put(i, -L1 / U + 0.01, -2.7, 0, 0, 0, 1.3, 0.02, 0.1, '#f3ead6'); D.put(i + 0.75, 0.1, 3.72, 0, 0, 0, 1.5, 0.28, 0.22, YEL); D.put(i + 2.25, 0.1, 3.72, 0, 0, 0, 1.5, 0.28, 0.22, '#2b2a30'); D.put(i + 0.75, 0.1, -4.82, 0, 0, 0, 1.5, 0.28, 0.22, '#f7f4ec'); D.put(i + 2.25, 0.1, -4.82, 0, 0, 0, 1.5, 0.28, 0.22, '#2b2a30'); } D.done();
    for (let s = Math.max(1, Math.floor((x - half - 8 - START / U) / STAGE)); s * STAGE + START / U < b; s++) { const X3 = s * STAGE + START / U, end = s * STAGE === GOAL, g = this.own('gantry', `g${s}`, () => { const q = new THREE.Group(), f = new THREE.Mesh(new THREE.BoxGeometry(7.4, 1.74, 0.16), new THREE.MeshLambertMaterial({ map: board('x') })), steel = new THREE.MeshLambertMaterial({ color: '#8f979c' }); f.position.y = 6.4; f.castShadow = true; q.add(f); for (const px of [-3.9, 3.9]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 7.6, 10), steel); p.position.set(px, 3.8, -0.05); p.castShadow = true; q.add(p); } q.userData.face = f; return q; }); g.userData.face.material.map = board(end ? w.route.destination : w.stopAt(s * STAGE).name, end); g.position.set(X3, 0, -0.25); }
    this.finish.visible = w.best > 0; if (w.best > 0) this.finish.position.set(w.best + START / U, 9, PLAY);
  }

  // ---- traffic and things to smash ----
  traffic(w, view) {
    const lo = (view.x - view.half - 12) * U, hi = (view.x + view.half + 14) * U, seen = (o) => o.x > lo && o.x < hi;
    for (const a of w.air) { if (!seen(a)) continue; const kind = a.t === 'bus' ? `bus${a.c}` : a.t, e = this.use(kind, a), fly = a.t === 'heli'; e.position.set(a.x / U, -(a.y + a.h / 2) / U + (fly ? 0 : 0.02) + (go(w) ? Math.abs(Math.sin(w.time * 17 + a.x)) * 0.025 : 0), fly ? -0.6 : -1.25); e.scale.set(1 + a.sq * 0.07, 1 - a.sq * 0.12, 1); e.rotation.z = a.sq * -0.06; if (fly) (e.userData.rotor ||= e.getObjectByName('rotor')).rotation.y = w.time * 34; if (a.t === 'horse') e.rotation.z = Math.sin(w.time * 9) * 0.05; }
    for (const r of w.road) { if (!seen(r)) continue; const car = r.t === 'cab' ? ['car_taxi', 'car_sedan', 'car_hatchback', 'car_stationwagon'][['#f4f1e6', '#c9392e', '#2d62b8', '#e8b523'].indexOf(r.c) & 3] : '', e = this.use(r.t === 'cab' ? `cab${car}` : r.t, r, car), k = { sauto: 0.86, truck: 0.94 }[r.t] || 1; e.position.set(r.x / U, -r.y / U, PLAY - 0.1); e.scale.set(k * (1 + r.sq * 0.08), k * (1 - r.sq * 0.2), k); e.rotation.z = -r.rot; if (r.t === 'cow' && r.sq === 0) e.rotation.y = -0.25; }
    if (this.VH > this.VW * 1.3) { const span = view.half * 2 + 26; for (let i = 0; i < 3; i++) { const e = i === 1 ? this.use('sauto', `on${i}`) : this.use(`cabcar_${i ? 'sedan' : 'hatchback'}`, `on${i}`, `car_${i ? 'sedan' : 'hatchback'}`); e.position.set(view.x - span / 2 + mod((i * span) / 3 - this.t * 6 - view.x, span), 0, 12.6); e.rotation.y = Math.PI; } } // the oncoming lane, under the thumb on tall phones
    for (const t of w.things) { if (t.hit || !seen(t)) continue; this.thing(t, w); }
    for (const c of w.coins) { if (!seen(c)) continue; const e = this.use(c.tiffin ? 'tiffin' : 'coin', c); e.position.set(c.x / U, -c.y / U + (c.tiffin ? Math.sin(w.time * 3) * 0.1 : 0), PLAY); e.rotation.y = w.time * 3 + c.x * 0.01; }
    for (const s of w.shoes) if (seen(s)) { const e = this.use('slipper', s); e.position.set(s.x / U, 0.08, PLAY + 0.4); e.rotation.y = 0.8; e.scale.setScalar(1.25); }
    for (const t of w.traps) if (t.k === 'aunty' && seen(t)) { this.use('balcony', t).position.set(t.x / U, 0, -0.4); const p = this.own('aunty', `au${t.id}${t.m}`, () => this.aunty.clone()); p.position.set(t.x / U, 7.1, -0.3); p.rotation.y = -1.1; if (t.shot && !t.shot.gone) { const s = this.use('slipper', t.shot); s.position.set(t.shot.x / U, -t.shot.y / U, PLAY); s.rotation.z = -t.shot.r; s.scale.setScalar(1.9); } }
    for (const b of w.bodies) if (seen(b)) { const k = (hash(b.m + 3) * 6) | 0, p = this.own(`lying${k}`, b, () => this.lying[k].clone()); p.position.set(b.x / U, 0.05, PLAY + 0.5); p.rotation.y = 1.3; p.scale.set(1.05, 1.05 - b.sq * 0.3, 1.05); }
  }
  thing(t, w) {
    const name = { pigeon: 'pigeons' }[t.t] || t.t, i = (t.n * 4) | 0, e = name === 'flex' ? this.use(`flex`, t, banner(i)) : this.use(name, t); if (name === 'flex') e.children[1].material.map = banner(i);
    const up = t.y > -t.h / 2 - 1 && !['pigeon', 'laundry', 'kite', 'flex'].includes(t.t); e.position.set(t.x / U, up ? 0 : -t.y / U, PLAY - (up ? 0.1 : 0.2));
    if (t.t === 'pigeon') { const wings = (e.userData.wings ||= e.children.flatMap((p) => [p.children[1], p.children[2]])), f = Math.sin(w.time * 15) * 0.8; wings.forEach((q, k) => { q.rotation.x = k % 2 ? -f : f; q.rotation.x *= k % 2 ? -1 : -1; }); e.position.y += Math.sin(w.time * 3 + t.n * 6) * 0.12; }
    if (t.t === 'laundry') for (let k = 1; k < e.children.length; k++) e.children[k].rotation.x = Math.sin(w.time * 3.4 + k * 0.9 + t.n * 5) * 0.28; if (t.t === 'kite') { e.rotation.z = Math.sin(w.time * 2.2 + t.n * 9) * 0.25; e.rotation.y = Math.sin(w.time * 1.4) * 0.3; } if (t.t === 'flex') e.rotation.x = Math.sin(w.time * 2.6 + t.n * 4) * 0.05;
  }

  // ---- people in motion ----
  pose(person, J, look = 0.9) { // turns the artists' bones to follow the seven points of the game's ragdoll
    const [c, h, hp, hr, hl, f1, f2] = J, g = person.userData.g, k = 1.12, lean = Math.atan2(hp.x - c.x, hp.y - c.y); person.position.set(c.x / U, -c.y / U, PLAY); person.rotation.set(0, 0, lean); g.rotation.y = look; g.scale.setScalar(k); g.position.y = -1.11 * k; person.updateMatrixWorld(true);
    const inv = Q.setFromRotationMatrix(X.extractRotation(g.matrixWorld)).invert().clone(), dir = (a, b, z = 0) => new THREE.Vector3(b.x - a.x, a.y - b.y, z).applyQuaternion(inv), M = this.models;
    M.aim(person, 'upperarmr', dir(c, hr, 5), -0.15); M.aim(person, 'upperarml', dir(c, hl, -14), -0.7); M.aim(person, 'upperlegl', dir(hp, f1, -5), 0.45); M.aim(person, 'upperlegr', dir(hp, f2, 6), 0.3); M.aim(person, 'head', dir(c, h, 0).multiplyScalar(0.45).add(V.set(0, 14, 0)));
  }
  man(w) {
    const key = (this.kind || 'Mage') + JSON.stringify(this.fit); if (key !== this.fitKey) { if (this.hero) this.hero.visible = false; this.heroes ||= {}; this.hero = this.heroes[key] ||= (() => { const p = this.models.person(this.kind || 'Mage', this.fit); this.scene.add(p); return p; })(); this.hero.visible = true; this.fitKey = key; } this.pose(this.hero, w.joints); this.hero.position.z += this.front || 0; // a fallen player lands in front of the traffic, not behind it
    this.hero.userData.shoes.forEach((s, i) => { s.visible = i < w.chappals; });
    if (this.fit.cape) this.hero.userData.bones; const r = this.rope; r.visible = !!w.rope; if (!w.rope) return; this.hero.updateMatrixWorld(true); const hand = this.hero.userData.bones.handr.getWorldPosition(new THREE.Vector3()), a = w.rope.a, to = V.set(a.x / U, -a.y / U - (a.t === 'heli' ? 0.7 : 0.1), a.t === 'heli' ? -0.6 : -0.3), d = to.clone().sub(hand), len = d.length(), gold = w.gold;
    r.position.copy(hand); r.quaternion.setFromUnitVectors(UP, d.normalize()); r.scale.set(gold ? 0.13 : 0.085, len, gold ? 0.13 : 0.085); const map = gold ? this.ropes.gold : this.ropes.plain; if (r.material.map !== map) { r.material.map = map; r.material.emissive.set(gold ? '#b86e00' : '#000'); } map.repeat.set(1, len * 1.7);
  }
  ghosts(w) {
    for (const h of w.ghosts) {
      let x, y, vx, vy; if (h.live) { if (!h.pos) continue; ({ x, y, vx, vy } = h.pos); } else { const f = w.clock / 0.1, i = Math.floor(f), P = h.path; if (w.state === 'ready' || i >= P.length - 2) continue; const a = P[i], b = P[i + 1], t = f - i; x = a[0] + (b[0] - a[0]) * t; y = a[1] + (b[1] - a[1]) * t; vx = (b[0] - a[0]) * 10; vy = (b[1] - a[1]) * 10; }
      h.x = x; h.y = y; if (Math.abs(x - this.cam.x - this.VW / 2) > this.VW) continue; const lean = clamp(-vx / 700, -0.9, 0.9), at = (r, k) => ({ x: x + Math.sin(lean + k) * r, y: y + Math.cos(lean + k) * r }), kind = h.kind || ['Knight', 'Rogue', 'Mage'][h.n.length % 3], p = this.own(`ghost${kind}${h.c}${h.live}`, `gh${h.id || h.n}`, () => { const q = this.models.person(kind, { shirt: h.c || '#6a4bd1', pants: '#3b3560' }); if (!h.live) { const m = q.userData.mat.clone(); m.transparent = true; m.opacity = 0.55; q.traverse((o) => { if (o.isSkinnedMesh) o.material = m; o.castShadow = false; }); } return q; });
      this.pose(p, [{ x, y }, { x, y: y - 24 }, at(34, 0), at(-38, -0.3), at(24, 0.9), at(74, 0.12), at(74, -0.14)]); p.position.z = PLAY - 0.7;
    }
  }
  checker(w) {
    const c = w.chase, on = c.on && w.state !== 'ready' && Math.abs(c.x - this.cam.x - this.VW / 2) < this.VW; this.cop.visible = on; if (!on) return; const dizzy = c.stun > 0; this.cop.position.set(c.x / U, Math.abs(Math.sin(w.time * 20)) * 0.05, PLAY + 1.3); this.cop.rotation.z = dizzy ? Math.sin(w.time * 18) * 0.2 : 0.03; this.cop.rotation.y = dizzy ? Math.sin(w.time * 9) * 0.3 : 0;
  }

  // ---- the street behind the menus ----
  // Everyone stands in a row, or two rows in a full party. The camera backs up until they fit the free part of the screen.
  street(w) {
    const { x: fx, y: fy, w: fw, h: fh, people } = this.set, X0 = 46.7, n = people.length, per = n > 4 ? Math.ceil(n / 2) : n, gap = 1.9, lies = people.some((p) => p.act === 'Lie_Idle'), wide = (per * gap + (lies ? 2.4 : 1.1)) / fw / this.lens.aspect, tall = (n > 4 ? 4.6 : 3.1) / fh, half = Math.tan((FOV * Math.PI) / 360), dist = Math.max(wide, tall) / 2 / half, yaw = 0.16, pitch = n > 4 ? 0.2 : 0.09, y = 1.3;
    this.cam.x = X0 * U - this.VW * 0.3; this.lens.position.set(X0 + Math.sin(yaw) * Math.cos(pitch) * dist, y + Math.sin(pitch) * dist, 2 + Math.cos(yaw) * Math.cos(pitch) * dist); this.lens.lookAt(X0, y, 2); this.lens.setViewOffset(this.W, this.H, (0.5 - fx) * this.W, (0.5 - fy) * this.H, this.W, this.H); this.lens.updateMatrixWorld();
    const view = { x: X0, y: 3, dist, half: dist * half * this.lens.aspect * (1 + Math.abs(0.5 - fx) * 2) }; this.weather(w, view); this.city(w, view); this.names = [];
    people.forEach((p, i) => { const row = i < per ? 0 : 1, inRow = row ? n - per : per, k = row ? i - per : i, x = X0 + (k - (inRow - 1) / 2) * gap + (row ? 0.5 : 0), key = `cast${p.kind}${JSON.stringify(p.fit)}`, m = this.own(key, `cast:${p.id}`, () => this.models.person(p.kind, p.fit)); if (m.userData.kind !== key) { m.visible = false; this.pools[m.userData.kind].push(m); this.live.delete(`cast:${p.id}`); return; } const lie = p.act === 'Lie_Idle'; m.position.set(x + (lie ? 0.5 : 0), 0, 2 - row * 1.9); m.rotation.set(0, lie ? 1.1 : 0.16 - k * 0.05, 0); m.scale.setScalar(1.06); const u = m.userData, now = performance.now(), poked = p.me && now < (this.poked?.till || 0) ? this.poked : null; for (const [b, q] of u.rest_ || []) b.quaternion.copy(q); this.models.play(m, poked?.clip || p.act); u.mixer.update(this.dt || 0); u.rest_ = null; if (p.me && !lie) { this.me = [x * U, 2 - row * 1.9]; this.watch(m); if (poked) this.names.push([poked.line, x, p.name ? 3.4 : 2.78, 2 - row * 1.9, '#1c1820']); } if (p.name) this.names.push([p.name, x, lie ? 1.5 : row ? 3.45 : 3.0, 2 - row * 1.9, p.c]); });
    const lane = (kind, i, y3, z, speed, span, off, k = 1) => { const e = this.use(kind, `st${i}`); e.position.set(X0 - span / 2 + mod(this.t * speed + off, span), y3, z); e.scale.setScalar(k); }; const span = view.half * 2 + 34;
    lane('auto', 0, 0, -1.7, 4.6, span, 3); lane(`bus${C.blue}`, 1, 0, -3.3, 3.4, span, span * 0.55); lane('auto', 2, -L1 / U, -1.3, 3.8, span, span * 0.42); lane(`bus${C.red}`, 3, -L1 / U, -1.3, 3.8, span, span * 0.8); lane('tank', 4, -L2 / U, -1.3, 3, span, span * 0.2); if (!this.set.bare) { const a = this.use('sauto', 'parked'); a.position.set(X0 + per * gap * 0.5 + 1.3, 0, 0.1); a.rotation.y = -0.35; }
    if (this.hero) this.hero.visible = false; this.fitKey = ''; this.rope.visible = this.cop.visible = this.finish.visible = false;
  }

  // The player's own character watches the cursor: the chest turns a little, the head turns a lot. With no cursor they look ahead.
  watch(m) {
    const u = m.userData, { head, chest } = u.bones, body = m.rotation.y, near = 2.4, L = (u.look ||= [0, 0]); let yaw = 0, pitch = 0;
    if (this.eye && performance.now() < this.eye.till) { // find the cursor on a sheet of air just in front of the face
      const face = head.getWorldPosition(new THREE.Vector3()); face.y += 0.55; const from = this.lens.position, ray = new THREE.Vector3((this.eye.x / this.W) * 2 - 1, 1 - (this.eye.y / this.H) * 2, 0.5).unproject(this.lens).sub(from), k = (face.z + near - from.z) / ray.z, dx = from.x + ray.x * k - face.x, dy = from.y + ray.y * k - face.y;
      yaw = clamp(Math.atan2(dx, near) - body, -1.1, 1.1); pitch = clamp(-Math.atan2(dy, Math.hypot(dx, near)), -0.5, 0.45);
    }
    const ease = 1 - Math.exp(-(this.dt || 0) * 11); L[0] += (yaw - L[0]) * ease; L[1] += (pitch - L[1]) * ease; u.rest_ = [[chest, chest.quaternion.clone()], [head, head.quaternion.clone()]]; // the animation gets its own pose back next frame
    const turn = (bone, a, b) => { const up = bone.parent.getWorldQuaternion(new THREE.Quaternion()), spin = new THREE.Quaternion().setFromEuler(new THREE.Euler(b, body + a, 0, 'YXZ')).multiply(new THREE.Quaternion().setFromAxisAngle(UP, -body)); bone.quaternion.premultiply(up.clone().invert().multiply(spin).multiply(up)); };
    turn(chest, L[0] * 0.28, L[1] * 0.12); turn(head, L[0] * 0.72, L[1] * 0.88);
  }
  // Is this point of the screen on the player's own character?
  over(px, py) { if (!this.set || !this.me) return false; const [x, z] = this.me, [cx, top] = this.at(x, -2.55 * U, z), [, foot] = this.at(x, 0, z); return py > top && py < foot && Math.abs(px - cx) < (foot - top) * 0.27; }

  // ---- everything in one frame ----
  draw(w) {
    if (!this.ready) return; this.pace(); this.tick_++; if (this.set) { this.street(w); this.specks(); this.sweep(); this.r.render(this.scene, this.lens); this.board(); return; } if (this.lens.view?.enabled) this.lens.clearViewOffset(); const view = this.aimCamera(w); this.weather(w, view); this.city(w, view); this.traffic(w, view); this.ghosts(w); this.checker(w); this.man(w); this.specks(); this.sweep(); this.r.render(this.scene, this.lens); this.paper(w);
  }
  specks() {
    for (const q of this.parts) { const k = q.r * Math.min(1, q.l * 2.6); this.puffs.put(q.x / U, -q.y / U, q.z / U, 0, 0, 0, k, k, k, q.c); } this.puffs.done();
    for (const q of this.bits) { const k = q.s * Math.min(1, q.l * 2), p = this.chips[q.k]; if (q.k === 'cloth') p.put(q.x / U, -q.y / U, q.z / U, q.a, q.b, 0, (q.long ? 1.1 : 0.42) * k, q.long ? 0.1 : 0.03, (q.long ? 0.1 : 0.56) * k, q.c); else p.put(q.x / U, -q.y / U, q.z / U, q.a, q.b, 0, k, k, k, q.c); } for (const p of Object.values(this.chips)) p.done();
  }
  // If a phone struggles, give up sharpness first, then shadows.
  pace() { const n = performance.now(), dt = n - (this.last_ || n); this.last_ = n; if (dt > 200 || document.hidden) return; this.load_[0] += dt; if (++this.load_[1] < 90) return; const avg = this.load_[0] / 90; this.load_ = [0, 0]; if (avg < 25) return; if (this.grade > 1) { this.grade = Math.max(1, this.grade - 0.35); this.resize(); } else if (this.sun.shadow.mapSize.x > 1024) { this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; } else if (avg > 32) this.sun.castShadow = false; }

  board() { const g = this.g, d = this.d; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, this.W, this.H); for (const [n, x, y, z, c] of this.names) { const [px, py] = this.at(x * U, -y * U, z); this.tag(n, px, py, c, '#fff', 16); } }

  // ---- lettering and markers, drawn flat on top ----
  text(t, x, y, s, c = '#fff', al = 'center', font = DISPLAY) { const g = this.g; g.font = `${font === TEXT ? '800 ' : ''}${s}px ${font}`; g.textAlign = al; g.lineJoin = 'round'; g.lineWidth = Math.max(4, s * 0.26); g.strokeStyle = INK; g.strokeText(t, x, y + s * 0.05); g.fillStyle = c; g.fillText(t, x, y); }
  tag(s, x, y, bg, fg = '#fff', size = 15) { const g = this.g; g.font = `800 ${size}px ${TEXT}`; const W2 = g.measureText(s).width + 18; g.fillStyle = bg; g.beginPath(); g.roundRect(x - W2 / 2, y - size, W2, size * 1.62, 5); g.fill(); g.fillStyle = fg; g.textAlign = 'center'; g.fillText(s, x, y + size * 0.2); }
  paper(w) {
    const g = this.g, k = this.S, d = this.d; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, this.W, this.H); if (this.quiet) return; const play = w.state === 'play', near = play && !w.rope ? w.target() : null, T = (px) => Math.max(13, px * k * 1.25);
    if (near) { const [x, y] = this.at(near.x, near.y, -0.6), r = Math.max(30, near.h * 0.86 * k), a = w.time * 2.4; g.lineCap = 'round'; for (const [c, lw] of [[INK, 9], ['#fff', 5]]) { g.strokeStyle = c; g.lineWidth = lw * Math.max(0.7, k); for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(x, y, r, a + i * 1.5708, a + i * 1.5708 + 0.85); g.stroke(); } } }
    if (w.rope && play) { const a = w.rope.a, [x, y] = this.at(a.x, a.y, -0.6), t = Math.max(0, 1 - w.rope.t / w.grip), r = Math.max(28, a.h * 0.8 * k); g.lineCap = 'butt'; g.strokeStyle = INK; g.lineWidth = 11 * Math.max(0.7, k); g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.lineCap = 'round'; g.strokeStyle = w.gold ? YEL : t < 0.35 ? '#ff5340' : '#fff'; g.lineWidth = 6 * Math.max(0.7, k); g.beginPath(); g.arc(x, y, r, -1.57, -1.57 + 6.283 * t); g.stroke(); }
    for (const a of w.air) if (a.trap && !a.trap.done) { const [x, y] = this.at(a.x, a.y - 60, -1); this.tag(`FROM ${a.trap.n.toUpperCase()}`, x, y, '#b9281f'); } for (const r of w.road) if (r.trap && !r.trap.done && r.x === r.trap.x) { const [x, y] = this.at(r.x, -110); this.tag(`FROM ${r.trap.n.toUpperCase()}`, x, y, '#b9281f'); } for (const t of w.traps) if (t.k === 'aunty' && !t.done && Math.abs(t.x - w.p.x) < 1100) { const [x, y] = this.at(t.x, -400, 0); this.tag(`FROM ${t.n.toUpperCase()}`, x, y, '#b9281f'); }
    for (const b of w.bodies) if (Math.abs(b.x - this.cam.x - this.VW / 2) < this.VW * 0.7) { const [x, y] = this.at(b.x, -52, PLAY + 0.5); this.tag(`${b.n}, ${b.m} m`, x, y, INK); } for (const h of w.ghosts) if (h.x && (h.live ? h.pos : play)) { const [x, y] = this.at(h.x, h.y - 66, PLAY); if (x > 0 && x < this.W) this.tag(h.n, x, y, h.c || INK); }
    if (w.best > 0) { const [x] = this.at(w.best * PX + START, 0), [, y] = this.at(0, -330 + Math.min(0, this.cam.y)); if (x > -80 && x < this.W + 80) this.tag(`YOUR BEST, ${w.best} m`, x, y, YEL, INK); }
    const sp = Math.hypot(w.v.x, w.v.y); if (play && sp > 780) { g.globalAlpha = Math.min(0.55, (sp - 780) / 700); g.strokeStyle = '#fff'; g.lineCap = 'round'; for (let i = 0; i < 9; i++) { const n = hash(i + ((w.time * 9) | 0) * 13), x = hash(n * 99) * this.W, y = (0.12 + 0.76 * hash(n * 41)) * this.H, l = (40 + n * 110) * k; g.lineWidth = (1.5 + n * 2.5) * k; g.beginPath(); g.moveTo(x, y); g.lineTo(x - l * (w.v.x / sp), y - l * (w.v.y / sp)); g.stroke(); } g.globalAlpha = 1; }
    for (const q of this.pops) { const [x, y] = this.at(q.x, q.y), age = 1 - q.l, grow = age < 0.1 ? 0.6 + age * 5.4 : age < 0.18 ? 1.14 - (age - 0.1) * 1.75 : 1; g.save(); g.globalAlpha = Math.min(1, q.l * 3.4); g.font = `${T(q.s)}px ${DISPLAY}`; const half = Math.min(this.W / 2 - 8, g.measureText(q.t).width / 2 + 12); g.translate(clamp(x, half, this.W - half), y - age * 46 * k); g.rotate(-0.05); g.scale(grow, grow); this.text(q.t, 0, 0, T(q.s), q.c); g.restore(); }
    if (this.here?.sky === 'rain') { g.strokeStyle = 'rgba(225,238,245,.5)'; g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i < 70; i++) { const x = mod(hash(i) * (this.W + 200) - this.cam.x * 0.4 * k - w.time * 160, this.W + 200) - 60, y = mod(hash(i + 99) * this.H + w.time * 1300, this.H); g.moveTo(x, y); g.lineTo(x - 6, y + 24); } g.stroke(); }
    const gap = w.gap, c = w.chase; if (gap !== null && play && c.x < this.cam.x - 20) { const hot = gap < 10, [, gy] = this.at(this.cam.x, 0), y = gy - 62 * k + (hot ? Math.sin(w.time * 26) * 3 : 0); g.fillStyle = hot ? '#d9362b' : INK; g.beginPath(); g.roundRect(-8, y - 26, 104, 46, 7); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = `800 14px ${TEXT}`; g.fillText('Checker', 10, y - 8); g.font = `19px ${DISPLAY}`; g.fillStyle = YEL; g.fillText(`${gap} m`, 10, y + 12); } else if (c.on && play && this.cop.visible) { const [x, y] = this.at(c.x, -128, PLAY + 1.3); this.tag(c.stun > 0 ? 'OOF' : 'TICKET?', x, y, '#fff', INK, 17); }
  }

  // ---- stills ----
  still(scene, centre, tall, w, h, yaw, pitch) { // renders one picture and copies the middle of it
    const cw = this.cv.width, ch = this.cv.height, cropW = Math.min(cw, ch * (w / h)), cropH = cropW / (w / h), lens = new THREE.PerspectiveCamera(24, cw / ch, 0.5, 200), dist = (tall * ch) / cropH / 2 / Math.tan((12 * Math.PI) / 180); lens.position.set(centre.x + Math.sin(yaw) * Math.cos(pitch) * dist, centre.y + Math.sin(pitch) * dist, centre.z + Math.cos(yaw) * Math.cos(pitch) * dist); lens.lookAt(centre.x, centre.y, centre.z); this.r.render(scene, lens);
    const out = document.createElement('canvas'); out.width = w; out.height = h; out.getContext('2d').drawImage(this.cv, (cw - cropW) / 2, (ch - cropH) / 2, cropW, cropH, 0, 0, w, h); return out;
  }
  photo(w) { if (!this.ready) return null; const b = w.joints[0], fog = this.scene.fog.near; this.scene.fog.near = 60; const out = this.still(this.scene, { x: b.x / U + 0.3, y: Math.max(1.7, -b.y / U + 0.2), z: PLAY + (this.front || 0) }, 5.6, 960, 640, -0.35, 0.12); this.scene.fog.near = fog; return out; }
  portrait(canvas, fit) {
    canvas.width = 200; canvas.height = 260; this.loaded.then(() => { const s = (this.booth ||= (() => { const q = new THREE.Scene(); q.background = new THREE.Color('#8fd0e4'); q.add(new THREE.HemisphereLight('#fff', '#c9a27c', 1.9)); const l = new THREE.DirectionalLight('#fff', 2.6); l.position.set(-3, 5, 6); q.add(l); return q; })()), p = this.models.person('Mage', fit); this.models.play(p, 'Idle'); p.userData.mixer.setTime(0.4); p.rotation.y = 0.35; s.add(p); canvas.getContext('2d').drawImage(this.still(s, { x: 0, y: 1.25, z: 0 }, 3.0, 200, 260, 0, 0.05), 0, 0); s.remove(p); }); return canvas;
  }
}
const go = (w) => w.state !== 'ready';
