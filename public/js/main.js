import { World, DEFAULT_TUNE, FIVE, GOAL, NAMES, THINGS, JUGAAD_TIME, pick } from './world.js';
import { Painter } from './stage.js';
import { FALLBACK, TRIPS } from './routes.js';
import { plainRoute } from './plain.js';
import * as snd from './audio.js';
import * as meta from './meta.js';
import { paperImage } from './paper.js';
import { Lobby } from './lobby.js';
import { ROUND } from './party.js';

const $ = (id) => document.getElementById(id), store = localStorage, el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const { me } = meta, secret = (store.latakId ||= Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) => n.toString(36)).join('').slice(0, 16));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let myId = ''; crypto.subtle?.digest('SHA-256', new TextEncoder().encode(secret)).then((d) => { myId = Array.from(new Uint8Array(d), (n) => n.toString(16).padStart(2, '0')).join('').slice(0, 10); });

const world = new World(onEvent), paint = new Painter($('c'));
const OFFLINE = () => ({ code: null, route: FALLBACK, runs: [], traps: [], locals: [] });
let room = OFFLINE(), today = null, mode = 'today', tune = { ...DEFAULT_TUNE }, used = [], deck = [], grudges = [], tries = 0;
let freeze = 0, slow = 0, dip = 0, deadFor = 0, screen = 'home', noteTimer = 0, result = null, log = [], rival = null, shot = null;

const SCREENS = ['home', 'load', 'over', 'shop', 'trip', 'door', 'party'];
const show = (name) => { screen = name; for (const id of SCREENS) $(id).hidden = id !== name; $('hud').hidden = name !== 'game'; $('hint').hidden = $('brief').hidden = name !== 'game' || world.state !== 'ready' || mode === 'party'; $('quit').hidden = name !== 'game' || mode !== 'party'; $('race').hidden = mode !== 'party'; $('mute').hidden = name === 'over' || name === 'shop'; if (name !== 'game') $('count').textContent = ''; scene(); };
// Behind every menu the player stands in the street, wearing what they own. In a party everyone does.
function scene() {
  if (screen === 'game' || screen === 'over') { paint.set = null; return; } const wide = innerWidth > innerHeight, low = { home: 0.47, shop: 0.2, party: lobby.phase === 'result' ? 0.17 : 0.24 }[screen] || 0.3, high = { home: 0.24, shop: 0.27, party: 0.3 }[screen] || 0.3;
  const people = screen === 'party' && lobby.on ? (lobby.phase === 'result' ? lobby.standings() : lobby.people) : [{ id: 'me', me: true, kind: 'Mage' }], done = screen === 'party' && lobby.phase === 'result', n = people.length;
  paint.set = { x: wide ? 0.71 : 0.5, y: wide ? 0.56 : low, w: wide ? 0.5 : 0.96, h: wide ? 0.56 : high, people: people.map((p, i) => ({ id: p.id, me: !!p.me, name: screen === 'party' ? (p.me ? 'You' : p.n) : '', c: p.c, kind: p.kind || 'Mage', fit: p.me && screen !== 'party' ? meta.look() : { ...(meta.FITS[p.fit]?.look || {}), shirt: p.c }, act: done ? (i === 0 ? 'Cheer' : i === n - 1 && n > 1 ? 'Lie_Idle' : 'Idle') : 'Idle' })) };
}
const boardKey = () => `v2:${mode === 'rival' ? 'rival' : room.code || 'offline'}`;
const best = () => { try { return JSON.parse(store[boardKey()] || 'null') || { s: 0, m: 0 }; } catch { return { s: 0, m: 0 }; } };
const fare = (m) => Math.round((room.route.cabFare * m) / GOAL), minutes = () => Math.ceil(20 - world.clock / 2.2), big = (n) => n.toLocaleString('en-IN');
const restart = (node, cls) => { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };

function note(title, body = '', ms = 3200) { $('note').replaceChildren(el('b', { textContent: title }), body); $('note').classList.add('on'); clearTimeout(noteTimer); noteTimer = setTimeout(() => $('note').classList.remove('on'), ms); }

async function api(path, body, ms = 14000) {
  const res = await fetch(`/api/${path}`, { signal: AbortSignal.timeout(ms), ...(body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}) });
  const data = await res.json().catch(() => null); if (!res.ok || !data) throw new Error(data?.error || 'No signal.'); return data; // a Wi-Fi login page answers 200 with no data in it
}

// ---- who to beat ----
const friends = () => (mode === 'rival' ? [] : room.runs.filter((r) => r.id !== myId));
const ladder = () => [...friends(), ...room.locals].sort((a, b) => b.s - a.s);
function nextRival() { const s = best().s, above = (list) => list.filter((r) => r.s > s).sort((a, b) => a.s - b.s)[0]; return (room.code && mode !== 'today' && above(friends())) || above(ladder()) || null; }
async function sendGhost(r) {
  if (!r) { try { const p = JSON.parse(store[`${boardKey()}:path`] || 'null'); if (p) world.ghosts.push({ n: 'Your best', c: '#8d97a8', path: p }); } catch { /* no replay */ } return; }
  const at = room; if (!r.path && !r.local) { r.path = []; const d = await api(`room?code=${at.code}&ghost=${r.id}`).catch(() => null); if (d?.path) r.path = meta.openPath(d.path); }
  if (r.path?.length > 5 && rival === r && !world.ghosts.length) world.ghosts.push({ n: r.n, c: r.c, path: r.path });
}

