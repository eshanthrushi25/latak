// Everything that moves, and every rule that scores. No drawing and no page code in here.
export const PX = 40, L1 = -430, L2 = -610, START = 120, GOAL = 500, STAGE = 100;
const GRAVITY = 1500, REACH = 430, MAX_SPEED = 1350, AHEAD = 1900, BODY = 56;
export const JUGAAD_TIME = 6, CHAPPALS = 2, FREE_BOUNCES = 3, TIRED = 0.8;
// Letting go at the wrong time makes your hands sweat, and very short rides more so. Time and good releases dry them.
// You can always grab. Past SWEATY you get one warning, and after that sweaty hands score nothing until they dry to DAMP.
const FLICK = 0.2, SWEATY = 4, DAMP = 1.5, DRY = 0.4;
// Every fifth perfect release in a row blows up everything nearby.
export const FIVE = 5;
export const DEFAULT_TUNE = { gap: 1, tank: 0, metro: 0, high: 0, roofs: 1, grip: 2.4, cow: 0, checker: 1 };
// Gear is a trade, never a plain upgrade, so scores in a shared city stay fair.
export const PLAIN_GEAR = { reach: 1, grip: 1, power: 1, fill: 1, gravity: 1, points: 1, chappals: CHAPPALS };

export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = (a) => a[(Math.random() * a.length) | 0];
export const seeded = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

// w, h: size. s: speed range in pixels a second.
const AIR = {
  auto: { w: 78, h: 56, s: [70, 115] }, bus: { w: 170, h: 84, s: [60, 95] }, tank: { w: 140, h: 66, s: [45, 70] },
  metro: { w: 330, h: 62, s: [240, 300] }, horse: { w: 86, h: 78, s: [50, 75] }, heli: { w: 130, h: 60, s: [130, 180] },
};
const ROAD = { cab: { w: 104, h: 52 }, sauto: { w: 78, h: 62 }, truck: { w: 170, h: 92 }, cow: { w: 88, h: 58 } };
export const NAMES = { auto: 'an auto', bus: 'a bus', tank: 'a water tanker', metro: 'the metro', horse: 'a wedding horse', heli: 'a helicopter', fake: 'a cardboard auto' };

// Things to smash. air: the heights it can float at. No air means it stands on the road.
export const THINGS = {
  pigeon: { w: 110, h: 64, air: [-330, -180], pts: 20, name: 'pigeons' },
  laundry: { w: 180, h: 84, air: [-320, -230], pts: 25, name: 'laundry lines' },
  kite: { w: 62, h: 70, air: [-400, -290], pts: 30, name: 'kites' },
  flex: { w: 190, h: 86, air: [-290, -210], pts: 35, name: 'political banners' },
  chai: { w: 112, h: 92, pts: 40, name: 'chai stalls' },
  fruit: { w: 120, h: 68, pts: 35, name: 'fruit carts' },
  pots: { w: 96, h: 82, pts: 40, name: 'pot shops' },
  crackers: { w: 70, h: 50, pts: 80, name: 'cracker boxes' },
};
const AIR_THINGS = ['pigeon', 'laundry', 'kite', 'flex'], ROAD_THINGS = ['chai', 'fruit', 'pots', 'crackers'];

const PAINT = ['#d8352a', '#1f6fc4', '#128a5b', '#e98a1c'];
const JOINTS = [[0, -24], [0, 34], [-20, 18], [20, -28], [-10, 72], [12, 74]];
const BONES = [[0, 1, 24], [0, 2, 34], [0, 3, 36], [0, 4, 36], [2, 5, 40], [2, 6, 40], [1, 2, 58]];

export class World {
  constructor(on = () => {}) { this.on = on; this.view = { w: 760, h: 880 }; this.light = false; this.ticks = 0; }

  load(route, { bodies = [], tune = DEFAULT_TUNE, gear = PLAIN_GEAR, traps = [], ghosts = [] } = {}) {
    this.route = route; this.tune = { ...DEFAULT_TUNE, ...tune }; this.gear = { ...PLAIN_GEAR, ...gear };
    this.bodies = bodies.map((b) => ({ ...b, x: b.m * PX + START, sq: 0 })); this.trapList = traps; this.ghosts = ghosts;
    this.reset();
  }

