// Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = {};
const { World, playBot } = await import('../public/js/world.js');
const { FALLBACK } = await import('../public/js/routes.js');
const meta = await import('../public/js/meta.js');
const { plainRoute } = await import('../lib/route.js');
const { cleanName, cleanText, fitText, newCode, publicId } = await import('../lib/clean.js');

const run = (skill, seed) => playBot(FALLBACK, { ...skill, seed, limit: 150 });
const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const NEW = { err: 30, lag: 0.32, fall: 180 }, GOOD = { err: 8, lag: 0.09, fall: -140 };

test('the same city and the same hands give the same run', () => { const a = run(GOOD, 7), b = run(GOOD, 7); assert.equal(a.score, b.score); assert.equal(a.m, b.m); });
test('a better player scores far more', () => { const a = middle(Array.from({ length: 24 }, (_, i) => run(NEW, i).score)), b = middle(Array.from({ length: 24 }, (_, i) => run(GOOD, i).score)); assert.ok(b > a * 2, `new ${a}, good ${b}`); });
test('a first try usually lasts more than ten seconds', () => { const short = Array.from({ length: 40 }, (_, i) => run(NEW, i).clock).filter((t) => t < 10).length; assert.ok(short <= 6, `${short} of 40 were shorter`); });
test('every run ends with a reason in plain words', () => { const w = run(NEW, 3); assert.equal(w.state, 'dead'); assert.match(w.why(), /[a-z]{3}/i); });
test('a friend\'s trap changes nothing until you reach it', () => { const w = new World(() => {}); w.load(FALLBACK, { traps: [{ id: 'x', n: 'Ravi', k: 'cows', m: 80, l: 'Moo' }] }); assert.equal(w.state, 'ready'); assert.equal(w.traps.length, 1); });
test('three dares at a time, never the same twice', () => { for (let i = 0; i < 30; i++) { meta.dealDares(); assert.equal(new Set(meta.me.dares.map((d) => d.id)).size, 3); meta.me.dares[i % 3].done = true; meta.me.runs++; } });
test('you cannot buy what you cannot pay for', () => { meta.me.coins = 10; assert.ok(!meta.buy('fit', 'king')); assert.equal(meta.me.coins, 10); meta.me.coins = 1200; assert.ok(meta.buy('fit', 'king')); assert.equal(meta.me.coins, 0); });
test('five locals, each harder than the last', async () => { const l = await meta.locals(FALLBACK); assert.equal(l.length, 5); for (let i = 1; i < 5; i++) assert.ok(l[i].s >= l[i - 1].s); });
test('a ghost survives the trip to the server', () => { const path = run(GOOD, 2).path, back = meta.openPath(meta.packPath(path)); assert.ok(Math.abs(back.at(-1)[0] - path.at(-1)[0]) < 60); });
test('a typed trip becomes a city even without the AI', () => { const r = plainRoute('Uppal to Tank Bund, friend said five minutes'); assert.equal(r.stops.length, 5); assert.equal(r.stops[0].name, 'Uppal'); assert.equal(r.destination, 'Tank Bund'); assert.equal(r.excuse, 'Friend said five minutes'); });
test('names and codes are safe to show', () => { assert.equal(cleanName('<b>Ravi</b>!!').includes('<'), false); assert.equal(cleanText('<script>', 20).includes('<'), false); assert.match(newCode(), /^[A-Z]{4}$/); assert.notEqual(publicId('abc'), 'abc'); });
test('a long joke is never cut inside a word', () => { assert.equal(fitText('KIRAN TAILORS: STITCHING YOUR SHREDDED DIGNITY', 44), 'KIRAN TAILORS: STITCHING YOUR SHREDDED'); assert.equal(fitText('BHAI, MY ROOF!', 24), 'BHAI, MY ROOF!'); });
test('the AI client survives a hang, a busy server and a used-up quota', async () => {
  const { askJSON } = await import('../lib/gemini.js'), real = globalThis.fetch, good = { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: '{"a":1}' }] } }] }) }, fail = (status) => ({ ok: false, status }), hang = (o) => new Promise((_, no) => o.signal.addEventListener('abort', () => no(new Error('stopped'))));
  const play = async (steps) => { let i = 0; const seen = []; globalThis.fetch = async (u, o) => { seen.push(/3\.5/.test(u) ? 'A' : 'B'); const s = steps[Math.min(i++, steps.length - 1)]; return s === 'hang' ? hang(o) : s === 'ok' ? good : fail(s); }; try { return [await askJSON('x', {}, { headStart: 60, deadline: 2500 }), seen.join('')]; } catch (e) { return [e.message, seen.join('')]; } };
  try { assert.deepEqual(await play(['hang', 'ok']), [{ a: 1 }, 'AB']); assert.deepEqual(await play(['hang', 'hang', 'ok']), [{ a: 1 }, 'ABA']); assert.deepEqual(await play([503, 503, 'ok']), [{ a: 1 }, 'ABA']); const [why, asked] = await play([429]); assert.match(why, /429/); assert.equal(asked, 'AB'); } finally { globalThis.fetch = real; }
});
test('a run ends soon after the player stops playing, and cannot be farmed', () => {
  for (let i = 0; i < 60; i++) {
    const w = new World(); w.light = true; w.load({ ...FALLBACK, seed: 500 + i * 41 }); w.press();
    while (w.clock < 6 && w.state !== 'dead') { w.step(1 / 120); if (w.rope) { if (w.gold) w.letGo(); } else { w.hold = false; if (w.v.y > -100 && w.target()) w.press(); } }
    if (w.state === 'dead') continue; w.letGo(); const from = w.clock, had = w.score; while (w.state !== 'dead' && w.clock - from < 60) w.step(1 / 120);
    assert.ok(w.clock - from < 25, `city ${i} played itself for ${Math.round(w.clock - from)} s`); assert.ok(w.score - had < 15000, `city ${i} gave away ${w.score - had} points`);
  }
});
test('a party keeps its order when phone clocks disagree, and says when it is full', async () => {
  const real = globalThis.WebSocket, sent = []; globalThis.WebSocket = class { constructor() { this.readyState = 1; } send(m) { sent.push(JSON.parse(m)); } close() {} };
  try {
    const { Party } = await import('../public/js/party.js'), now = Date.now(), here = (n, t) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`p${i}`, { metas: [{ n: `P${i}`, t: t + i }] }]));
    const join = (state) => { const heard = [], p = new Party({ url: 'https://x', key: 'k' }, 'ABCD', { id: 'me', n: 'Me' }, (e, v) => heard.push([e, v])); p.hear({ event: 'presence_state', payload: state }); return { p, heard }; };
    const late = join(here(2, now + 300000)); assert.deepEqual(late.p.people.map((v) => v.id), ['p0', 'p1', 'me']); assert.equal(late.p.hosting, false); // the host's clock is five minutes ahead
    assert.equal(join({}).p.hosting, true); assert.equal(join(here(7, now - 9000)).heard.at(-1)[0], 'people'); assert.deepEqual(join(here(8, now - 9000)).heard.map(([e]) => e), ['full']);
  } finally { globalThis.WebSocket = real; }
});
// Blind tapping at a steady beat, without looking at the rope.
const tapper = (rate, held, seed, city) => { const w = new World(), beat = 1 / rate; let t = ((seed % 17) / 17) * beat, down = true; w.light = true; w.load(city); w.press(); for (let i = 0; i < 120 * 150 && w.state !== 'dead'; i++) { w.step(1 / 120); t += 1 / 120; const d = t % beat < beat * held; if (d !== down) { down = d; if (d) w.press(); else w.letGo(); } } return w; };
// One slow tap a second is close to real play, so it may score a little above a beginner. Anything faster may not.
test('tapping without looking never beats a new player', () => {
  const cities = Array.from({ length: 24 }, (_, i) => ({ ...FALLBACK, seed: 1000 + i * 37 })), fair = middle(cities.map((c, i) => playBot(c, { ...NEW, seed: i }).score));
  for (const rate of [1, 1.5, 2, 3, 4, 6, 8, 12]) for (const held of [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]) { const s = middle(cities.map((c, i) => tapper(rate, held, i, c).score)); assert.ok(s <= fair * (rate > 1 ? 1 : 1.25), `${rate} taps a second held ${held * 100}% scored ${s}, a new player ${fair}`); }
});
test('sweaty hands can still grab, they only stop scoring', () => {
  const heard = [], w = new World((e, v) => heard.push([e, v])); w.light = true; w.load(FALLBACK); for (let i = 0; i < 12 && !w.soaked; i++) { const a = w.air[0]; w.state = 'play'; w.rope = { a, len: 200, t: 0.1 }; w.v = { x: 500, y: 0 }; w.letGo(); }
  assert.deepEqual(heard.filter(([e]) => e === 'sweaty').map(([, v]) => v), [false, true]); assert.ok(w.soaked); assert.equal(w.earn(50), 0); w.fill(3); assert.equal(w.bar, 0);
  w.last = null; w.p = { x: w.air[0].x - 100, y: w.air[0].y + 200 }; w.press(); assert.ok(w.rope); w.sweat = 0; w.step(1 / 120); assert.equal(w.soaked, false); assert.equal(heard.at(-1)[0], 'dry'); assert.ok(w.earn(50) > 0);
});
test('quick players and nervous double taps are left alone', () => {
  const soaked = Array.from({ length: 24 }, (_, i) => { let n = 0; const w = playBot({ ...FALLBACK, seed: 1000 + i * 37 }, { err: 18, lag: 0.14, fall: -900, seed: i, on: (e, v) => { if (e === 'sweaty' && v) n++; } }); return n && w; }).filter(Boolean).length; assert.ok(soaked <= 5, `${soaked} of 24 quick runs got sweaty`);
  for (let i = 0; i < 40; i++) { const w = new World(); w.light = true; w.load({ ...FALLBACK, seed: 900 + i * 13 }); w.press(); for (let k = 0; k < 120; k++) { w.step(1 / 120); if (k === 60 || k === 78) w.letGo(); if (k === 70) w.press(); } assert.equal(w.warned, false); }
});
// Hangs from a ride at one exact angle, so each kind of release can be checked on its own.
const letGoAt = (w, angle, held = 1) => { const a = w.air[0]; w.state = 'play'; w.soaked = false; w.sweat = 0; w.rope = { a, len: 200, t: held }; w.v = { x: 500 * Math.cos(angle / 57.3), y: -500 * Math.sin(angle / 57.3) }; w.letGo(); };
test('every release says how it went', () => {
  const heard = [], w = new World((e, v) => heard.push(e === 'plain' ? w.lastLet : e === 'good' ? `a bit ${v}` : e)); w.light = true; w.load(FALLBACK);
  for (const [angle, says] of [[5, 'early'], [20, 'a bit early'], [40, 'perfect'], [60, 'a bit late'], [75, 'late']]) { heard.length = 0; letGoAt(w, angle); assert.equal(heard[0], says, `${angle} degrees`); }
});
test('the fifth perfect in a row blows up the street, the fourth does not', () => {
  const heard = [], w = new World((e) => heard.push(e)); w.light = true; w.load(FALLBACK);
  for (let i = 1; i <= 10; i++) { heard.length = 0; letGoAt(w, 40); assert.equal(heard.includes('blast'), i % 5 === 0, `release ${i}`); }
});
test('hands look wet before the warning, not after a normal ride', () => { const w = new World(); w.light = true; w.load(FALLBACK); w.state = 'play'; w.sweat = 1.2; assert.equal(w.wet, 0); w.sweat = 3; assert.ok(w.wet > 0.4 && w.wet < 1); w.soaked = true; assert.equal(w.wet, 1); });
