// A live party: who is here, who is the host, and what everyone is doing.
// Speaks to Supabase Realtime over a plain WebSocket. Nothing sent here is stored.
export const MAX = 8, ROUND = 90, TINTS = ['#e4402f', '#2f7fe0', '#1d8a5b', '#f0822a', '#7a4bd1', '#e2497f', '#0f9a9a', '#8a5a34'], KINDS = ['Mage', 'Rogue', 'Knight', 'Barbarian'];
const text = (v, n) => String(v ?? '').replace(/[<>\n\r]/g, '').slice(0, n);

export class Party {
  constructor(live, code, me, on) { this.live = live; this.code = code; this.me = { t: Date.now(), ...me }; this.on = on; this.state = new Map(); this.tries = 0; this.open(); }

  open() {
    const ws = (this.ws = new WebSocket(`${this.live.url.replace(/^http/, 'ws')}/realtime/v1/websocket?vsn=1.0.0&apikey=${encodeURIComponent(this.live.key)}`)); this.ref = 0; this.joined = false;
    ws.onopen = () => { this.send('phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: this.me.id }, private: false } }); clearInterval(this.beat); this.beat = setInterval(() => ws.readyState === 1 && ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++this.ref) })), 20000); };
    ws.onmessage = (m) => { let d; try { d = JSON.parse(m.data); } catch { return; } this.hear(d); };
    ws.onclose = () => { clearInterval(this.beat); if (this.left) return; this.joined = false; this.on('lost'); this.retry = setTimeout(() => this.open(), Math.min(8000, 600 * 2 ** this.tries++)); };
  }
  send(event, payload) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify({ topic: `realtime:latak-${this.code}`, event, payload, ref: String(++this.ref) })); }
  say(event, payload = {}) { this.send('broadcast', { type: 'broadcast', event, payload: { ...payload, id: this.me.id } }); }
  tell(change = {}) { Object.assign(this.me, change); this.send('presence', { type: 'presence', event: 'track', payload: this.me }); }

  hear({ event, payload: p }) {
    if (event === 'phx_reply' && p.status === 'ok' && !this.joined) { this.joined = true; this.tries = 0; this.tell(); }
    if (event === 'phx_reply' && p.status === 'error') this.on('lost');
    if (event === 'presence_state') { this.state = new Map(Object.entries(p).map(([id, v]) => [id, v.metas.at(-1)])); this.queue(); this.sync(); }
    if (event === 'presence_diff') { for (const [id, v] of Object.entries(p.leaves)) { const now = this.state.get(id); if (now && v.metas.some((x) => x.phx_ref === now.phx_ref)) this.state.delete(id); } for (const [id, v] of Object.entries(p.joins)) this.state.set(id, v.metas.at(-1)); this.sync(); }
    if (event === 'broadcast' && p.payload && this.state.has(p.payload.id)) this.on(p.event, p.payload);
  }
  // Phone clocks can be minutes apart. Whoever joins now goes behind the people already here, whatever their clock says.
  queue() { if (this.queued) return; this.queued = true; const last = Math.max(0, ...[...this.state].map(([id, v]) => (id === this.me.id ? 0 : Number(v.t) || 0))); if (last >= this.me.t) this.tell({ t: last + 1 }); }
  // Everyone sorts by who came first, so every phone agrees on the order, the colours and the host.
  sync() {
    if (!this.state.has(this.me.id)) this.state.set(this.me.id, this.me);
    this.people = [...this.state].map(([id, v]) => ({ id, n: text(v.n, 10) || 'Someone', t: Number(v.t) || 0, fit: text(v.fit, 12), city: text(v.city, 12), busy: Number(v.busy) || 0 })).sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1)).slice(0, MAX).map((v, i) => ({ ...v, c: TINTS[i], kind: KINDS[i % KINDS.length], me: v.id === this.me.id }));
    if (!this.hosting && !this.people.some((v) => v.me)) return this.on('full');
    this.on('people', this.people);
  }
  get host() { return this.people?.[0]; }
  get hosting() { return !!this.host?.me; }
  leave() { this.left = true; clearTimeout(this.retry); clearInterval(this.beat); this.ws.close(); }
}

// Replays another player's movement a moment behind, from short bursts of positions, so it stays smooth.
export class LiveGhost {
  constructor(p) { this.live = true; this.id = p.id; this.n = p.n; this.c = p.c; this.kind = p.kind; this.fit = p.fit; this.buf = []; this.clock = 0; this.run = -1; this.quiet = 0; this.pos = null; }
  take(run, from, points) { if (run !== this.run) { this.run = run; this.buf = []; this.clock = from * 0.1 - 0.35; } this.quiet = 0; for (let i = 0; i < points.length; i++) if (points[i].every(Number.isFinite)) this.buf[from + i] = points[i]; }
  step(dt) {
    this.quiet += dt; const end = (this.buf.length - 1) * 0.1; if (this.buf.length < 2 || this.quiet > 6) { this.pos = null; return; }
    const behind = end - this.clock; this.clock = Math.min(end - 0.001, this.clock + dt * (behind > 2.6 ? 1.35 : 1)); const f = this.clock / 0.1, i = Math.floor(f), a = this.buf[i], b = this.buf[i + 1]; if (!a || !b) return;
    const t = f - i; this.pos = { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, vx: (b[0] - a[0]) * 10, vy: (b[1] - a[1]) * 10 };
  }
}
