import { askJSON } from '../lib/gemini.js';
import { cleanText } from '../lib/clean.js';

const str = { type: 'STRING' }, int = { type: 'INTEGER' };
const TACTICS = ['wider_gaps', 'slow_tankers', 'fast_metro', 'high_lane', 'fewer_roofs', 'angry_conductor', 'more_cows', 'fast_checker'];
const schema = (ids) => ({
  type: 'OBJECT', required: ['headline', 'roast', 'habit', 'tactic', 'announce', 'dares'],
  properties: {
    headline: str, roast: str, habit: str, tactic: { type: 'STRING', enum: TACTICS }, announce: str,
    dares: { type: 'ARRAY', minItems: 3, maxItems: 3, items: { type: 'OBJECT', required: ['id', 'n', 'line'], properties: { id: { type: 'STRING', enum: ids }, n: int, line: str } } },
  },
});
const num = (v) => Math.round((Number(v) || 0) * 10) / 10;
const facts = (o, keys) => Object.fromEntries(keys.map((k) => [k, num(o?.[k])]).filter(([, v]) => v > 0));
const KEYS = ['score', 'metres', 'seconds', 'swings', 'perfectReleases', 'perfectStreak', 'letGoTooEarly', 'letGoTooLate', 'averageHoldSeconds', 'thrownOffByConductor', 'roofBounces', 'cowLandings', 'thingsSmashed', 'coins', 'jugaadModes', 'lastSecondGrabs', 'biggestChain'];

export const config = { maxDuration: 15 };
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });
  const b = req.body || {}, run = facts(b.run, KEYS), log = (Array.isArray(b.log) ? b.log : []).slice(-14).map((s) => cleanText(s, 70));
  if (!run.score) return res.status(400).json({ error: 'No run' });
  const used = (Array.isArray(b.used) ? b.used : []).filter((t) => TACTICS.includes(t)).slice(-3);
  const menu = (Array.isArray(b.menu) ? b.menu : []).slice(0, 20).map((d) => ({ id: cleanText(d.id, 12).replace(/[^a-z]/g, ''), means: cleanText(d.means, 60), from: num(d.from), to: num(d.to) })).filter((d) => d.id && d.to >= d.from);
  if (menu.length < 3) return res.status(400).json({ error: 'No dares' });
  try {
    const out = await askJSON(`You are THE CITY in LATAK, a comedy game about a real problem: getting across an Indian city on time with no money for a cab. A broke, late commuter hangs off moving vehicles, swings, lets go, and smashes through chai stalls, laundry and pigeons while a ticket checker on a scooter chases them. They have two chappals. Every time they hit the road or get caught they lose one, then the run ends.

You also run the city's worst newspaper, THE DAILY LATAK.

What just happened, measured by the game: ${JSON.stringify(run)}
In order: ${log.join(' | ') || 'nothing worth noting'}
Trip: ${cleanText(b.title, 30)}. Their best score: ${num(b.best)}. Run number ${num(b.runs)}.

Write:
- headline: tomorrow's front page about this exact run, in newspaper style, max 48 characters, no full stop. Use a real detail from the run, and only name vehicles, animals or things that appear in the facts above. Example: "LOCAL MAN LOSES FIGHT WITH LAUNDRY".
- roast: one savage but good-natured line to the player about how they just lost, max 90 characters. It must use a true detail or number from this run. Talk like a sarcastic Hyderabad friend: dry, specific, light Indian English.
- habit: the one habit the numbers show, addressed as "you", max 60 characters. Must be true.
- tactic: the change to the traffic that punishes that habit. wider_gaps hurts weak releases. slow_tankers and angry_conductor hurt long holds. fast_metro hurts late releases. high_lane hurts early, flat releases. fewer_roofs hurts players who live on roof bounces. fast_checker hurts slow players. more_cows is chaos for someone doing badly. Avoid ones already used: ${used.join(', ') || 'none'}.
- announce: you, the city, announcing that change in a smug voice, max 70 characters.
- dares: 3 different dares for the next run. Pick ids from this menu and set n inside its range: ${JSON.stringify(menu)}. Aim one at their weakness, one at something they nearly did, and one that is plain silly. line: how you taunt them into it, max 46 characters, without repeating the number.
Never joke about religion, caste, gender, bodies, undress, disability, real people or real companies. No swearing, no emojis.`, schema(menu.map((d) => d.id)), { headStart: 2200, deadline: 7000 });
    const seen = new Set();
    res.status(200).json({
      headline: cleanText(out.headline, 60).toUpperCase(), roast: cleanText(out.roast, 120), habit: cleanText(out.habit, 80), tactic: TACTICS.includes(out.tactic) ? out.tactic : 'wider_gaps', announce: cleanText(out.announce, 90),
      dares: (out.dares || []).filter((d) => menu.some((k) => k.id === d.id) && !seen.has(d.id) && seen.add(d.id)).map((d) => ({ id: d.id, n: num(d.n), line: cleanText(d.line, 60) })),
    });
  } catch (e) {
    console.error('coach', e.message);
    res.status(503).json({ error: 'busy' });
  }
}