  reset() {
    const s = this.route.seed || 1; this.rand = seeded(s); this.roadRand = seeded(s + 77); this.thingRand = seeded(s + 991); this.coinRand = seeded(s + 4242);
    Object.assign(this, { air: [], road: [], things: [], coins: [], shoes: [], nextAir: 240, nextRoad: 640, nextThing: 560, nextCoin: 430, nextTiffin: 170 * PX, lowRun: 0 });
    this.traps = this.trapList.map((t) => ({ ...t, x: t.m * PX + START, done: false }));
    this.addAir(true); this.fillCity(START);
    const a = this.air[0];
    this.p = { x: a.x - 120, y: a.y + 215 }; this.v = { x: 0, y: 0 };
    this.rope = { a, len: Math.hypot(120, 215), t: 0 };
    this.joints = [[0, 0], ...JOINTS].map(([x, y]) => ({ x: this.p.x + x, y: this.p.y + y, px: this.p.x + x, py: this.p.y + y }));
    Object.assign(this, {
      state: 'ready', hold: false, idle: 0, last: null, airTime: 0, time: 0, clock: 0, m: 0, arrived: false, passed: new Set(), cause: null, lastLet: null, missed: 0, sweat: 0, warned: false, soaked: false,
      score: 0, mult: 1, bar: 0, need: 7, jug: 0, combo: 0, chappals: this.gear.chappals, path: [], chase: { on: false, x: -9999, stun: 0, v: 0 },
    });
    this.stats = {
      swings: 0, perfect: 0, streak: 0, early: 0, late: 0, held: 0, tickets: 0, roofs: 0, cow: 0, smash: 0, coins: 0, tiffin: 0, clutch: 0, jugaad: 0, chain: 0, clean: 0, last: 'auto',
      ...Object.fromEntries(Object.keys(THINGS).map((k) => [k, 0])), bus: 0, horse: 0, metro: 0, heli: 0,
    };
  }

  // ---- building the city ----
  fillCity(x) {
    const edge = x + AHEAD;
    while (this.nextAir < edge) this.addAir(); while (this.nextRoad < edge) this.addRoad(); while (this.nextThing < edge) this.addThing(); while (this.nextCoin < edge) this.addCoins();
    for (const t of this.traps) if (!t.up && t.x < edge) this.setTrap(t);
  }

  weighted(o, r) { const e = Object.entries(o); let t = r * e.reduce((n, [, w]) => n + w, 0); for (const [k, w] of e) if ((t -= w) <= 0) return k; return e[0][0]; }

  addAir(first) {
    const m = this.nextAir / PX, t = this.route.traffic, u = this.tune, R = this.rand;
    const mix = { auto: t.auto + 1, bus: t.bus, tank: t.tank + u.tank, metro: m > 120 ? t.metro + u.metro : 0, horse: m > 60 ? t.horse : 0, heli: m > 420 ? t.heli + 1 : 0 };
    const kind = first ? 'auto' : this.weighted(mix, R()), k = AIR[kind], roll = R();
    // Never two high ones in a row early on, so there is always a ride a falling player can reach.
    const high = !first && (kind === 'metro' || (roll > 0.66 - u.high && this.lowRun > 0)); this.lowRun = high || kind === 'heli' ? 0 : this.lowRun + 1;
    const y = kind === 'heli' ? -720 + R() * 90 : (high ? L2 : L1) - k.h / 2;
    this.air.push({ t: kind, x: this.nextAir, y, w: k.w, h: k.h, vx: k.s[0] + R() * (k.s[1] - k.s[0]), sq: 0, c: PAINT[(R() * PAINT.length) | 0] });
    const hard = Math.min(1.5, m / 500), extra = kind === 'metro' || kind === 'heli' ? 0.45 : 1;
    this.nextAir += ((215 + 95 * hard + R() * (80 + 120 * hard)) * u.gap + k.w * 0.3) * extra;
  }

  addRoad() {
    const R = this.roadRand, w = this.route.road, kind = this.weighted({ ...w, cow: w.cow + this.tune.cow }, R()), k = ROAD[kind], hard = Math.min(1, this.nextRoad / PX / 900);
    this.road.push({ t: kind, x: this.nextRoad, w: k.w, h: k.h, vx: kind === 'cow' ? 0 : 20 + R() * 60, sq: 0, y: 0, vy: 0, rot: 0, vr: 0, c: ['#f4f1e6', '#c9392e', '#2d62b8', '#e8b523'][(R() * 4) | 0] });
    this.nextRoad += k.w + (190 + 130 * hard + R() * (220 + 150 * hard)) * this.tune.roofs;
  }

