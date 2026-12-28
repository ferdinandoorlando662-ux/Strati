// Collegamento a Claude con la chiave della persona, salvata solo sul suo telefono.
// Si compila in ../claude.js con: npm install && npm run build
import Anthropic from '@anthropic-ai/sdk';

const n = { type: 'number' }, t = { type: 'string' };
const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const schema = (colori) => obj({
  pasti: { type: 'array', items: obj({
    giorno: { type: 'integer' },
    pasto: { type: 'string', enum: ['colazione', 'pranzo', 'cena', 'spuntino'] },
    nome: t,
    voci: { type: 'array', items: obj({ n: t, g: n, kcal: n, p: n, c: n, f: n, fi: n, z: n, s: n, sale: n, col: { type: 'string', enum: colori } }) },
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

window.Strati = {
  async prova(key, model) {
    try { await client(key).models.retrieve(model); } catch (e) { throw { code: codice(e) }; }
  },
  stima: (key, model, prompt, { images, signal, colori }) => chiedi(key, model, prompt, { images, signal, effort: 'medium', schema: schema(colori) }),
  consigli: (key, model, prompt) => chiedi(key, model, prompt, { effort: 'low', schema: obj({ bene: t, consigli: { type: 'array', items: obj({ titolo: t, testo: t }) } }) }),
};

async function chiedi(key, model, prompt, { images, signal, effort, schema }) {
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
