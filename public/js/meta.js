// What a player keeps between runs: coins, dares, rank, clothes, gear and attendance. Saved on this device.
import { pick, playBot } from './world.js';

const KEY = 'latak2', FRESH = { coins: 0, stars: 0, runs: 0, fit: 'student', gear: 'gamcha', own: ['student', 'gamcha'], dares: [], queue: [], days: [], places: [], peak: {}, seenChecker: false };
const read = () => { try { return JSON.parse(localStorage[KEY] || '{}'); } catch { return {}; } };
export const me = { ...structuredClone(FRESH), ...read() };
export const save = () => { try { localStorage[KEY] = JSON.stringify(me); } catch { /* private window */ } };

// ---- dares ----
// says: the goal in plain words. lo and hi: the range that is fair for anyone. The AI may only choose from here.
export const DARES = {
  perfect: { says: (n) => `${n} perfect releases`, lo: 3, hi: 30 }, streak: { says: (n) => `${n} perfects in a row`, lo: 2, hi: 12 }, smash: { says: (n) => `Smash ${n} things`, lo: 6, hi: 60 },
  chai: { says: (n) => `Smash ${n} chai stall${n > 1 ? 's' : ''}`, lo: 1, hi: 6 }, pigeon: { says: (n) => `Fly through ${n} pigeon flock${n > 1 ? 's' : ''}`, lo: 2, hi: 10 }, laundry: { says: (n) => `Ruin ${n} laundry line${n > 1 ? 's' : ''}`, lo: 1, hi: 8 },
  kite: { says: (n) => `Cut ${n} kite${n > 1 ? 's' : ''}`, lo: 1, hi: 8 }, flex: { says: (n) => `Tear ${n} banner${n > 1 ? 's' : ''}`, lo: 1, hi: 8 }, pots: { says: (n) => `Break ${n} pot shop${n > 1 ? 's' : ''}`, lo: 1, hi: 5 },
  cow: { says: (n) => `Land on ${n} cow${n > 1 ? 's' : ''}`, lo: 1, hi: 3 }, roofs: { says: (n) => `Bounce off ${n} roof${n > 1 ? 's' : ''}`, lo: 1, hi: 8 }, coins: { says: (n) => `Collect ${n} coins`, lo: 25, hi: 250 },
  bus: { says: (n) => `Grab ${n} bus${n > 1 ? 'es' : ''}`, lo: 1, hi: 8 }, clutch: { says: (n) => `${n} last-second grab${n > 1 ? 's' : ''}`, lo: 1, hi: 6 }, jugaad: { says: (n) => `Hit Jugaad Mode ${n > 1 ? `${n} times` : 'once'}`, lo: 1, hi: 6 },
  chain: { says: (n) => `Blow up ${n} things at once`, lo: 3, hi: 8 }, clean: { says: (n) => `${n} m with both chappals on`, lo: 60, hi: 900 }, m: { says: (n) => `Reach ${n} m`, lo: 100, hi: 2500 },
};
const LINES = ['Nobody believes you can.', 'Your cousin did this at age six.', 'The chaiwala has money on you failing.', 'Sharmaji\'s son did it twice.', 'Go on. Embarrass yourself.', 'Even the cow is laughing.', 'Prove the whole colony wrong.', 'Do it for the group photo.'];
const step = (n) => (n >= 200 ? 50 : n >= 60 ? 10 : n >= 25 ? 5 : 1);

// Just past what this player has done before: close enough to try, far enough to miss.
export function range(id) { const d = DARES[id], top = me.peak[id] || 0, lo = Math.max(d.lo, Math.round(top * 0.8)), hi = Math.max(lo, Math.min(d.hi, Math.ceil(Math.max(d.lo, top * 1.3)))); return [Math.min(lo, d.hi), Math.min(hi, d.hi)]; }
const fair = (id, n) => { const [lo, hi] = range(id), q = step(hi); return Math.max(DARES[id].lo, Math.min(DARES[id].hi, Math.round(Math.max(lo, Math.min(hi, n)) / q) * q)); };
export const menu = () => Object.keys(DARES).filter((id) => !me.dares.some((d) => d.id === id && !d.done)).map((id) => { const [from, to] = range(id); return { id, means: DARES[id].says(to), from, to }; });
const make = (id, n, line, ai) => ({ id, n: fair(id, n), line: line || pick(LINES), ai: !!ai, done: false, pay: 40 });