  addThing() {
    const R = this.thingRand, c = { ...Object.fromEntries(Object.keys(THINGS).map((k) => [k, 3])), ...(this.route.chaos || {}) }, up = R() < 0.56;
    const from = up ? AIR_THINGS : ROAD_THINGS, kind = this.weighted(Object.fromEntries(from.map((k) => [k, c[k] + 0.6])), R()), k = THINGS[kind], n = R();
    this.things.push({ t: kind, x: this.nextThing, y: k.air ? k.air[0] + n * (k.air[1] - k.air[0]) : -k.h / 2, w: k.w, h: k.h, n, hit: false });
    this.nextThing += 150 + k.w * 0.5 + R() * 190;
  }

  // Coins float along the line a well timed release would take.
  addCoins() {
    const R = this.coinRand, x = this.nextCoin, y = -205 - R() * 95, n = 5 + ((R() * 3) | 0);
    if (x > this.nextTiffin) { this.coins.push({ x: x + 60, y: -300, tiffin: true }); this.nextTiffin += (210 + R() * 120) * PX; } else for (let i = 0; i < n; i++) this.coins.push({ x: x + i * 54, y: y - Math.sin((Math.PI * i) / (n - 1)) * 82 });
    this.nextCoin += n * 54 + 260 + R() * 380;
  }

  setTrap(t) {
    t.up = true;
    if (t.k === 'fake') { const k = AIR.auto; this.air.push({ t: 'fake', x: t.x, y: L1 - k.h / 2, w: k.w, h: k.h, vx: 60, sq: 0, c: PAINT[0], trap: t }); }
    if (t.k === 'cows') for (let i = -2; i < 3; i++) this.road.push({ t: 'cow', x: t.x + i * 92, w: 88, h: 58, vx: 0, sq: 0, y: 0, vy: 0, rot: 0, vr: 0, trap: t });
  }

  // ---- the one finger ----
  // The vehicle a hold would grab right now. The screen draws a ring around it.
  target() {
    let best = null, bd = 1e9; const reach = REACH * this.gear.reach;
    for (const a of this.air) {
      const dx = a.x - this.p.x, d = Math.hypot(dx, a.y - this.p.y);
      if (dx < -70 || d > reach || a.y > this.p.y - 20 || (a === this.last && this.airTime < 0.35)) continue;
      const score = d + Math.abs(dx - 190) * 0.4;
      if (score < bd) { bd = score; best = a; }
    }
    return best;
  }

  press() {
    this.hold = true;
    if (this.state === 'ready') { this.state = 'play'; this.rope.t = 0; this.v.x += 300; this.on('start'); } else if (this.state === 'play' && !this.rope) { const a = this.target(); if (a) this.grab(a); }
  }
  letGo() { this.hold = false; if (this.state === 'play' && this.rope) this.release(); }

  // Conductors get less patient the further you travel.
  get grip() { return Math.max(1.1, this.tune.grip - this.m / 700) * this.gear.grip; }
  angle() { return Math.atan2(-this.v.y, this.v.x) * 57.3; }
  // The rope turns gold while this is true. Letting go now is a perfect release.
  get gold() { const a = this.angle(); return !!this.rope && this.rope.t > FLICK && this.state === 'play' && this.v.x > 150 && a > 26 && a < 54; }
  // How wet the hands are, 0 to 1. The screen drips to match, so the warning is no surprise.
  get wet() { return this.state !== 'play' ? 0 : this.soaked ? 1 : clamp((this.sweat - DAMP) / (SWEATY - DAMP), 0, 1); }
  // About to hit the road with a ride still in reach. The page slows time here.
  get danger() { return this.state === 'play' && !this.rope && this.v.y > 330 && this.p.y > -185 && this.jug <= 0 && !!this.target(); }

