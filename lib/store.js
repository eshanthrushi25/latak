// Rooms live in a private Supabase Storage bucket. A route and a ghost are files.
// A run or a trap is an empty file whose name holds the data, so one listing returns them all.
const BUCKET = 'latak';
const base = () => `${new URL(process.env.SUPABASE_URL.trim()).origin}/storage/v1`; // works even if the pasted address has a path on the end
const auth = () => ({ apikey: process.env.SUPABASE_SECRET_KEY.trim(), authorization: `Bearer ${process.env.SUPABASE_SECRET_KEY.trim()}` });

export async function ensureBucket() {
  await fetch(`${base()}/bucket`, { method: 'POST', headers: { ...auth(), 'content-type': 'application/json' }, body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false }) });
}

async function put(path, body, type, replace = false) {
  const send = () => fetch(`${base()}/object/${BUCKET}/${path}`, { method: 'POST', headers: { ...auth(), 'content-type': type, 'x-upsert': String(replace) }, body });
  let res = await send();
  if (!res.ok && (await res.clone().text()).includes('ucket')) { await ensureBucket(); res = await send(); }
  return res.ok;
}
const get = (path) => fetch(`${base()}/object/${BUCKET}/${path}`, { headers: auth() });

const pack = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const unpack = (s) => JSON.parse(Buffer.from(s, 'base64url').toString());
async function list(prefix, limit) {
  const res = await fetch(`${base()}/object/list/${BUCKET}`, {
    method: 'POST',
    headers: { ...auth(), 'content-type': 'application/json' },
    body: JSON.stringify({ prefix, limit, sortBy: { column: 'name', order: 'desc' } }),
  });
  if (!res.ok) return [];
  return (await res.json()).flatMap((file) => { try { return [unpack(file.name.split('.').at(-1))]; } catch { return []; } });
}

export const saveRoute = (code, route) => put(`routes/${code}.json`, JSON.stringify(route), 'application/json');
export async function loadRoute(code) { const res = await get(`routes/${code}.json`); return res.ok ? res.json() : null; }

export const saveRun = (code, run) => put(`runs2/${code}/${String(run.s).padStart(8, '0')}.${Date.now().toString(36)}.${pack(run)}`, '1', 'text/plain');
export async function loadRuns(code) {
  const best = new Map();
  for (const run of await list(`runs2/${code}`, 300)) if (!best.has(run.id)) best.set(run.id, run);
  return [...best.values()].slice(0, 25);
}

export const saveGhost = (code, id, path) => put(`ghosts/${code}/${id}.txt`, path, 'text/plain', true);
export async function loadGhost(code, id) { const res = await get(`ghosts/${code}/${id}.txt`); return res.ok ? res.text() : null; }

export const saveTrap = (code, trap) => put(`traps/${code}/${Date.now().toString(36)}.${pack(trap)}`, '1', 'text/plain');
export async function loadTraps(code) {
  const kept = [];
  for (const t of await list(`traps/${code}`, 60)) if (kept.length < 10 && kept.every((k) => Math.abs(k.m - t.m) > 25)) kept.push(t);
  return kept;
}