// ---- starting a run ----
async function enter(next, how) { lobby.leave(); mode = how; room = { traps: [], ...next, locals: [] }; tune = { ...DEFAULT_TUNE }; used = []; deck = []; grudges = []; tries = 0; const at = room; at.locals = await meta.locals(next.route); if (room === at) start(); }
function start() {
  const party = mode === 'party'; meta.dealDares(); rival = party ? null : nextRival(); const b = best(), ghosts = party ? lobby.ghosts : [], traps = party || mode === 'rival' ? [] : [...(room.traps || []).filter((t) => t.id !== myId), ...grudges];
  world.load(room.route, { bodies: party ? [] : friends().filter((r) => r.m > 6).slice(0, 8), tune, gear: meta.gear(), traps, ghosts }); world.best = party ? 0 : b.m; world.sound = 0; if (!party) sendGhost(rival);
  paint.fit = party ? { ...meta.look(), shirt: lobby.mine.c } : meta.look(); paint.kind = party ? lobby.mine.kind : 'Mage'; paint.clear(world); freeze = slow = dip = 0; log = []; shot = null; result = null; hudOld = ''; document.activeElement?.blur(); show('game'); if (!party) $('note').classList.remove('on');
  $('brief').replaceChildren(el('b', { textContent: rival ? `Beat ${rival.n}: ${big(rival.s)}` : b.s ? `Beat your best: ${big(b.s)}` : 'Smash things. Outrun the checker.' }), ...me.dares.map((d) => el('span', { textContent: meta.DARES[d.id].says(d.n) }, ...(d.ai && d.line ? [el('q', { textContent: d.line })] : [])))); $('hintmain').textContent = 'HOLD to grab'; $('hintsub').textContent = 'Let go when the rope turns gold'; $('hint').style.setProperty('--brief', `${$('brief').offsetHeight}px`); hud();
}

