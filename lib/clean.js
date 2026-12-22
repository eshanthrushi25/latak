import { createHash } from 'node:crypto';
const BLOCKED = /(fuck|shit|cunt|nigg|fag|rape|chut|madar|bhench|behench|lund|gand|randi|molest)/i;
export const cleanName = (s) => {
  const name = String(s || '').replace(/[^\p{L}\p{N} ]/gu, '').trim().slice(0, 10);
  return !name || BLOCKED.test(name) ? 'Someone' : name;
};
export const cleanText = (s, n) => String(s || '').replace(/[<>{}\\`]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
// Keeps whole words. A joke chopped in the middle of a word looks broken.
export const fitText = (s, n) => { const t = cleanText(s, 400); if (t.length <= n) return t; const cut = t.slice(0, n + 1); return cut.slice(0, Math.max(cut.lastIndexOf(' '), 1)).replace(/[\s,:;.\-]+$/, ''); };
export const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 9);
export const today = () => 'D' + new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10).replaceAll('-', '');
export const newCode = () => { const c = Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.floor(Math.random() * 23)]).join(''); return BLOCKED.test(c) ? newCode() : c; };
// Players keep a secret id. Everyone else only ever sees this public one.
export const publicId = (secret) => createHash('sha256').update(String(secret || '')).digest('hex').slice(0, 10);
