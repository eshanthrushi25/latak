import { dailyRoute, liveKeys } from '../lib/daily.js';
import { askJSON } from '../lib/gemini.js';
import { loadRoute, loadRuns, saveRun, loadGhost, saveGhost, loadTraps, saveTrap } from '../lib/store.js';
import { cleanCode, cleanName, cleanText, publicId, today } from '../lib/clean.js';

const TRAPS = { fake: 'a cardboard auto that falls apart when grabbed', cows: 'five cows sitting across the road', aunty: 'an aunty on a balcony who throws a chappal' };
const SPARE = ['Fell for it. Of course you did.', 'This one had your name on it. Literally.', 'I planned this for longer than you planned today.', 'Friendship is a trap. So was this.'];
export const config = { maxDuration: 20 };

const whole = (v, lo, hi) => { const n = Math.floor(Number(v)); return n >= lo && n <= hi ? n : null; };

async function setTrap(code, id, name, t) {
  const m = whole(t.m, 20, 5000), who = cleanName(t.who); if (!TRAPS[t.k] || m === null) return false;
  let l = SPARE[m % SPARE.length];
  try {
    const out = await askJSON(`In LATAK, a comedy game about crossing an Indian city by hanging off autos, ${name} just beat their friend ${who === 'Someone' ? '' : who} and left a trap for them at ${m} metres: ${TRAPS[t.k]}. Write the one line ${name} would say at the moment it works. Savage, funny, the way close friends insult each other, light Indian English, max 60 characters. Never about religion, caste, gender, bodies, family or money troubles. No swearing, no emojis.`, { type: 'OBJECT', required: ['line'], properties: { line: { type: 'STRING' } } }, { headStart: 1500, deadline: 4500 });
    const line = cleanText(out.line, 80); if (line && !/\b(relatives?|family|mother|father|mummy|papa|sister|brother|parents?)\b/i.test(line)) l = line;
  } catch { /* the spare line is fine */ }
  return saveTrap(code, { id, n: name, k: t.k, m, l });
}

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  const post = req.method === 'POST', b = req.body || {};
  let code = cleanCode(post ? b.code : req.query.code);
  if (!code || code === 'TODAY') code = today();
  try {
    if (post) {
      const id = publicId(b.id), name = cleanName(b.name);
      if (b.trap) { if (!(await setTrap(code, id, name, b.trap))) return res.status(400).json({ error: 'That trap did not hold.' }); return res.status(200).json({ code, traps: await loadTraps(code) }); }
      const m = whole(b.m, 1, 20000), s = whole(b.s, 1, 5e6);
      if (m === null || s === null || s > m * 400 + 20000) return res.status(400).json({ error: 'Bad score' });
      const path = String(b.path || ''), jobs = [saveRun(code, { id, n: name, s, m, by: cleanText(b.by, 10) })];
      if (path.length > 10 && path.length < 20000 && /^[0-9a-z. -]+$/.test(path)) jobs.push(saveGhost(code, id, path));
      await Promise.all(jobs);
      return res.status(200).json({ code, runs: await loadRuns(code) });
    }
    if (req.query.ghost) return res.status(200).json({ path: await loadGhost(code, String(req.query.ghost).replace(/[^0-9a-f]/g, '').slice(0, 10)) });
    const [route, runs, traps] = await Promise.all([code === today() ? dailyRoute() : loadRoute(code), loadRuns(code), loadTraps(code)]);
    if (!route) return res.status(404).json({ error: 'No city with that code.' });
    res.status(200).json({ code, route, runs, traps, live: liveKeys() });
  } catch (e) {
    console.error('room', e.message);
    res.status(503).json({ error: 'Could not reach the city.' });
  }
}
