import { FALLBACK } from './routes.js';

const cleanText = (s, n) => String(s || '').replace(/[<>{}\\`]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
// When the AI or the connection is down the player still gets a city: their own start, end and excuse, around prepared jokes.
const VIA = [['Railway Gate', 'Vegetable Market', 'Flyover, Again'], ['Bus Stand', 'Dug Up Road', 'Wrong U-Turn'], ['Fish Market', 'Broken Signal', 'Under the Metro']];
const cap = (s, n) => { let t = cleanText(s, 140); while (t.length > n && t.includes(' ')) t = t.slice(0, t.lastIndexOf(' ')); t = t.slice(0, n); return t.charAt(0).toUpperCase() + t.slice(1); };
export function plainRoute(trip) {
  const text = cleanText(trip, 140), [way, ...why] = text.split(/,| because | for (?=an? |my )/i), [a, b] = way.replace(/^from /i, '').split(/ to /i), seed = Math.floor(Math.random() * 1e9), from = cap(b ? a : 'Home', 16), to = cap(b || a, 16), any = (o) => Object.fromEntries(Object.keys(o).map((k) => [k, Math.floor(Math.random() * 6)])), v = VIA[seed % 3], f = FALLBACK.stops;
  const chaos = any(FALLBACK.chaos); chaos.chai = Math.max(2, chaos.chai); chaos.crackers = Math.max(1, chaos.crackers);
  return { ...FALLBACK, ai: false, title: `${cap(from, 13)} to ${cap(to, 13)}`, destination: to, excuse: cap(why.join(',').trim() || 'The alarm rang. I negotiated.', 32), stops: [from, ...v, to].map((name, i) => ({ ...f[(i + (i && i < 4 ? seed % 2 : 0)) % 5], name })), chaos, roasts: FALLBACK.roasts, seed };
}