let hudOld = '';
function hud() {
  const w = world, party = mode === 'party', secs = party ? Math.min(ROUND, Math.ceil(lobby.left)) : 0, t = minutes(), goal = rival ? rival.s : best().s, key = [w.score, w.mult, w.chappals, Math.round(w.bar * 4), w.stats.coins, t, Math.ceil(w.jug * 10), w.m, secs, w.soaked].join(); if (key === hudOld) return; hudOld = key;
  $('score').textContent = big(w.score); $('mult').textContent = `x${w.soaked ? 0 : w.mult * (w.jug > 0 ? 2 : 1)}`; $('mult').className = w.soaked ? 'wet' : w.jug > 0 ? 'hot' : w.mult > 1 ? 'up' : '';
  $('fill').style.transform = `scaleX(${w.jug > 0 ? w.jug / JUGAAD_TIME : Math.min(1, w.bar / w.need)})`; $('bar').className = w.jug > 0 ? 'hot' : ''; $('bartext').textContent = w.jug > 0 ? 'JUGAAD MODE' : 'smash to fill';
  $('place').textContent = w.stopAt().name; $('left').textContent = `${w.m} m, ${w.arrived ? 'going home' : t > 0 ? `${t} min left` : `${1 - t} min late`}`; $('left').className = t > 0 || w.arrived ? '' : 'late';
  [...$('lives').children].forEach((n, i) => { n.classList.toggle('gone', i >= w.chappals); }); $('cash').textContent = `₹${w.stats.coins}`;
  $('chase').className = party ? `clock ${secs <= 10 ? 'last' : ''}` : ''; if (party) $('chase').textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`; else $('chase').textContent = !goal ? `${Math.max(0, GOAL - w.m)} m to ${room.route.destination}` : w.score > goal ? (rival ? `You beat ${rival.n}!` : 'NEW BEST!') : `${big(goal - w.score)} to beat ${rival ? rival.n : 'your best'}`;
}

// ---- what happens during a run ----
const say = (text, size = 24, color = '#fff', up = 70) => paint.pop(world.p.x, world.p.y - up, text, color, size);
// How the last release went, said right there. One at a time, so quick releases never pile up.
let verdict = null;
const judge = (text, size) => { paint.pops = paint.pops.filter((q) => q !== verdict); verdict = null; if (text) { say(text, size, '#fff', 60); verdict = paint.pops.at(-1); } };
const jot = (text) => { if (log.length < 40) log.push(`${world.m} m: ${text}`); };
const shake = (n) => { paint.shake = Math.max(paint.shake, calm ? n * 0.2 : n); };
let beaten = false, sprung = null;
function onEvent(type, a) {
  const { p, v } = world;
  if (type === 'start') { beaten = false; sprung = null; $('brief').hidden = true; if (me.runs > 1) $('hint').hidden = true; snd.setDrums(true, 0); }
  if (type === 'grab') { snd.tone(320, 0.09, 0.16, 'square', 1.6); snd.buzz(8); if (a.t === 'horse' || a.t === 'heli') jot(`grabbed ${NAMES[a.t]}`); }
  if (type === 'perfect') { judge(); const left = FIVE - (a.n % FIVE); if (left === FIVE) { say(`${a.n} IN A ROW!`, 42, '#ffc814', 110); jot(`${a.n} perfect releases in a row blew up the street`); } else say(left === 1 ? `PERFECT x${a.n}, ONE MORE!` : a.n > 1 ? `PERFECT x${a.n}` : 'PERFECT', 24 + Math.min(16, a.n * 2), '#ffc814', left === 1 ? 110 : 60); paint.burst(p.x, p.y, 10, '#ffc814', 260); snd.tone(520 + Math.min(a.n, 12) * 60, 0.16, 0.18, 'triangle', 1.7); heat(); }
  if (type === 'good') judge(a === 'early' ? 'A BIT EARLY' : 'A BIT LATE', 19);
  if (type === 'plain') { const how = { early: 'TOO EARLY', late: 'TOO LATE' }[world.lastLet]; judge([how, a > 1 && 'STREAK LOST'].filter(Boolean).join(', '), 23); snd.tone(260, 0.1, 0.1); }
  if (type === 'sweaty') { judge(); snd.tone(500, 0.2, 0.16, 'triangle', 0.6); if (a) { note('SWEATY HANDS, NO POINTS', 'Let go on gold to dry them.', 2200); snd.buzz([30, 30, 30]); jot('let go badly so often that sweaty hands stopped scoring'); } else say('SWEATY HANDS!', 28, '#ff8a7a', 100); }
  if (type === 'dry') { say('HANDS DRY!', 26, '#79e08f', 100); snd.tone(520, 0.18, 0.14, 'triangle', 1.6); }
  if (type === 'ticket') { paint.pop(a.x, a.y - 60, '"TICKET?"', '#fff', 26); snd.tone(180, 0.3, 0.2, 'sawtooth'); jot(`held on too long and was thrown off ${NAMES[a.t]}`); }
  if (type === 'smash') smashed(a);
  if (type === 'blast') { paint.burst(a.x, -60, 34, ['#ffc814', '#ff7a1a', '#ff4f7b', '#fff'], 760); shake(20); freeze = 0.06; snd.tone(70, 0.5, 0.45, 'sawtooth'); snd.hiss(0.3, 0.4, 500); snd.buzz([20, 20, 40]); if (a.n > 2) { paint.pop(a.x, -240, `${a.n} AT ONCE!`, '#ffc814', 38); jot(`blew up ${a.n} things at once`); } }
  if (type === 'tired') { say('GRAB A RIDE!', 28, '#ffc814', 100); snd.tone(420, 0.2, 0.14, 'triangle', 0.6); }
  if (type === 'roof') hit(a.r.x, a.r.h, pick(room.route.shouts), 23, 7);
  if (type === 'cow') { hit(a.r.x, a.r.h, 'HOLY COW', 34, 13); jot('bounced off a cow'); }
  if (type === 'body') { hit(a.x, 24, `THANKS, ${a.n.toUpperCase()}`, 26, 9); jot(`used ${a.n}'s body as a trampoline`); }
  if (type === 'pass') { say(`PASSED ${a.n.toUpperCase()}`, 24, '#79e08f', 90); snd.tone(700, 0.2, 0.14, 'triangle', 1.5); }
  if (type === 'clutch') { say('LAST SECOND!', 27, '#79e08f', 80); snd.tone(300, 0.25, 0.2, 'triangle', 3); jot('grabbed a ride at the last second'); }
  if (type === 'coin') snd.tone(880 + (a % 8) * 70, 0.07, 0.07, 'square', 1.2);
  if (type === 'tiffin') { say('MYSTERY TIFFIN', 28, '#ffc814', 80); [660, 880, 1100].forEach((f, i) => snd.tone(f, 0.14, 0.13, 'square', 1, i * 0.07)); }
  if (type === 'jugaad') { freeze = 0.1; slow = 0.3; say('JUGAAD MODE', 46, '#ffc814', 130); paint.burst(p.x, p.y, 50, ['#ffc814', '#ff4f7b', '#fff'], 700); shake(14); heat(true); [392, 523, 659, 784].forEach((f, i) => snd.tone(f, 0.22, 0.18, 'sawtooth', 1.02, i * 0.07)); snd.buzz([30, 30, 60]); jot('entered Jugaad Mode'); }
  if (type === 'calm') { say(`NOW x${a}`, 34, '#79e08f', 110); heat(); }
  if (type === 'checker') { snd.tone(1500, 0.5, 0.14, 'square', 0.8); if (!me.seenChecker) { me.seenChecker = true; note('TICKET CHECKER BEHIND YOU', 'Smash things to slow him down.', 3000); } else say('"TICKET!"', 24, '#fff', 100); }
  if (type === 'chappal') { shake(18); freeze = 0.08; paint.burst(p.x, p.y + 40, 16, '#d8c3a5', 380); say(a === 'checker' ? 'HE TOOK YOUR CHAPPAL' : 'LOST A CHAPPAL', 26, '#ff8a7a', 90); restart($('lives'), 'bump'); snd.tone(140, 0.3, 0.35, 'square'); snd.hiss(0.12, 0.3, 1200); snd.buzz(50); heat(); jot(a === 'checker' ? 'the checker grabbed one chappal' : 'hit the road and lost a chappal'); }
  if (type === 'aunty') { say(`${a.n.toUpperCase()} SENT AUNTY`, 25, '#ff8a7a', 110); snd.tone(900, 0.3, 0.14, 'sawtooth', 0.6); }
  if (type === 'trap') { sprung = { a, at: world.clock }; shake(16); note(`${a.n}: "${a.l || 'Got you.'}"`, 'You walked into the trap.', 3400); snd.tone(500, 0.6, 0.2, 'sawtooth', 0.3); snd.buzz([40, 30, 40]); jot(`fell for ${a.n}'s trap (${{ fake: 'a cardboard auto', cows: 'cows on the road', aunty: 'an aunty throwing a chappal' }[a.k]})`); }
  if (type === 'dodge') { say(`DODGED ${a.t.n.toUpperCase()}'S TRAP +${a.pts}`, 22, '#79e08f', 100); snd.tone(620, 0.2, 0.14, 'triangle', 1.6); }
  if (type === 'stage' && a * 100 !== GOAL) { const s = world.stopAt(); snd.tone(440, 0.12, 0.12, 'square', 1); snd.tone(660, 0.16, 0.12, 'square', 1, 0.1); if (!me.places.includes(s.name)) { me.places = [...me.places, s.name].slice(-200); say(`NEW PLACE: ${s.name.toUpperCase()}`, 24, '#79e08f', 120); } }
  if (type === 'arrive') { note(minutes() > 0 ? 'YOU MADE IT. ON TIME.' : 'YOU MADE IT. LATE.', `${room.route.win} Now go home.`, 4200); paint.burst(p.x, p.y, 60, ['#ffc814', '#d8352a', '#128a5b', '#fff'], 620); [523, 659, 784, 1046].forEach((f, i) => snd.tone(f, 0.25, 0.16, 'square', 1, i * 0.1)); snd.buzz([30, 40, 30]); jot(`reached ${room.route.destination}`); }
  if (type === 'die') { paint.shake = calm ? 4 : 24; freeze = 0.1; slow = 0.5; deadFor = 0; paint.burst(p.x, 0, 26, '#d8c3a5', 420); paint.spill(p, v); snd.tone(75, 0.5, 0.5, 'sawtooth'); snd.hiss(0.3, 0.4, 700); snd.setDrums(false); snd.buzz(80); jot(a === 'checker' ? 'caught by the ticket checker' : `faceplanted near ${world.stopAt().name}`); finish(); return; }
  checkDares(); const goal = rival ? rival.s : best().s; if (mode !== 'party' && !beaten && goal && world.score > goal) { beaten = true; say(rival ? `BEAT ${rival.n.toUpperCase()}!` : 'NEW BEST!', 36, '#79e08f', 140); [523, 784, 1046].forEach((f, i) => snd.tone(f, 0.2, 0.16, 'triangle', 1, i * 0.08)); }
}
function heat(jug) { snd.setDrums(true, Math.min(6, world.mult - 1 + Math.min(3, world.combo / 2)), jug || world.jug > 0); }
function hit(x, h, words, size, power) { paint.pop(x, -h - 74, words, '#fff', size); paint.burst(world.p.x, -h, 9, '#fff', 220); shake(power); freeze = 0.04; snd.tone(power > 10 ? 110 : 170, 0.25, 0.3); snd.buzz(20); }
const YELL = { pigeon: ['COO!', 'FLAP!', 'SORRY BIRDS'], laundry: ['MY SAREE!', 'JUST WASHED!', 'WHO DID THIS'], kite: ['KITE CUT!', 'MANJA!'], flex: ['VOTE LOST', 'BUNTY RESIGNS'], chai: ['MY CHAI!', 'CUTTING, SPILLED', 'NOT THE KETTLE'], fruit: ['MY ORANGES!', '₹80 A KILO!'], pots: ['CRASH!', 'ANTIQUE!'], crackers: ['DIWALI!', 'BOOM!'] };
function smashed({ t, pts }) {
  paint.wreck(t, world.v); paint.pop(t.x, t.y - t.h / 2 - 16, `${pick(YELL[t.t])} +${pts}`, '#fff', 21); paint.burst(t.x, t.y, 6, '#fff', 260); shake(THINGS[t.t].air ? 5 : 11); if (!THINGS[t.t].air) freeze = Math.max(freeze, 0.035); snd.crash(t.t); snd.buzz(14); heat();
}
function checkDares() { for (const d of meta.finished(world)) { note('DARE DONE', `${meta.DARES[d.id].says(d.n)}. +₹${d.pay}`, 2200); [784, 988, 1175].forEach((f, i) => snd.tone(f, 0.16, 0.14, 'square', 1, i * 0.06)); jot(`finished the dare "${meta.DARES[d.id].says(d.n)}"`); } }