const FIRST = [['perfect', 3, 'Let go while the rope is gold.'], ['smash', 6, 'Property damage is a skill.'], ['coins', 25, 'Bus fare will not pay itself.']];
export function dealDares() {
  me.dares = me.dares.filter((d) => !d.done && DARES[d.id]); if (!me.runs && !me.dares.length) me.dares = FIRST.map(([id, n, l]) => make(id, n, l));
  while (me.dares.length < 3) {
    const free = (id) => DARES[id] && !me.dares.some((d) => d.id === id); let next = me.queue.shift(); while (next && !free(next.id)) next = me.queue.shift();
    if (next) me.dares.push(make(next.id, next.n, next.line, true)); else { const id = pick(Object.keys(DARES).filter(free)), [lo, hi] = range(id); me.dares.push(make(id, lo + Math.random() * (hi - lo))); }
  }
  save();
}
export const queueDares = (list) => { me.queue = list.filter((d) => DARES[d.id]); save(); };
export const value = (w, id) => (id === 'm' ? w.m : w.stats[id] || 0);
// Dares that were finished this moment.
export const finished = (w) => me.dares.filter((d) => !d.done && value(w, d.id) >= d.n && (d.done = true));
export const remember = (w) => { for (const id of Object.keys(DARES)) me.peak[id] = Math.max(Math.round((me.peak[id] || 0) * 0.97), value(w, id)); };

// ---- rank ----
const RANKS = [[0, 'Unknown Passenger'], [2, 'Footboard Fresher'], [5, 'Gate Hanger'], [9, 'Auto Whisperer'], [14, 'Chai Stall Menace'], [20, 'Ticketless Legend'], [27, 'Flyover Falcon'], [36, 'Jugaad Engineer'], [47, 'Checker\'s Nightmare'], [60, 'Father of Traffic']];
export function rank(stars = me.stars) { let i = 0; while (i + 1 < RANKS.length && stars >= RANKS[i + 1][0]) i++; const next = RANKS[i + 1]; return { i, name: RANKS[i][1], next: next?.[1], left: next ? next[0] - stars : 0, part: next ? (stars - RANKS[i][0]) / (next[0] - RANKS[i][0]) : 1 }; }

// ---- the shop ----
export const FITS = {
  student: { name: 'Late Student', price: 0, look: {} }, office: { name: 'Office Uncle', price: 120, look: { shirt: '#e9ecf2', pants: '#4b4f5c', stripe: '#b3202c' } }, cricket: { name: 'Gully Captain', price: 200, look: { shirt: '#2f7fe0', pants: '#2f7fe0', hat: 'helmet' } },
  hero: { name: 'Mass Hero', price: 320, look: { shirt: '#17130f', pants: '#7a1f2b', hat: 'shades' } }, baraat: { name: 'Lost Groom', price: 500, look: { shirt: '#c79a2e', pants: '#fff3d6', hat: 'pagdi', stripe: '#a8182b' } }, captain: { name: 'Captain Commute', price: 750, look: { shirt: '#1f6fc4', pants: '#d8352a', cape: '#d8352a', stripe: '#ffc814' } }, king: { name: 'King of Ameerpet', price: 1200, look: { shirt: '#6a2bbd', pants: '#3a1670', cape: '#a8182b', hat: 'crown' } },
};
export const GEAR = {
  gamcha: { name: 'Plain Gamcha', price: 0, good: 'Does the job', bad: '', mod: {} },
  dupatta: { name: 'Long Dupatta', price: 150, good: 'Reaches further', bad: 'Conductors get angry sooner', mod: { reach: 1.22, grip: 0.8 } },
  shoes: { name: 'Cousin\'s Sports Shoes', price: 250, good: 'Show-off: all points x1.5', bad: 'Only one pair: one life less', mod: { points: 1.5, chappals: 1 } },
  tiffin: { name: 'Steel Tiffin', price: 350, good: 'Jugaad bar fills faster', bad: 'Heavy, so you drop faster', mod: { fill: 1.4, gravity: 1.09 } },
  umbrella: { name: 'Umbrella', price: 450, good: 'You fall slower', bad: 'Weaker perfect releases', mod: { gravity: 0.88, power: 0.98 } },
};
export const look = () => FITS[me.fit]?.look || {};
export const gear = () => GEAR[me.gear]?.mod || {};
export function buy(kind, id) {
  const item = (kind === 'fit' ? FITS : GEAR)[id]; if (!me.own.includes(id)) { if (me.coins < item.price) return false; me.coins -= item.price; me.own.push(id); } me[kind] = id; save(); return true;
}
export const cheapest = () => Object.entries({ ...FITS, ...GEAR }).filter(([id]) => !me.own.includes(id)).sort((a, b) => a[1].price - b[1].price)[0]?.[1];

