// Small Gemini client: asks for JSON and keeps trying, on two models, until one answers in time.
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

// Google sometimes answers 503 and sometimes never answers at all. So a new attempt starts whenever one fails
// or takes longer than headStart, switching model each time. The first good answer wins and the rest are dropped.
export async function askJSON(prompt, schema, { headStart = 3500, deadline = 9000, tries = 7 } = {}) {
  const stop = new AbortController(), out = new Set();
  return new Promise((resolve, reject) => {
    let n = 0, busy = 0, next, last = new Error('Gemini was too slow');
    const done = (end, value) => { clearTimeout(next); clearTimeout(late); stop.abort(); end(value); }, late = setTimeout(() => done(reject, last), deadline);
    const go = () => {
      clearTimeout(next); const left = MODELS.filter((m) => !out.has(m)); if (stop.signal.aborted) return;
      if (!left.length || n >= tries) { if (!busy) done(reject, last); return; }
      const model = left[n++ % left.length]; busy++; next = setTimeout(go, headStart);
      ask(model, prompt, schema, stop.signal).then((v) => done(resolve, v), (e) => {
        busy--; if (stop.signal.aborted) return; last = e; if (e.status && e.status < 500) out.add(model); // 429 means the quota is used up, so asking again is pointless
        clearTimeout(next); next = setTimeout(go, 200 + Math.random() * 250);
      });
    };
    go();
  });
}