// ---- the end of a run ----
const HEADLINES = {
  chai: (n) => `${n} CHAI STALLS DOWN, ONE FOOL RESPONSIBLE`, pigeon: () => 'PIGEONS DEMAND APOLOGY FROM FLYING STUDENT', laundry: () => 'WHOLE COLONY\'S LAUNDRY FOUND ON ONE MAN', kite: (n) => `${n} KITES LOST TO A HUMAN`, flex: () => 'CANDIDATE BUNTY TORN IN HALF, VOTERS RELIEVED', fruit: () => 'ORANGES ROLL FOR 2 KM AFTER INCIDENT', pots: () => 'POTTER QUITS AFTER SEEING ONE COMMUTER', crackers: () => 'DIWALI ARRIVES EARLY, SO DOES AMBULANCE',
};
function localPaper(w) { const place = w.stopAt().name.toUpperCase(), top = Object.keys(THINGS).sort((a, b) => w.stats[b] - w.stats[a])[0]; if (w.cause === 'checker') return `TICKETLESS YOUTH CAUGHT NEAR ${place}`; if (w.stats[top] > 2) return HEADLINES[top](w.stats[top]); return `POTHOLE NEAR ${place} WINS AGAIN`; }

const roastFor = (w) => (w.score < 300 ? w.why() : deck.pop() || w.why());
function finish() {
  checkDares(); const w = world, s = w.stats, old = best(), isBest = w.score > old.s, r0 = meta.rank(); tries++; me.runs++; if (!deck.length) deck = [...room.route.roasts].sort(() => Math.random() - 0.5);
  const beat = mode === 'rival' ? [] : ladder().filter((r) => r.s > old.s && r.s <= w.score), done = me.dares.filter((d) => d.done), present = meta.markPresent(), prizes = Array.from({ length: s.tiffin }, meta.openTiffin);
  meta.remember(w); me.stars += done.length; me.coins += s.coins + done.reduce((n, d) => n + d.pay, 0); const r1 = meta.rank(), up = r1.i > r0.i; if (up) me.coins += 100; meta.save();
  if (isBest) { store[boardKey()] = JSON.stringify({ s: w.score, m: w.m }); try { store[`${boardKey()}:path`] = JSON.stringify(w.path); } catch { /* storage full */ } }
  for (const l of beat.filter((b) => b.local).slice(-1)) grudges = [{ id: l.id, n: l.n, l: l.says, k: pick(['fake', 'cows', 'aunty']), m: Math.max(35, Math.round(w.m * (0.35 + Math.random() * 0.4))) }, ...grudges].slice(0, 2);
  result = { s: w.score, m: w.m, old, isBest, why: sprung && w.clock - sprung.at < 4 ? `${sprung.a.n}'s trap got you: "${sprung.a.l || 'Got you.'}"` : w.why(), head: localPaper(w), roast: deck.pop(), dares: me.dares.map((d) => ({ ...d, now: Math.min(d.n, meta.value(w, d.id)) })), coins: s.coins, present, prizes, up, rank: r1, from: up ? 0 : r0.part, beat, trapFor: beat.filter((b) => !b.local).at(-1), path: w.path, last: s.last, n: tries };
  if (mode === 'party') { lobby.fell(w, w.why()); note(roastFor(w), '', 1500); return; } if (isBest && mode !== 'rival') postRun(); askCoach();
}

