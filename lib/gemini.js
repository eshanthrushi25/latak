// Small Gemini client: asks for JSON, races a second model if the first is slow or fails, and retries when Google is busy.
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

async function ask(model, prompt, schema, signal) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    signal,
    headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 1.1,
        responseMimeType: 'application/json',
        responseSchema: schema,
        thinkingConfig: { thinkingLevel: 'minimal' },
      },
    }),
  });
  if (!res.ok) throw Object.assign(new Error(`${model} answered ${res.status}`), { status: res.status });
  const data = await res.json();
  const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
  return JSON.parse(text);
}

const nap = (ms) => new Promise((r) => setTimeout(r, ms));

export async function askJSON(prompt, schema, { headStart = 3500, deadline = 9000 } = {}) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), deadline);
  let wake; const firstFailed = new Promise((r) => { wake = r; });
  const run = async (model, tries = 4) => {
    for (let n = 1; ; n++) {
      try { return await ask(model, prompt, schema, stop.signal); } catch (e) {
        wake(); // 503 means busy, so ask again. 429 means the quota is used up, so do not.
        if (stop.signal.aborted || n >= tries || (e.status && e.status < 500)) throw e;
        await nap(400 * n + Math.random() * 300);
      }
    }
  };
  const second = Promise.race([nap(headStart), firstFailed]).then(() => { if (stop.signal.aborted) throw new Error('done'); return run(MODELS[1]); });
  try { return await Promise.any([run(MODELS[0]), second]); } finally { clearTimeout(timer); stop.abort(); }
}