  grab(a) {
    const { p, v } = this; this.rope = { a, len: clamp(Math.hypot(p.x - a.x, p.y - a.y), 120, 350), t: 0 };
    a.sq = 1; this.airTime = 0; this.idle = 0; this.stats.swings++; this.stats.last = a.t; if (a.t in this.stats) this.stats[a.t]++;
    if (p.y > -165 && v.y > 280) { this.stats.clutch++; this.on('clutch', this.earn(60)); this.fill(1); }
    this.on('grab', a);
  }

  release(kicked) {
    const { a, t } = this.rope, v = this.v, angle = this.angle(), gold = this.gold, flick = t <= FLICK; this.rope = null; this.last = a; this.airTime = 0; this.missed = 0; this.stats.held += t;
    if (!kicked && gold) {
      this.combo++; this.stats.perfect++; this.stats.streak = Math.max(this.stats.streak, this.combo); this.lastLet = 'perfect';
      const k = (1.1 + Math.min(0.14, this.combo * 0.02)) * this.gear.power * (this.jug > 0 ? 1.12 : 1); v.x *= k; v.y *= k;
      this.sweat = Math.max(0, this.sweat - 0.7); this.shove(0.25); this.on('perfect', { n: this.combo, pts: this.earn(10 * Math.min(8, this.combo)) }); this.fill(1); if (this.combo % FIVE === 0) this.blast(this.p.x, 430);
    } else if (!kicked && !flick && v.x > 150 && angle > 14 && angle < 66) { this.lastLet = 'good'; v.x *= 1.04; v.y *= 1.04; this.sweat = Math.max(0, this.sweat - 0.3); this.on('good', angle < 40 ? 'early' : 'late'); }
    else {
      this.lastLet = kicked ? 'thrown' : angle >= 66 || (v.x <= 150 && this.p.x > a.x) ? 'late' : 'early';
      if (!kicked) { this.stats[this.lastLet]++; this.sweat += 1 + 0.5 * Math.max(0, 1 - t / 0.5); } this.on('plain', this.combo); this.combo = 0;
    }
    if (!kicked && !this.soaked && this.sweat > SWEATY) { this.soaked = this.warned; this.warned = true; if (!this.soaked) this.sweat = SWEATY - 1; this.on('sweaty', this.soaked); }
    this.sweat = Math.min(this.sweat, SWEATY + 0.5);
    const sp = Math.hypot(v.x, v.y); if (sp > MAX_SPEED) { v.x *= MAX_SPEED / sp; v.y *= MAX_SPEED / sp; }
  }

  // ---- score and chaos ----
  earn(points) { if (this.soaked) return 0; const n = Math.round(points * this.gear.points * this.mult * (this.jug > 0 ? 2 : 1)); this.score += n; return n; }
  fill(n) {
    if (this.jug > 0 || this.soaked || this.state !== 'play') return; this.bar += n * this.gear.fill;
    if (this.bar >= this.need) { this.jug = JUGAAD_TIME; this.bar = 0; this.stats.jugaad++; this.on('jugaad'); }
  }
  shove(sec) { this.chase.stun = Math.min(1.6, this.chase.stun + sec); }
  // Bounces are a rescue, not a way to travel: after FREE_BOUNCES without grabbing a ride, each one is weaker.
  bounce(up, forward) { const v = this.v, k = TIRED ** Math.max(0, ++this.idle - FREE_BOUNCES); if (this.idle === FREE_BOUNCES + 1) this.on('tired'); v.y = -up * k; v.x = Math.max(280 * k, (v.x * 0.94 + forward) * k); }

  smash(t, blasted) {
    t.hit = true; const k = THINGS[t.t]; this.stats.smash++; this.stats[t.t]++;
    if (!k.air && !this.rope && this.v.y > 0 && !blasted) this.bounce(t.t === 'crackers' ? 1060 : 740, 80);
    this.on('smash', { t, pts: this.earn(k.pts) }); this.fill(1); this.shove(0.4); if (t.t === 'crackers') this.blast(t.x, 430);
  }

  // Everything near x goes flying, and anything breakable breaks too.
  blast(x, r) {
    let n = 0;
    for (const c of this.road) if (Math.abs(c.x - x) < r && !c.vy) { c.vy = -rnd(420, 860); c.vr = rnd(-7, 7); n++; this.earn(25); }
    for (const t of this.things) if (!t.hit && Math.abs(t.x - x) < r) { n++; this.smash(t, true); }
    this.stats.chain = Math.max(this.stats.chain, n); this.shove(0.8); this.on('blast', { x, r, n });
  }