function showResult() {
  const r = result, next = ladder().filter((x) => x.s > best().s).at(-1), gap = next ? next.s - r.s : 0;
  setPaper(r.head, r.roast); $('res').textContent = big(r.s); snap(); $('resnote').textContent = r.beat.length ? `You beat ${r.beat.at(-1).n}!` : r.isBest ? 'Your best so far' : next && gap < (r.old.s - r.s) * 1.4 + 1 ? `${big(gap)} short of ${next.n}` : r.s === r.old.s ? 'Same as your best' : `${big(r.old.s - r.s)} short of your best`; $('resnote').className = r.isBest ? 'good' : '';
  $('why').textContent = r.why;
  $('dares').replaceChildren(...r.dares.map((d) => el('li', { className: d.done ? 'done' : '' }, el('i', { style: `--p:${d.now / d.n}` }), el('b', { textContent: meta.DARES[d.id].says(d.n) }), el('span', { textContent: d.done ? `+₹${d.pay}` : `${d.now}/${d.n}` }))));
  const loot = [r.coins && `₹${r.coins} coins`, r.present && `₹${r.present} for attendance`, ...r.prizes.map((p) => `${p.text} in a tiffin`), r.up && '₹100 for the new rank'].filter(Boolean); $('loot').textContent = `You earned ${loot.join(', ')}`; $('loot').hidden = !loot.length; $('loot').className = r.prizes.some((p) => p.big) ? 'big-win' : '';
  $('rankname').textContent = r.up ? `New rank: ${r.rank.name}` : r.rank.name; $('rankleft').textContent = r.rank.next ? `${r.rank.left} dare${r.rank.left > 1 ? 's' : ''} to ${r.rank.next}` : 'Top rank'; const f = $('rankfill'); f.style.transition = 'none'; f.style.transform = `scaleX(${r.from})`; void f.offsetWidth; f.style.transition = ''; f.style.transform = `scaleX(${r.rank.part})`;
  const target = meta.cheapest(); $('toshop').textContent = target && me.coins >= target.price ? `Buy ${target.name}` : `Shop ₹${me.coins}`; $('toshop').classList.toggle('ready', !!target && me.coins >= target.price);
  $('tagform').hidden = !!store.latakName || mode === 'rival' || !room.code || r.m < 7; trapOffer(); board(); $('over').scrollTop = 0; $('note').classList.remove('on'); show('over');
}
// The photo on the front page is the crash itself.
function snap() { const c = $('snap'); c.hidden = !shot; if (shot) c.getContext('2d').drawImage(shot, 0, 125, 960, 390, 0, 0, 960, 390); }
function setPaper(head, roast, fresh) { $('headline').textContent = head; $('roast').textContent = roast; if (fresh) restart($('paper'), 'fresh'); }

function trapOffer() {
  const t = result?.trapFor; $('traps').hidden = !t || !store.latakName || !room.code || mode === 'rival'; if (!t) return; $('trapfor').textContent = `Leave ${t.n} a trap just before ${t.m} m:`;
  $('trapkinds').replaceChildren(...[['fake', 'Fake auto'], ['cows', 'Cow herd'], ['aunty', 'Angry aunty']].map(([k, label]) => el('button', { type: 'button', className: 'btn soft', textContent: label, onclick: async () => {
    $('traps').hidden = true; result.trapFor = null; note(`Trap set for ${t.n}`, 'The AI is writing what they will read.', 2600); const at = room; try { const d = await api('room', { code: at.code, id: secret, name: store.latakName, trap: { k, m: Math.max(25, t.m - 14), who: t.n } }); at.traps = d.traps; const mine = d.traps.find((x) => x.id === myId); if (mine) note(`${t.n} will read:`, `"${mine.l}"`, 4200); } catch { note('The trap fell over', 'No signal. Beat them again.'); }
  } })));
}

function board() {
  const mine = best(), rows = mode === 'rival' && !room.locals.length ? [] : [...ladder(), ...(mine.s ? [{ id: 'me', n: store.latakName || 'You', s: mine.s }] : [])].sort((a, b) => b.s - a.s), at = Math.max(0, rows.findIndex((r) => r.id === 'me')), from = Math.max(0, Math.min(at - 1, rows.length - 3)); $('board').hidden = rows.length < 2;
  $('board').replaceChildren(...rows.slice(from, from + 3).map((r, i) => el('li', { className: r.id === 'me' ? 'me' : '' }, el('span', { textContent: `${from + i + 1}. ${r.n}` }), ...(r.local ? [el('em', { textContent: 'local' })] : []), el('b', { textContent: big(r.s) }))));
}

async function postRun() {
  if (!room.code || !store.latakName || !best().s) return; const at = room, b = best(); let path = []; try { path = JSON.parse(store[`${boardKey()}:path`] || '[]'); } catch { /* no replay */ }
  try { const d = await api('room', { code: at.code, m: b.m, s: b.s, by: result?.last || '', id: secret, name: store.latakName, path: meta.packPath(path) }); at.runs = d.runs.map((r) => ({ ...r, path: at.runs.find((o) => o.id === r.id && o.s === r.s)?.path })); if (screen === 'over' && room === at) board(); } catch { /* the best stays on this phone */ }
}

// The AI reads the run that just ended. It writes the front page, the insult and the next dares.
let coachAt = 0;
async function askCoach() {
  const now = performance.now(); if (world.clock < 4 || now - coachAt < 7000) return; coachAt = now;
  const w = world, s = w.stats, at = room, how = mode, r = result, facts = { score: w.score, metres: w.m, seconds: w.clock, swings: s.swings, perfectReleases: s.perfect, perfectStreak: s.streak, letGoTooEarly: s.early, letGoTooLate: s.late, averageHoldSeconds: s.swings ? s.held / s.swings : 0, thrownOffByConductor: s.tickets, roofBounces: s.roofs, cowLandings: s.cow, thingsSmashed: s.smash, coins: s.coins, jugaadModes: s.jugaad, lastSecondGrabs: s.clutch, biggestChain: s.chain };
  try {
    const d = await api('coach', { run: facts, log: log.slice(-14), title: at.route.title, best: r.old.s, runs: tries, used, menu: meta.menu() }, 12500); meta.queueDares(d.dares);
    if (result === r) { r.head = d.headline || r.head; r.roast = d.roast || r.roast; if (screen === 'over') setPaper(r.head, r.roast, true); }
    if (how === 'rival' && mode === how && room === at && tries % 2 === 0) { change(d.tactic); note('THE CITY CHANGED THE TRAFFIC', d.announce, 4200); } else if (mode === 'rival' && result === r) note('THE CITY IS WATCHING', d.habit, 3600);
  } catch { if (how === 'rival' && mode === how && tries % 2 === 0) { change(pick(['wider_gaps', 'slow_tankers', 'fast_metro', 'fewer_roofs', 'fast_checker'])); note('THE CITY CHANGED THE TRAFFIC', 'It will not say what.'); } }
}
function change(t) {
  used.push(t); const u = tune;
  if (t === 'wider_gaps') u.gap = Math.min(1.35, u.gap * 1.1); if (t === 'slow_tankers') u.tank += 4; if (t === 'fast_metro') u.metro += 4; if (t === 'high_lane') u.high = Math.min(0.45, u.high + 0.2); if (t === 'fewer_roofs') u.roofs = Math.min(2.4, u.roofs * 1.4); if (t === 'angry_conductor') u.grip = Math.max(1.5, u.grip - 0.35); if (t === 'more_cows') u.cow += 6; if (t === 'fast_checker') u.checker = Math.min(1.35, u.checker * 1.12);
}