// The steel tiffin holds coins, and one time in eight, clothes.
export function openTiffin() {
  const left = Object.keys(FITS).filter((id) => !me.own.includes(id)); if (left.length && Math.random() < 0.125) { const id = left[0]; me.own.push(id); return { text: `${FITS[id].name} outfit!`, big: true }; }
  const n = pick([15, 20, 20, 30, 30, 40, 60, 100]); me.coins += n; return { text: `₹${n}`, big: n >= 60 };
}

// ---- attendance ----
const day = (back = 0) => new Date(Date.now() + 5.5 * 3600e3 - back * 864e5).toISOString().slice(0, 10);
export function attendance() { const first = me.days[0] || day(), week = Array.from({ length: 7 }, (_, i) => day(6 - i)).filter((d) => d >= first), there = week.filter((d) => me.days.includes(d)).length; return { today: me.days.includes(day()), percent: week.length ? Math.round((there / week.length) * 100) : 0, count: me.days.length }; }
export function markPresent() { if (me.days.includes(day())) return 0; me.days = [...me.days, day()].slice(-30); const a = attendance(), pay = 20 + Math.min(80, 10 * a.count) + (a.percent >= 75 ? 10 : 0); me.coins += pay; return pay; }

// ---- the locals ----
// Game characters, not real players. They run the same city on the same rules, so there is always someone to beat.
const LOCALS = [
  { n: 'Lazy Bunty', c: '#e98a1c', aim: 1200, says: 'I stopped for samosa and still beat you.' }, { n: 'Pinky Aunty', c: '#d1267d', aim: 3500, says: 'Beta, I was carrying vegetables.' }, { n: 'Lab Sir', c: '#5b6b7a', aim: 8000, says: 'Your record book is also incomplete.' },
  { n: 'Courier Kaka', c: '#128a5b', aim: 16000, says: 'I had eleven parcels on me.' }, { n: 'Flyover Rani', c: '#6a4bd1', aim: 32000, says: 'Cute. Now do it with one hand.' },
];
const SKILLS = [[34, 0.38, 220], [30, 0.32, 180], [30, 0.32, 180], [26, 0.26, 100], [26, 0.26, 100], [20, 0.18, 0], [14, 0.14, -60], [8, 0.09, -140], [4, 0.05, -200], [1, 0.02, -220]];
const cache = new Map();
export async function locals(route) {
  if (cache.has(route.seed)) return cache.get(route.seed); const runs = [];
  for (const [i, [err, lag, fall]] of SKILLS.entries()) { const w = playBot(route, { err, lag, fall, seed: (route.seed % 9973) + i, limit: 100 }); runs.push({ s: w.score, m: w.m, path: w.path }); await new Promise((r) => setTimeout(r)); }
  runs.sort((a, b) => a.s - b.s); let from = 0;
  const out = LOCALS.map((l, i) => { let k = from; for (let j = from; j <= runs.length - (LOCALS.length - i); j++) if (Math.abs(Math.log(runs[j].s / l.aim)) < Math.abs(Math.log(runs[k].s / l.aim))) k = j; from = k + 1; return { id: `local${i}`, local: true, n: l.n, c: l.c, says: l.says, ...runs[k] }; });
  cache.set(route.seed, out); return out;
}

// ---- ghosts on the wire ----
export const packPath = (path) => { let x = 0, y = 0; return path.map(([a, b]) => { const s = `${(a - x).toString(36)}.${(b - y).toString(36)}`; x = a; y = b; return s; }).join(' '); };
export const openPath = (text) => { let x = 0, y = 0; return String(text || '').split(' ').map((s) => { const [a, b] = s.split('.'); x += parseInt(a, 36) || 0; y += parseInt(b, 36) || 0; return [x, y]; }); };