  loseChappal(why) {
    this.chappals--; this.mult = Math.max(1, this.mult - 1); this.bar = 0; this.combo = 0; this.need = 5 + 2 * this.mult; this.on('chappal', why);
  }

  // ---- time ----
  step(dt) {
    const { p } = this, live = this.state !== 'dead', playing = this.state === 'play'; this.time += dt;
    if (playing) { this.clock += dt; if (this.path.length < 1500 && this.clock >= this.path.length * 0.1) this.path.push([Math.round(p.x), Math.round(p.y)]); }
    const go = this.state !== 'ready';
    for (const a of this.air) { if (go) a.x += a.vx * dt; a.sq = Math.max(0, a.sq - dt * 4); if (a.t === 'heli') a.y += Math.sin(this.time * 2 + a.vx) * 0.12; }
    for (const r of this.road) {
      if (go && !r.vy) r.x += r.vx * dt; r.sq = Math.max(0, r.sq - dt * 3.5);
      if (r.vy) { r.vy += GRAVITY * dt; r.y += r.vy * dt; r.rot += r.vr * dt; r.x += 60 * dt; if (r.y >= 0) { r.y = 0; r.vy = 0; r.rot = 0; r.sq = 1; } }
    }
    for (const b of this.bodies) b.sq = Math.max(0, b.sq - dt * 3);
    if (live) this.fly(dt, playing);
    if (playing && this.state === 'play') { this.touch(dt); this.hunt(dt); if (this.jug > 0 && (this.jug -= dt) <= 0) { this.mult = Math.min(9, this.mult + 1); this.need = 5 + 2 * this.mult; this.on('calm', this.mult); } }
    if (!this.light) this.ragdoll(dt, live); this.fillCity(p.x); if (this.light && ++this.ticks % 30) return;
    const back = p.x - this.view.w * 0.3 - 600, keep = (o) => o.x > back; this.air = this.air.filter((a) => keep(a) || this.rope?.a === a); this.road = this.road.filter(keep); this.things = this.things.filter(keep); this.coins = this.coins.filter(keep);
  }

  fly(dt, playing) {
    const { p, v, rope } = this; this.airTime += dt; if (playing) { this.sweat = Math.max(0, this.sweat - DRY * dt); if (this.soaked && this.sweat < DAMP) { this.soaked = false; this.on('dry'); } } v.y += GRAVITY * this.gear.gravity * (this.jug > 0 ? 0.88 : 1) * dt; p.x += v.x * dt; p.y += v.y * dt;
    if (rope) {
      const a = rope.a, avx = playing ? a.vx : 0, before = rope.len; if (playing) { rope.t += dt; rope.len = Math.max(150, rope.len - 95 * dt); }
      const dx = p.x - a.x, dy = p.y - a.y, d = Math.hypot(dx, dy);
      if (d > rope.len) {
        const nx = dx / d, ny = dy / d; p.x = a.x + nx * rope.len; p.y = a.y + ny * rope.len;
        let rx = v.x - avx, ry = v.y; const out = rx * nx + ry * ny; if (out > 0) { rx -= out * nx; ry -= out * ny; }
        const k = Math.min(1.012, before / rope.len) * (playing && rx > 0 ? 1 + 0.95 * dt : 1); v.x = rx * k + avx; v.y = ry * k;
      }
      if (a.t === 'fake' && rope.t > 0.3) { a.x = -9999; this.trip(a.trap); this.release(true); v.y = Math.max(v.y, -60); return; }
      if (rope.t > this.grip) { this.stats.tickets++; this.on('ticket', a); this.release(true); }
    } else if (playing) { const a = this.target(); if (a && this.hold) this.grab(a); else if (a && this.airTime > 0.3) this.missed += dt; }

    if (v.y > 0 && p.y < 0 && !this.rope) this.land();
    if (p.y > -26) return this.hitRoad(playing);
    const m = Math.max(this.m, Math.floor((p.x - START) / PX));
    if (playing && m > this.m) {
      const was = Math.floor(this.m / STAGE), now = Math.floor(m / STAGE); this.earn((m - this.m) * 5); this.m = m; if (this.chappals === this.gear.chappals) this.stats.clean = m;
      if (now > was) this.on('stage', now);
      if (m >= GOAL && !this.arrived) { this.arrived = true; this.on('arrive', this.earn(500)); }
      for (const b of this.bodies) if (m > b.m && !this.passed.has(b)) { this.passed.add(b); this.on('pass', b); }
      for (const t of this.traps) if (!t.done && m > t.m + 8) { t.done = true; this.on('dodge', { t, pts: this.earn(80) }); }
    }
  }