// ---- the shop ----
let shopFrom = 'home'; const faces = {};
function openShop(from) {
  shopFrom = from; $('purse').textContent = `₹${me.coins}`;
  const card = (kind, id, item) => { const own = me.own.includes(id), on = me[kind] === id, b = el('button', { type: 'button', className: `${on ? 'on' : ''} ${own ? 'own' : ''} ${!own && me.coins < item.price ? 'poor' : ''}`, onclick: () => { if (!meta.buy(kind, id)) return note('Not enough coins', `${item.name} costs ₹${item.price}. Finish a dare.`); snd.wake(); snd.tone(660, 0.12, 0.15, 'square', 1.5); openShop(shopFrom); } }); if (kind === 'fit') { faces[id] ||= paint.portrait(el('canvas'), item.look); b.append(faces[id]); } b.append(el('b', { textContent: item.name })); if (kind === 'gear') b.append(el('span', { className: 'good', textContent: item.good }), ...(item.bad ? [el('span', { className: 'bad', textContent: item.bad })] : [])); b.append(el('em', { textContent: on ? 'Wearing' : own ? 'Use' : `₹${item.price}` })); return b; };
  $('fits').replaceChildren(...Object.entries(meta.FITS).map(([id, f]) => card('fit', id, f))); $('gears').replaceChildren(...Object.entries(meta.GEAR).map(([id, g]) => card('gear', id, g))); if (screen !== 'shop') show('shop'); else scene();
}
$('toshop').onclick = () => openShop('over'); $('homeshop').onclick = () => openShop('home'); const shutShop = () => { if (shopFrom === 'over' && result) showResult(); else home(); }; $('shopback').onclick = shutShop;

// ---- waiting ----
const WAITS = ['Asking an auto driver for directions...', 'The driver says it is "just there"...', 'Painting the hoardings...', 'Releasing the cows...', 'Waking up the ticket checker...'];
let waitTimer; function loading(on) { clearInterval(waitTimer); if (!on) return; let i = 0; $('loadtext').textContent = WAITS[0]; waitTimer = setInterval(() => { $('loadtext').textContent = WAITS[++i % WAITS.length]; }, 1500); show('load'); }
const getToday = () => (today ||= api('room?code=TODAY').catch(() => { today = null; return null; }));
async function playToday(how = 'today') { snd.wake(); loading(true); const d = await Promise.race([getToday(), new Promise((r) => setTimeout(r, 9000))]); await enter(d || OFFLINE(), how); loading(false); if (!d) note('No signal', 'Playing the offline city.'); }
async function build(trip) { snd.wake(); if (trip.trim().length < 4) { $('where').focus(); return note('Where are you going?', 'Type a start, an end and an excuse.'); } loading(true); try { const d = await api('route', { trip }, 15000).catch(() => ({ code: null, route: plainRoute(trip) })); await enter({ ...d, runs: [] }, 'mine'); note(d.route.title, `${d.route.ai === false ? 'The AI is busy, so this one is hand-made. ' : ''}${d.code ? `Your code is ${d.code}. Friends can play this exact city.` : d.route.excuse}`, 4600); } catch (e) { show('trip'); note('Could not build it', e.message); } loading(false); }

