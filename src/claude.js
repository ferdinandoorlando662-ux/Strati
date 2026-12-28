// Collegamento a Gemini o a Claude con la chiave della persona, salvata solo sul suo telefono.
// Si compila in ../claude.js con: npm install && npm run build
import Anthropic from '@anthropic-ai/sdk';

const n = { type: 'number' }, t = { type: 'string' };
const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const schema = (colori) => obj({
  pasti: { type: 'array', items: obj({
    giorno: { type: 'integer' },
    pasto: { type: 'string', enum: ['colazione', 'pranzo', 'cena', 'spuntino'] },
    nome: t,
    voci: { type: 'array', items: obj({ n: t, et: { type: 'boolean' }, g: n, kcal: n, p: n, c: n, f: n, fi: n, z: n, s: n, sale: n, col: { type: 'string', enum: colori } }) },
    dubbio: { anyOf: [obj({ q: t, o: { type: 'array', items: obj({ t, voce: { type: 'integer' }, g: n }) } }), { type: 'null' }] },
  }) },
  acqua_ml: n,
  errore: t,
});

const client = (apiKey) => new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 120_000 });

function codice(e) {
  if (e instanceof Anthropic.APIUserAbortError) return 'cancelled';
  if (e instanceof Anthropic.APIConnectionError) return 'offline';
  if (e instanceof Anthropic.AuthenticationError) return 'chiave';
  if (e instanceof Anthropic.RateLimitError) return 'rate_limited';
  if (e instanceof Anthropic.APIError) {
    if (e.status === 402 || /credit balance|billing/i.test(e.message)) return 'credito';
    if (e instanceof Anthropic.PermissionDeniedError || e instanceof Anthropic.NotFoundError) return 'modello';
    if (e.status === 529) return 'pieno';
  }
  return e?.code || 'altro';
}
const base64 = (blob) => new Promise((ok, no) => {
  const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(blob);
});

