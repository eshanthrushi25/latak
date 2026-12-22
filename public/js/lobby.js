// The party: the street where friends gather, the 90 second round, and the standings after it.
import { Party, LiveGhost, ROUND, MAX } from './party.js';

const FIRST = ['You won. Do not let it reach your CV.', 'You won. The auto union wants a word.', 'You won, and everyone here will hear about it daily.'];
const MIDDLE = ['You were there. Witnesses agree.', 'You met the road and now you two are close.', 'You were beaten, but with good posture.', 'You travelled free and got matching service.'];
const LAST = ['You lost to a parked auto.', 'You should have taken the bus. Inside it.', 'You gave the pothole a second home.'];
const pick = (a) => a[(Math.random() * a.length) | 0];

export class Lobby {
  // ctx: what the rest of the game lends to a party
  constructor(ctx) { this.ctx = ctx; this.phase = 'none'; this.ghosts = []; this.made = false; }
  get playing() { return this.phase === 'round'; }
  get on() { return this.phase !== 'none'; }
  get left() { return Math.max(0, (this.endAt - performance.now()) / 1000); }

  // ---- coming and going ----
  open(d, made) {
    this.leave(); Object.assign(this, { code: d.code, city: d, made, phase: 'lobby', scores: new Map(), paper: null, note: 'Connecting...', round: 0, shown: 0 });
    if (!d.live) { this.note = 'Live parties are down right now. You can still play this city.'; this.draw(); return; }
    this.party = new Party(d.live, d.code, { id: crypto.randomUUID().slice(0, 8), n: this.ctx.name(), fit: this.ctx.fit(), city: d.code, busy: 0 }, (e, p) => this.hear(e, p));
    this.slow = setTimeout(() => { if (!this.party?.joined) { this.note = 'Still connecting. You can play this city while you wait.'; this.draw(); } }, 7000); this.draw();
  }
  leave() { clearTimeout(this.slow); clearTimeout(this.tally); this.party?.leave(); this.party = null; this.phase = 'none'; this.ghosts = []; }
  get people() { return this.party?.people || [{ id: 'me', n: this.ctx.name(), me: true, c: '#e4402f', kind: 'Mage', fit: this.ctx.fit() }]; }
  get mine() { return this.people.find((p) => p.me) || this.people[0]; }

  hear(event, p) {
    const { ctx, party } = this; if (!party && event !== 'people') return;
    if (event === 'full') { if (this.phase !== 'lobby') return; party.leave(); this.party = null; this.note = `This party is full. ${MAX} is the limit, but you can still play this city.`; this.draw(); return; }
    if (event === 'lost') { this.note = 'Connection dropped. Reconnecting...'; this.draw(); }
    if (event === 'people') {
      const gone = this.crew?.filter((o) => !p.some((x) => x.id === o.id)) || [], came = this.crew ? p.filter((x) => !this.crew.some((o) => o.id === x.id)) : []; this.crew = p; this.note = '';
      for (const g of gone) { this.ghosts = this.ghosts.filter((x) => x.id !== g.id); if (this.phase !== 'result') ctx.say(`${g.n} left`); } if (came.length) ctx.say(`${came[0].n} joined`, true); ctx.world.ghosts = this.phase === 'round' || this.phase === 'count' ? this.ghosts : ctx.world.ghosts;
      const host = p[0]; if (host && !host.me && host.city && host.city !== this.city.code && this.phase !== 'round') this.fetchCity(host.city); this.draw();
    }
    const fromHost = p?.id && p.id === party?.people?.[0]?.id;
    if (event === 'go' && fromHost && this.phase !== 'round' && this.phase !== 'count') { this.fetchCity(p.city).then((ok) => ok && this.begin(p.r)); }
    if (event === 'mv') { const g = this.ghosts.find((x) => x.id === p.id) || this.meet(p.id); if (g && Array.isArray(p.p)) g.take(p.r, p.f | 0, p.p.slice(0, 60)); this.score(p); }
    if (event === 'end') { this.score(p, true); if (this.phase === 'result') this.draw(); }
    if (event === 'paper' && fromHost) { this.paper = { head: String(p.head || '').slice(0, 70), lines: Object.fromEntries((Array.isArray(p.lines) ? p.lines : []).slice(0, MAX).map(([id, l]) => [String(id), String(l).slice(0, 110)])) }; if (this.phase === 'result') this.draw(); }
  }
  // Someone whose connection dropped mid-round is back, so they go back in the picture.
  meet(id) { const p = (this.phase === 'round' || this.phase === 'count') && this.people.find((x) => x.id === id && !x.me); if (!p) return null; const g = new LiveGhost(p); this.ghosts = [...this.ghosts, g]; this.ctx.world.ghosts = this.ghosts; return g; }
  score(p, last) { const old = this.scores.get(p.id) || { b: 0, m: 0, f: 0, h: '' }, n = (v) => Math.max(0, Math.min(5e6, Number(v) || 0)); this.scores.set(p.id, { b: Math.max(old.b, n(p.b), last ? 0 : n(p.s)), m: Math.max(old.m, n(p.m)), f: last ? n(p.k) : old.f, h: last ? String(p.h || '').slice(0, 90) : old.h }); }