  get tired() { return this.idle > FREE_BOUNCES; }
  land() {
    const { p, v } = this; if (this.idle > FREE_BOUNCES + 2) return; // too tired to stay up, so the road is next
    for (const r of this.road) if (r.y === 0 && p.y + BODY > -r.h && Math.abs(p.x - r.x) < r.w / 2 + 16) {
      const cow = r.t === 'cow'; p.y = -r.h - BODY - 1; r.sq = 1; this.stats.roofs++; if (cow) this.stats.cow++;
      if (r.trap && !r.trap.done) { this.trip(r.trap); v.x = 120; v.y = -1150; return; }
      this.bounce(cow ? 1120 : Math.max(720, v.y * 0.8), 90); const pts = this.tired ? 0 : this.earn(cow ? 60 : 15); this.on(cow ? 'cow' : 'roof', { r, pts }); if (pts) this.fill(cow ? 2 : 0.5); return;
    }
    for (const b of this.bodies) if (p.y + BODY > -22 && Math.abs(p.x - b.x) < 58) { p.y = -80; this.bounce(690, 70); b.sq = 1; this.stats.roofs++; this.fill(1); this.on('body', b); return; }
  }

  hitRoad(playing) {
    if (!playing) return this.die('road');
    this.p.y = -28;
    if (this.jug > 0 && !this.tired) { this.bounce(900, 170); this.blast(this.p.x, 270); return; }
    if (this.chappals > 0) { this.idle = 0; this.shoes.push({ x: this.p.x }); this.bounce(820, 130); this.loseChappal('road'); return; }
    this.die('road');
  }