// --- Gemini: stesso schema, chiamato direttamente. La chiave va nell'intestazione, mai nell'indirizzo. ---
const G = 'https://generativelanguage.googleapis.com/v1beta/models/';
const RISERVA = 'gemini-3.5-flash-lite';
let lento = 0; // ultima volta in cui il modello principale è arrivato secondo
async function google(key, percorso, corpo, signal, attesa = 60_000) {
  const stop = AbortSignal.timeout(attesa);
  let r;
  try {
    r = await fetch(G + percorso, {
      method: corpo ? 'POST' : 'GET',
      headers: { 'x-goog-api-key': key, ...(corpo && { 'content-type': 'application/json' }) },
      body: corpo && JSON.stringify(corpo),
      signal: signal ? AbortSignal.any([signal, stop]) : stop,
    });
  } catch { throw { code: signal?.aborted ? 'cancelled' : stop.aborted ? 'pieno' : 'offline' }; }
  const d = await r.json().catch(() => null);
  if (r.ok) return d;
  const m = JSON.stringify(d?.error || '');
  throw { code: r.status === 401 || /API_KEY_INVALID|API key/i.test(m) ? 'chiave'
    : /location is not supported/i.test(m) ? 'paese'
    : r.status === 429 ? 'quota'
    : r.status === 403 || r.status === 404 ? 'modello'
    : r.status >= 500 ? 'pieno' : 'altro' };
}
const estrai = (testo) => { try { return JSON.parse(testo.slice(testo.indexOf('{'), testo.lastIndexOf('}') + 1)); } catch { throw { code: 'vuoto' }; } };
// ricerca su internet: niente schema, perché non sempre si combina con lo strumento di ricerca
async function cerca(key, model, prompt) {
  if (model.startsWith('gemini')) {
    const r = await google(key, model + ':generateContent', { contents: [{ role: 'user', parts: [{ text: prompt }] }], tools: [{ googleSearch: {} }],
      generationConfig: { maxOutputTokens: 16000, thinkingConfig: { thinkingLevel: 'LOW' } } });
    const c = r?.candidates?.[0], fonti = (c?.groundingMetadata?.groundingChunks || []).map((x) => x.web).filter((w) => w?.uri);
    if (c?.finishReason !== 'STOP' || !fonti.length) throw { code: 'vuoto' }; // senza pagine consultate non è una ricerca
    const d = estrai((c.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join(''));
    // l'indirizzo scritto dal modello può essere sbagliato: vale quello delle pagine davvero consultate
    for (const a of Array.isArray(d.alimenti) ? d.alimenti : []) {
      const f = fonti.find((w) => w.title && String(a.url).includes(w.title)) || (fonti.length === 1 ? fonti[0] : null);
      a.url = f?.uri; a.sito = f?.title;
    }
    return d;
  }
  try {
    const r = await client(key).beta.messages.create({ model, max_tokens: 16000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', output_config: { effort: 'low' },
      tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: 3 }], messages: [{ role: 'user', content: prompt }] });
    if (r.stop_reason !== 'end_turn') throw { code: 'vuoto' };
    return estrai(r.content.filter((b) => b.type === 'text').map((b) => b.text).join(''));
  } catch (e) { throw { code: codice(e) }; }
}
async function gemini(key, model, prompt, { images, signal, effort, schema }) {
  const parts = [{ text: prompt }];
  if (images) parts.unshift({ inlineData: { mimeType: 'image/jpeg', data: await base64(images) } });
  const corpo = { contents: [{ role: 'user', parts }], generationConfig: {
    maxOutputTokens: 16000, thinkingConfig: { thinkingLevel: effort.toUpperCase() },
    ...(schema && { responseMimeType: 'application/json', responseJsonSchema: schema }),
  } };
  const t0 = Date.now();
  const prova = async (m, stop) => {
    const r = await google(key, m + ':generateContent', corpo, signal ? AbortSignal.any([signal, stop]) : stop);
    const c = r?.candidates?.[0];
    if (c?.finishReason !== 'STOP') throw { code: 'altro' };
    const testo = (c.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('');
    if (!schema) return testo;
    try { return JSON.parse(testo); } catch { throw { code: 'altro' }; }
  };
  // Se il modello principale tarda, si interroga anche quello di riserva: vale la prima risposta buona.
  return new Promise((si, no) => {
    const A = new AbortController(), B = new AbortController();
    let errA, errB, partita = false, finito = false, timer;
    const chiudi = (f, v) => { if (finito) return; finito = true; clearTimeout(timer); A.abort(); B.abort(); f(v); };
    const vince = (riserva) => (v) => {
      if (finito) return;
      if (riserva) lento = Date.now(); else lento = 0;
      window.Strati.tempo = { s: Math.round((Date.now() - t0) / 1000), riserva };
      chiudi(si, v);
    };
    const riserva = () => {
      if (partita || finito || model === RISERVA) return;
      partita = true;
      prova(RISERVA, B.signal).then(vince(true), (e) => { errB = e; if (errA) chiudi(no, errA); });
    };
    prova(model, A.signal).then(vince(false), (e) => {
      errA = e;
      if (!['quota', 'pieno', 'modello', 'altro'].includes(e.code) || model === RISERVA || errB) return chiudi(no, e);
      riserva();
    });
    if (Date.now() - lento < 600_000) riserva(); else timer = setTimeout(riserva, 6_000);
  });
}

window.Strati = {
  cerca,
  async prova(key, model) {
    if (model.startsWith('gemini')) {
      // una richiesta vera e minima: scopre subito anche blocchi per paese o modello
      try { await gemini(key, model, 'Rispondi solo: ok', { effort: 'low' }); }
      catch (e) { if (e.code !== 'quota') throw e; }
      return;
    }
    try { await client(key).models.retrieve(model); } catch (e) { throw { code: codice(e) }; }
  },
  stima: (key, model, prompt, { images, signal, colori }) => chiedi(key, model, prompt, { images, signal, effort: 'medium', schema: schema(colori) }),
  consigli: (key, model, prompt) => chiedi(key, model, prompt, { effort: 'low', schema: obj({ bene: t, consigli: { type: 'array', items: obj({ titolo: t, testo: t }) } }) }),
};

async function chiedi(key, model, prompt, { images, signal, effort, schema }) {
    if (model.startsWith('gemini')) return gemini(key, model, prompt, { images, signal, effort, schema });
    try {
      const content = [{ type: 'text', text: prompt }];
      if (images) content.unshift({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: await base64(images) } });
      const r = await client(key).beta.messages.create({
        model,
        max_tokens: 16000,
        // se il modello rifiuta per errore una richiesta innocua, risponde quello di riserva
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort, format: { type: 'json_schema', schema } },
        messages: [{ role: 'user', content }],
      }, { signal });
      if (r.stop_reason !== 'end_turn') throw { code: 'altro' };
      return JSON.parse(r.content.filter((b) => b.type === 'text').map((b) => b.text).join(''));
    } catch (e) { throw { code: codice(e) }; }
}