// ---- parties ----
const lobby = new Lobby({
  world, api, name: () => store.latakName || 'Someone', fit: () => me.fit, draw: drawParty,
  say: (text, good) => { note(text, '', 1800); if (good) snd.tone(620, 0.16, 0.14, 'triangle', 1.5); },
  play: (city) => { mode = 'party'; room = { runs: [], traps: [], ...city, locals: [] }; tune = { ...DEFAULT_TUNE }; deck = []; grudges = []; tries = 0; $('note').classList.remove('on'); start(); },
  count: (t) => { $('count').textContent = t; restart($('count'), 'on'); snd.tone(t === 'GO!' ? 880 : 440, t === 'GO!' ? 0.4 : 0.16, 0.2, 'square', 1); if (t === 'GO!' && world.state === 'ready') { $('hint').hidden = me.runs > 3; } },
  race: (list) => { const top = list.slice(0, 4), mine = list.findIndex((p) => p.me); if (mine > 3) top[3] = list[mine]; $('race').replaceChildren(...top.map((p) => el('li', { className: p.me ? 'me' : '' }, el('i', { style: `--c:${p.c}` }), el('span', { textContent: p.me ? 'You' : p.n }), el('b', { textContent: big(p.b) })))); },
  stop: () => { world.letGo(); snd.setDrums(false); [784, 659, 523].forEach((f, i) => snd.tone(f, 0.25, 0.18, 'square', 1, i * 0.12)); const list = lobby.standings(), won = list.length > 1 && list[0].me; if (won) { me.coins += 50; note('You won the round', '₹50 for you.', 2600); } else $('note').classList.remove('on'); if (world.state === 'play') { me.coins += world.stats.coins; me.runs++; } meta.save(); const old = best(); if (world.score > old.s) { store[boardKey()] = JSON.stringify({ s: world.score, m: world.m }); try { store[`${boardKey()}:path`] = JSON.stringify(world.path); } catch { /* storage full */ } } postRun(); show('party'); },
});
let doorFor = 'join';
function door(kind, code = '') {
  doorFor = kind; const host = kind === 'host'; $('doorh').textContent = host ? 'Host a party' : 'Join a party'; $('doortext').textContent = host ? 'You get a code and a link. Up to 8 friends race the same city at the same time, best run in 90 seconds wins.' : 'Ask whoever is hosting for the 4 letters.';
  $('codebox').hidden = host; $('doorgo').textContent = host ? 'Open the party' : 'Join'; $('nick').value = store.latakName || ''; $('code').value = code; $('doorerr').hidden = true; show('door'); (host || code ? $('nick') : $('code')).focus({ preventScroll: true });
}
const doorError = (text, field) => { $('doorerr').textContent = text; $('doorerr').hidden = false; field?.focus({ preventScroll: true }); };
$('door').onsubmit = async (e) => {
  e.preventDefault(); snd.wake(); const n = $('nick').value.trim().slice(0, 10), code = $('code').value.trim().toUpperCase(), host = doorFor === 'host'; if (!host && !/^[A-Z]{4}$/.test(code)) return doorError('A party code is 4 letters.', $('code')); if (!n) return doorError('Friends need a name to laugh at.', $('nick'));
  store.latakName = n; loading(true); try { const d = await (host ? api('route', { host: true }, 18000) : api(`room?code=${encodeURIComponent(code)}`)); if (!d.code) throw new Error('The party could not be saved. Try once more.'); invite = null; mode = 'party'; lobby.open(d, host); } catch (err) { show('door'); doorError(err.message === 'No city with that code.' ? 'No party has that code. Check the letters with the host.' : err.message, host ? null : $('code')); } loading(false);
};
function drawParty(l) {
  const done = l.phase === 'result', alone = l.people.length < 2, hosting = !l.party || l.party.hosting || !l.party.people, host = l.people[0], list = done ? l.standings() : l.people, running = !hosting && host?.busy && !done;
  $('partyh').textContent = done ? (l.paper?.head || 'Counting the damage...') : 'Party'; $('invite').hidden = done && !alone; $('pcode').textContent = l.code;
  $('ranks').className = !done && list.length > 4 ? 'two' : ''; $('ranks').replaceChildren(...list.map((p, i) => el('li', { className: done && i === 0 ? 'top' : '' }, el('i', { style: `--c:${p.c}` }), el('b', { textContent: `${done ? `${i + 1}. ` : ''}${p.n}${p.me ? ' (you)' : ''}` }), el('em', { className: done ? '' : 'quiet', textContent: done ? big(p.b) : p.id === host.id ? 'host' : '' }), ...(done && l.paper?.lines[p.id] ? [el('p', { textContent: l.paper.lines[p.id] })] : []))));
  $('pnote').textContent = l.note || (running ? 'A round is running. You are in the next one.' : done ? (hosting ? '' : `${host.n} starts the next round.`) : alone ? 'Nobody else is here yet. Send the code to your group.' : hosting ? `${l.people.length} of 8 are here. Start when you are ready.` : `${host.n} starts the round.`);
  $('pcity').hidden = done && !hosting; $('pcityname').textContent = l.city.route.title; $('pchange').hidden = !hosting || l.busy; if (!hosting || l.busy) $('pform').hidden = true;
  const b = $('pstart'), solo = alone && !l.made; b.hidden = !hosting; b.disabled = !!l.busy; b.textContent = done ? 'Next round' : solo ? 'Play it alone' : alone ? 'Practise alone' : 'Start the round'; if (screen !== 'party') show('party'); else scene();
}
$('pstart').onclick = () => { snd.wake(); if (lobby.people.length < 2 && !lobby.made && lobby.phase === 'lobby') { const d = lobby.city; enter({ runs: [], ...d }, 'friend'); } else lobby.start(); };
$('pleave').onclick = () => { lobby.leave(); home(); }; $('quit').onclick = () => { lobby.leave(); world.letGo(); home(); note('You left the party'); };
$('pchange').onclick = () => { $('pform').hidden = !$('pform').hidden; if (!$('pform').hidden) $('pwhere').focus({ preventScroll: true }); };
$('pform').onsubmit = (e) => { e.preventDefault(); const t = $('pwhere').value.trim(); if (t.length < 4) return $('pwhere').focus(); $('pform').hidden = true; $('pwhere').value = ''; lobby.build(t); };
$('plink').onclick = async () => { const url = `${location.origin}/?c=${lobby.code}`, text = `Join my Latak party. Code ${lobby.code}.`; try { if (navigator.share) await navigator.share({ title: 'Latak', text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); note('Invite copied', 'Paste it in your group.'); } } catch (e) { if (e.name !== 'AbortError') note('Send them this link', url, 7000); } };

// ---- buttons ----
$('play').onclick = () => (invite ? (store.latakName ? (($('code').value = invite), (doorFor = 'join'), ($('nick').value = store.latakName), $('door').requestSubmit()) : door('join', invite)) : playToday()); $('rival').onclick = () => playToday('rival');
$('tohost').onclick = () => door('host'); $('tojoin').onclick = () => door('join'); $('totrip').onclick = () => { show('trip'); $('where').focus({ preventScroll: true }); };
$('trip').onsubmit = (e) => { e.preventDefault(); build($('where').value); }; for (const b of document.querySelectorAll('.back')) b.onclick = () => home();
$('chips').append(...TRIPS.map((t) => el('button', { type: 'button', className: 'btn soft', textContent: t, onclick: () => { $('where').value = t; build(t); } })));
$('again').onclick = start; $('back').onclick = () => { invite = null; home(); };
$('tagform').onsubmit = (e) => { e.preventDefault(); const n = $('name').value.trim(); if (!n) return $('name').focus(); store.latakName = n.slice(0, 10); $('tagform').hidden = true; postRun(); board(); trapOffer(); note(`${n} is on the board`, 'Your ghost now races anyone who plays this city.'); };
$('share').onclick = async () => {
  const code = mode === 'rival' ? null : room.code, daily = code?.startsWith('D2'), url = location.origin + (code && !daily ? `/?c=${code}` : ''), text = `${result.head}. I scored ${big(best().s)} on ${room.route.title}.${code && !daily ? ` Code ${code}.` : ''} Beat that.`;
  try { const file = await paperImage({ shot, head: result.head, roast: result.roast, score: big(result.s), title: room.route.title, code: daily ? null : code, name: store.latakName }); if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: `${text} ${url}` }); else if (navigator.share) await navigator.share({ title: 'Latak', text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); const a = el('a', { href: URL.createObjectURL(file), download: 'daily-latak.png' }); a.click(); note('Copied, and your front page is saved', 'Paste it in the group.'); } } catch { /* closed the share sheet */ }
};
const muteLabel = () => { $('mute').classList.toggle('muted', snd.isMuted()); $('mute').setAttribute('aria-label', snd.isMuted() ? 'Sound is off' : 'Sound is on'); }; $('mute').onclick = () => { snd.wake(); snd.toggleMute(); muteLabel(); }; muteLabel();

