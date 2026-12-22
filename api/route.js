import { buildRoute, plainRoute } from '../lib/route.js';
import { dailyRoute, liveKeys } from '../lib/daily.js';
import { saveRoute } from '../lib/store.js';
import { cleanText, newCode } from '../lib/clean.js';

// POST { trip } builds a city from a typed commute. POST { host: true } opens a party on today's city.
export const config = { maxDuration: 20 };
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });
  const host = req.body?.host === true, trip = cleanText(req.body?.trip, 140);
  if (!host && trip.length < 4) return res.status(400).json({ error: 'Tell us where you are going first.' });
  try {
    const route = host ? await dailyRoute() : await buildRoute(trip).catch((e) => { console.error('route', e.message, e.errors?.map((x) => x.message)); return plainRoute(trip); });
    const code = newCode(), saved = await saveRoute(code, route);
    res.status(200).json({ code: saved ? code : null, route, live: liveKeys() });
  } catch (e) {
    console.error('route', e.message);
    res.status(503).json({ error: 'That city fell down. Try again in a moment.' });
  }
}