  // ---- the city everyone plays ----
  async fetchCity(code) {
    if (code === this.city.code) return true; this.note = 'Loading the new city...'; this.draw();
    try { const d = await this.ctx.api(`room?code=${encodeURIComponent(code)}`); if (!this.on) return false; this.city = d; this.note = ''; this.draw(); return true; } catch { this.note = 'Could not load the new city. Ask the host to try again.'; this.draw(); return false; }
  }
  async build(trip) { this.note = 'The AI is building your city...'; this.busy = true; this.draw(); try { const d = await this.ctx.api('route', { trip }, 18000); if (!this.on) return; if (!d.code) throw new Error('It could not be saved.'); this.city = d; this.note = ''; this.party?.tell({ city: d.code }); } catch (e) { this.note = `Could not build it. ${e.message}`; } this.busy = false; this.draw(); }

  // ---- a round ----
  start() { if (!this.on || this.busy || this.phase === 'round' || this.phase === 'count') return; const r = this.round + 1; this.party?.say('go', { city: this.city.code, r }); this.party?.tell({ busy: 1 }); this.begin(r); }
  begin(r) {
    clearTimeout(this.tally); Object.assign(this, { round: r || 1, phase: 'count', paper: null, scores: new Map(this.people.map((p) => [p.id, { b: 0, m: 0, f: 0, h: '' }])), best: 0, far: 0, falls: 0, how: '', run: 0, sent: 0, sendAt: 0, rowsKey: '' });
    this.ghosts = this.people.filter((p) => !p.me).map((p) => new LiveGhost(p)); this.goAt = performance.now() + 3000; this.endAt = this.goAt + ROUND * 1000; this.beep = 4; this.ctx.play(this.city); this.rows();
  }
  // Called when the player hits the road for good. They are back up in a second.
  fell(w, how) { this.best = Math.max(this.best, w.score); this.far = Math.max(this.far, w.m); this.falls++; this.how = how; this.send(w); }
  again() { this.run++; this.sent = 0; }

  tick(dt) {
    const { ctx } = this, w = ctx.world; for (const g of this.ghosts) g.step(dt);
    if (this.phase === 'count') { const n = Math.ceil((this.goAt - performance.now()) / 1000); if (n < this.beep) { this.beep = n; ctx.count(n > 0 ? String(n) : 'GO!'); } if (n <= 0) { this.phase = 'round'; this.sendAt = performance.now(); } return; }
    if (this.phase !== 'round') return; const now = performance.now();
    if (now >= this.sendAt) { this.sendAt = now + (this.people.length > 4 ? 1500 : 900); this.send(w); this.rows(); }
    if (now >= this.endAt) this.finish(w);
  }
  send(w) {
    const points = w.path.slice(this.sent, this.sent + 60), from = this.sent; this.sent += points.length; const s = w.score, b = Math.max(this.best, s); this.score({ id: this.mine.id, b, m: Math.max(this.far, w.m) });
    if (this.party?.joined && this.people.length > 1) this.party.say('mv', { r: this.run, f: from, p: points, s, b, m: Math.max(this.far, w.m) });
  }
  finish(w) {
    this.best = Math.max(this.best, w.score); this.far = Math.max(this.far, w.m); this.phase = 'result'; this.shown = performance.now(); const mine = { b: this.best, m: this.far, k: this.falls, h: this.how || 'still in the air when time ran out' };
    this.score({ id: this.mine.id, ...mine }, true); this.party?.say('end', mine); this.ghosts = []; this.ctx.stop(this.best); this.draw();
    this.tally = setTimeout(() => this.write(), 1500); if (this.party?.hosting) this.party.tell({ busy: 0 });
  }
  standings() { return this.people.map((p) => ({ ...p, ...(this.scores.get(p.id) || { b: 0, m: 0, f: 0 }) })).sort((a, b) => b.b - a.b); }
  // The host asks the AI for the front page and sends it to everyone. If the AI is busy, prepared lines are used.
  async write() {
    if (this.phase !== 'result' || (this.party?.people && !this.party.hosting)) { this.late = setTimeout(() => { if (this.phase === 'result' && !this.paper) { this.paper = this.spare(); this.draw(); } }, 9000); return; }
    const r = this.round, list = this.standings(); let paper = null; try { const d = await this.ctx.api('party', { title: this.city.route.title, players: list.map((p) => ({ n: p.n, b: p.b, m: p.m, f: p.f, h: p.h })) }, 9000); paper = { head: d.headline, lines: Object.fromEntries(list.map((p, i) => [p.id, d.lines[i]])) }; } catch { paper = this.spare(); }
    if (this.phase !== 'result' || this.round !== r) return; this.paper = paper; this.party?.say('paper', { head: paper.head, lines: Object.entries(paper.lines) }); this.draw();
  }
  spare() { const list = this.standings(), n = list.length; return { head: n > 1 ? `${list[0].n.toUpperCase()} WINS, ${list.at(-1).n.toUpperCase()} BLAMES THE COW` : 'LOCAL PLAYER COMES FIRST OUT OF ONE', lines: Object.fromEntries(list.map((p, i) => [p.id, pick(i === 0 ? FIRST : i === n - 1 ? LAST : MIDDLE)])) }; }

  rows() { const list = this.standings(), key = list.map((p) => p.id + p.b).join(); if (key === this.rowsKey) return; this.rowsKey = key; this.ctx.race(list); }
  draw() { if (this.phase === 'lobby' || this.phase === 'result') this.ctx.draw(this); }
}
