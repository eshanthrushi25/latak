// Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = {};
const { World, playBot } = await import('../public/js/world.js');
const { FALLBACK } = await import('../public/js/routes.js');
const meta = await import('../public/js/meta.js');
const { plainRoute } = await import('../lib/route.js');
const { cleanName, cleanText, newCode, publicId } = await import('../lib/clean.js');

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
