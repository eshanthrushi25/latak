import { buildRoute, plainRoute } from './route.js';
import { loadRoute, saveRoute } from './store.js';
import { today } from './clean.js';

const DAILY = [
  'Ameerpet to Gachibowli for a 9 AM class', 'Dilsukhnagar to Hitec City for a first day at work', 'Secunderabad station to Charminar for biryani before it runs out',
  'Kukatpally to Banjara Hills for an interview', 'LB Nagar to Tank Bund because a friend said five minutes', 'Mehdipatnam to Shamshabad airport, flight in two hours', 'Uppal to Jubilee Hills for a wedding lunch',
];
// The city everyone shares today. The first visitor of the day has it built.
export async function dailyRoute() {
  const code = today(), kept = await loadRoute(code); if (kept) return kept;
  const trip = DAILY[Math.floor((Date.now() + 5.5 * 3600e3) / 864e5) % DAILY.length], route = await buildRoute(trip).catch(() => null);
  if (!route) return plainRoute(trip); // not saved, so the next visitor can still get the real one
  return (await saveRoute(code, route)) ? route : (await loadRoute(code)) || route; // if two people arrive at once, the first save wins
}
// What a browser needs to join a live party. This key is made to be public.
export function liveKeys() { const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_PUBLISHABLE_KEY; return url && key ? { url: new URL(url.trim()).origin, key: key.trim() } : null; }