  touch(dt) {
    const { p } = this;
    for (const t of this.things) if (!t.hit && Math.abs(t.x - p.x) < t.w / 2 + 24 && p.y + BODY > t.y - t.h / 2 && p.y - 38 < t.y + t.h / 2) this.smash(t);
    const pull = this.jug > 0 ? 260 : 74;
    for (const c of this.coins) {
      const dx = p.x - c.x, dy = p.y + 10 - c.y, d = Math.hypot(dx, dy); if (d > pull) continue;
      if (d < 52) { c.x = -9999; if (c.tiffin) { this.stats.tiffin++; this.on('tiffin'); } else { this.stats.coins++; this.earn(4); this.on('coin', this.stats.coins); } } else { c.x += (dx / d) * 900 * dt; c.y += (dy / d) * 900 * dt; }
    }
    for (const t of this.traps) if (t.k === 'aunty' && !t.done) {
      if (!t.shot && p.x > t.x - 520) { t.shot = { x: t.x, y: -300, r: 0 }; this.on('aunty', t); }
      if (t.shot && !t.shot.gone) { const s = t.shot, dx = p.x + this.v.x * 0.12 - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy) || 1; s.r += dt * 14; s.x += (dx / d) * 640 * dt; s.y += (dy / d) * 640 * dt; s.t = (s.t || 0) + dt; if (d < 46) { s.gone = true; this.trip(t); if (this.rope) this.release(true); this.v.x *= 0.55; } else if (s.t > 1.5) s.gone = true; }
    }
  }
  trip(t) { t.done = true; this.on('trap', t); }

  // The ticket checker. Smashing things makes him swerve.
  hunt(dt) {
    const c = this.chase, { p } = this; if (!c.on) { if (this.m >= 30) { c.on = true; c.x = p.x - 900; this.on('checker'); } return; }
    c.v = (215 + Math.min(330, this.clock * 4.6)) * this.tune.checker; if (c.stun > 0) c.stun -= dt; else if (this.jug <= 0) c.x += c.v * dt; c.x = Math.max(c.x, p.x - 1000);
    if (p.x - c.x > 64) return;
    if (this.jug > 0) { c.x = p.x - 700; return; }
    if (this.chappals > 0) { c.x = p.x - 620; c.stun = 0.8; this.v.x = Math.max(this.v.x, 0) + 160; this.loseChappal('checker'); } else this.die('checker');
  }
  get gap() { return this.chase.on ? Math.max(0, Math.round((this.p.x - this.chase.x - 64) / PX)) : null; }

  ragdoll(dt, live) {
    const B = this.joints, { p, rope } = this;
    B.forEach((b, i) => {
      if (i === 0 && live) { b.px = b.x; b.py = b.y; b.x = p.x; b.y = p.y; return; }
      const vx = (b.x - b.px) * 0.994, vy = (b.y - b.py) * 0.994; b.px = b.x; b.py = b.y; b.x += vx; b.y += vy + GRAVITY * dt * dt;
    });
    for (let k = 0; k < 5; k++) {
      for (const [i, j, len] of BONES) {
        const a = B[i], b = B[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, e = (d - len) / d;
        if (i === 0 && live) { b.x -= dx * e; b.y -= dy * e; } else { a.x += dx * e * 0.5; a.y += dy * e * 0.5; b.x -= dx * e * 0.5; b.y -= dy * e * 0.5; }
      }
      if (live && rope) { const a = rope.a, d = Math.hypot(a.x - p.x, a.y - p.y) || 1; B[3].x = p.x + ((a.x - p.x) / d) * 36; B[3].y = p.y + ((a.y - p.y) / d) * 36; }
      if (!live) for (const b of B) if (b.y > -8) { const vy = b.y - b.py; b.y = -8; b.py = b.y + vy * 0.5; b.px += (b.x - b.px) * 0.09; }
    }
  }

  die(cause) {
    this.state = 'dead'; this.cause = cause; const v = this.v; this.path.push([Math.round(this.p.x), -26]);
    for (const b of this.joints) { b.px = b.x - (v.x + rnd(-150, 150)) / 120; b.py = b.y + (Math.abs(v.y) * 0.45 + rnd(0, 260)) / 120; }
    this.on('die', cause);
  }

  // Why the run ended, in words the player can use on the next one.
  why() {
    if (this.cause === 'checker') return 'The checker caught you. Smash things to slow him down.';
    if (this.soaked) return 'Your hands were too sweaty to score. Let go on gold to dry them.';
    if (this.missed > 0.22) return 'A ride was right there. Hold sooner to grab it.';
    if (this.lastLet === 'early') return 'You let go too early. Wait for the gold rope.';
    if (this.lastLet === 'late') return 'You let go too late. Let go while the rope is gold.';
    if (this.lastLet === 'thrown') return 'You held on too long and got thrown off.';
    return 'No ride in reach. Land on a roof, a stall or the cow.';
  }

  stopAt(m = this.m) { const s = Math.floor(m / STAGE), n = this.route.stops.length, back = Math.floor(s / n) % 2; const i = s % n; return { ...this.route.stops[back ? n - 1 - i : i], home: back === 1 }; }
}

// A pretend player with human-like mistakes. Used for the city's locals and for balance tests.
// err: how far off the release is, in degrees. lag: reaction time, which is sometimes much longer. fall: how soon they reach for the next ride.
export function playBot(route, { err, lag, fall, seed = 1, tune, gear, limit = 150, on }) {
  const w = new World(on), R = seeded(seed * 7919), noise = () => { let n = 0; for (let i = 0; i < 6; i++) n += R(); return (n - 3) / 0.707; };
  const slow = () => lag * (0.7 - 0.8 * Math.log(1 - R() * 0.98)), aimFor = () => 40 - lag * 110 + noise() * err; w.light = true; w.load(route, { tune, gear }); w.press(); let aim = aimFor(), wait = slow(), react = 0;
  for (let i = 0; i < 120 * limit && w.state !== 'dead'; i++) {
    w.step(1 / 120); let act = false;
    if (w.rope) { const an = w.angle(); act = w.v.x > 100 && (an > aim || (w.rope.t > w.grip * 0.72 && an > 8)); } else { w.hold = false; act = w.v.y > fall && !!w.target(); }
    if (!act) continue; if ((react += 1 / 120) < wait) continue;
    react = 0; wait = slow(); if (w.rope) w.letGo(); else { w.press(); aim = aimFor(); }
  }
  return w;
}