function press() { snd.wake(); if (screen === 'over') { if (deadFor > 1.1) start(); return; } if (screen === 'game' && world.state !== 'dead' && (mode !== 'party' || lobby.playing)) { if (mode === 'party') $('hint').hidden = true; world.press(); } }
$('c').addEventListener('pointerdown', (e) => { e.preventDefault(); press(); });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => world.letGo()); addEventListener('blur', () => world.letGo());
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (screen === 'trip' || screen === 'door') home(); else if (screen === 'shop') shutShop(); else if (screen === 'over') home(); return; } if (e.code !== 'Space' || e.repeat || /INPUT|BUTTON/.test(e.target.tagName)) return; e.preventDefault(); press(); }); addEventListener('keyup', (e) => { if (e.code === 'Space') world.letGo(); });
addEventListener('contextmenu', (e) => e.preventDefault());

// ---- your character watches the cursor, and minds being poked ----
const GRUMBLES = ['I am late, not a toy', '10 rupees per poke', 'Poke the driver', 'Do I look free?', 'My stop is not here'], MOODS = [['Throw', 1350], ['Jump_Idle', 1050], ['Cheer', 1650]]; let pokes = 0;
const plain = (e) => !e.target.closest?.('button, input, a, .sheet'), look = (e) => { if (!calm) paint.eye = { x: e.clientX, y: e.clientY, till: e.pointerType === 'touch' ? performance.now() + 2500 : Infinity }; if (e.pointerType !== 'touch') document.documentElement.style.cursor = plain(e) && paint.over(e.clientX, e.clientY) ? 'pointer' : ''; };
addEventListener('pointermove', look); document.documentElement.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') paint.eye = null; }); // a lifted finger also "leaves", but the look should last
addEventListener('pointerdown', (e) => { look(e); if (!plain(e) || !paint.over(e.clientX, e.clientY)) return; const [clip, ms] = MOODS[pokes % MOODS.length]; paint.poked = { clip: calm ? '' : clip, line: GRUMBLES[pokes++ % GRUMBLES.length], till: performance.now() + ms }; snd.tone(300 + (pokes % 3) * 90, 0.12, 0.14, 'square', 0.6); });

// ---- the loop ----
let last = performance.now(), acc = 0, idle = 0;
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now; world.view.w = paint.VW; tick(dt); paint.draw(world); if (world.state === 'dead' && deadFor > 0.3 && !shot && screen === 'game' && mode !== 'party') shot = paint.photo(world); }
export function tick(dt) {
  const teach = screen === 'game' && me.runs < 2 && world.state === 'play' && world.stats.perfect < 2;
  if (freeze > 0) freeze -= dt; else {
    let q = dt; if (slow > 0) { slow -= dt; q *= 0.4; }
    if (teach && world.gold) q *= 0.3; else if (screen === 'game' && world.danger && dip < 0.7) { dip += dt; q *= 0.45; } else if (!world.danger) dip = Math.max(0, dip - dt);
    acc += q; while (acc > 1 / 120) { if (!paint.set) world.step(1 / 120); acc -= 1 / 120; }
  }
  if (screen === 'game' && me.runs < 2 && world.state === 'play') { $('hint').hidden = !teach; if (teach) { $('hintmain').textContent = world.gold ? 'LET GO!' : world.rope ? 'Wait for gold...' : 'HOLD!'; $('hintsub').textContent = ''; } }
  paint.tick(dt, world); if (screen === 'game') hud(); lobby.tick(dt); if (world.state === 'dead') { deadFor += dt; if (screen === 'game' && mode === 'party') { if (deadFor > 1.15 && lobby.playing) { lobby.again(); start(); } } else if (screen === 'game' && deadFor > 0.9) showResult(); }
}
function home() {
  snd.setDrums(false); lobby.leave(); if (mode === 'party') mode = 'today'; rival = null; result = null; world.load(room.route); world.best = 0; paint.clear(world); const r = meta.rank(), a = meta.attendance();
  $('homerank').textContent = r.name; $('homefill').style.transform = `scaleX(${Math.max(0.04, r.part)})`; $('homecash').textContent = big(me.coins); $('attend').textContent = a.today ? `Attendance ${a.percent}%. Marked present today.` : a.count ? `Attendance ${a.percent}%. Play once to be marked present.` : 'Attendance 0%. Play once a day and get paid for it.';
  $('play').querySelector('b').textContent = invite ? `Join party ${invite}` : 'Play'; $('playsub').textContent = invite ? 'Your friends are waiting' : "Today's city, same for everyone"; show('home');
  if (!invite) getToday().then((d) => { if (d && !invite) $('playsub').textContent = `Today: ${d.route.title}`; });
}
let invite = (new URLSearchParams(location.search).get('c') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || null;
addEventListener('resize', () => scene()); home(); requestAnimationFrame(frame); window.latak = { world, paint, tick, meta, lobby, get screen() { return screen; }, get room() { return room; }, get result() { return result; } };
