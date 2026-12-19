/**
 * @jest-environment node
 */
import { GeminiError, type GeminiCall } from '../gemini';
import { checkLimits, MemoryStore, UpstashStore } from '../limits';
import { handleParse, type ParseDeps } from '../parse-handler';
import { handleSuggest } from '../suggest-handler';

const NOW = new Date('2026-03-10T10:00:00Z');
const goodOutput = JSON.stringify({
  items: [{ action: 'consumed', name: 'yogur', quantity: 2, unit: 'ud' }],
});

function deps(overrides: Partial<ParseDeps> = {}, gemini?: GeminiCall): ParseDeps {
  return {
    gemini: gemini ?? (jest.fn().mockResolvedValue(goodOutput) as unknown as GeminiCall),
    store: new MemoryStore(() => NOW.getTime()),
    limits: { perDevice: 3, perIp: 10, global: 100 },
    now: () => NOW,
    ...overrides,
  };
}

const post = (body: unknown, headers: Record<string, string> = {}, method = 'POST') =>
  new Request('https://x.test/api/parse', {
    method,
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '1.2.3.4', ...headers },
    body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
  });
const valid = { deviceId: 'device-12345', text: 'gasté 2 yogures', knownNames: ['yogur'] };

describe('handleParse', () => {
  it('returns validated items', async () => {
    const res = await handleParse(post(valid), deps());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      items: [{ action: 'consumed', name: 'yogur', quantity: 2, unit: 'ud' }],
    });
  });
  it('sends only the text and known names to the model', async () => {
    const gemini = jest.fn().mockResolvedValue(goodOutput);
    await handleParse(
      post({ ...valid, extra: 'secret' }),
      deps({}, gemini as unknown as GeminiCall),
    );
    const { user } = gemini.mock.calls[0][0];
    expect(JSON.parse(user)).toEqual({ text: 'gasté 2 yogures', knownNames: ['yogur'] });
  });
  it.each([
    ['not json', 'nope'],
    ['empty text', { ...valid, text: '  ' }],
    ['short device id', { ...valid, deviceId: 'x' }],
    ['too long text', { ...valid, text: 'a'.repeat(501) }],
    ['huge body', { ...valid, knownNames: ['a'.repeat(9000)] }],
  ])('rejects %s with 400 and never calls the model', async (_n, body) => {
    const gemini = jest.fn();
    const res = await handleParse(post(body), deps({}, gemini as unknown as GeminiCall));
    expect(res.status).toBe(400);
    expect(gemini).not.toHaveBeenCalled();
  });
  it('rejects other methods', async () => {
    expect((await handleParse(post(valid, {}, 'GET'), deps())).status).toBe(405);
  });
  it('limits each device to its daily quota', async () => {
    const d = deps();
    for (let i = 0; i < 3; i++) expect((await handleParse(post(valid), d)).status).toBe(200);
    const res = await handleParse(post(valid), d);
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: 'rate_limited' });
  });
  it('limits per IP and globally', async () => {
    const d = deps({ limits: { perDevice: 99, perIp: 2, global: 3 } });
    const ids = (n: number) => ({ ...valid, deviceId: `device-${n}0000` });
    expect((await handleParse(post(ids(1)), d)).status).toBe(200);
    expect((await handleParse(post(ids(2)), d)).status).toBe(200);
    expect((await handleParse(post(ids(3)), d)).status).toBe(429);
    expect((await handleParse(post(ids(4), { 'x-forwarded-for': '9.9.9.9' }), d)).status).toBe(200);
    expect((await handleParse(post(ids(5), { 'x-forwarded-for': '8.8.8.8' }), d)).status).toBe(429);
  });
  it('fails closed when the limiter store is down', async () => {
    const store = { incr: jest.fn().mockRejectedValue(new Error('down')) };
    const gemini = jest.fn();
    const res = await handleParse(post(valid), deps({ store }, gemini as unknown as GeminiCall));
    expect(res.status).toBe(503);
    expect(gemini).not.toHaveBeenCalled();
  });
  it('maps Gemini 429 to busy and other failures to unavailable', async () => {
    const busy = jest.fn().mockRejectedValue(new GeminiError('rate_limit'));
    expect(
      await (await handleParse(post(valid), deps({}, busy as unknown as GeminiCall))).json(),
    ).toEqual({ error: 'busy' });
    const timeout = jest.fn().mockRejectedValue(new GeminiError('timeout'));
    const res = await handleParse(post(valid), deps({}, timeout as unknown as GeminiCall));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'unavailable' });
  });
  it.each([
    ['invalid JSON', 'not json'],
    [
      'wrong shape',
      JSON.stringify({ items: [{ action: 'eat', name: 'x', quantity: 1, unit: 'ud' }] }),
    ],
    [
      'negative quantity',
      JSON.stringify({ items: [{ action: 'added', name: 'x', quantity: -1, unit: 'ud' }] }),
    ],
  ])('rejects %s from the model with 502', async (_n, output) => {
    const gemini = jest.fn().mockResolvedValue(output);
    const res = await handleParse(post(valid), deps({}, gemini as unknown as GeminiCall));
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'bad_model_output' });
  });
});

describe('stores', () => {
  it('memory store counts and expires', async () => {
    let t = 0;
    const s = new MemoryStore(() => t);
    expect(await s.incr('k', 10)).toBe(1);
    expect(await s.incr('k', 10)).toBe(2);
    t = 11_000;
    expect(await s.incr('k', 10)).toBe(1);
  });
  it('upstash store reads the INCR result and fails on errors', async () => {
    const ok = jest
      .fn()
      .mockResolvedValue({ ok: true, json: async () => [{ result: 4 }, { result: 1 }] });
    expect(
      await new UpstashStore('https://u', 't', ok as unknown as typeof fetch).incr('k', 60),
    ).toBe(4);
    const bad = jest.fn().mockResolvedValue({ ok: false, status: 500 });
    await expect(
      new UpstashStore('https://u', 't', bad as unknown as typeof fetch).incr('k', 60),
    ).rejects.toThrow();
  });
  it('checkLimits names the exhausted scope', async () => {
    const s = new MemoryStore();
    const limits = { perDevice: 1, perIp: 5, global: 5 };
    expect(await checkLimits(s, { deviceId: 'a', ip: 'i' }, limits, NOW)).toEqual({ ok: true });
    expect(await checkLimits(s, { deviceId: 'a', ip: 'i' }, limits, NOW)).toEqual({
      ok: false,
      scope: 'device',
    });
  });
});

describe('handleSuggest', () => {
  const body = { deviceId: 'device-12345', names: ['leche', 'huevos'] };
  const output = JSON.stringify({
    ideas: [{ title: 'Tortilla', uses: ['huevos'], summary: 'Una tortilla rápida.' }],
  });
  const { handleSuggest } = jest.requireActual(
    '../suggest-handler',
  ) as typeof import('../suggest-handler');

  it('returns validated ideas and sends only the names', async () => {
    const gemini = jest.fn().mockResolvedValue(output);
    const res = await handleSuggest(post(body), deps({}, gemini as unknown as GeminiCall));
    expect(res.status).toBe(200);
    expect((await res.json()).ideas).toHaveLength(1);
    expect(JSON.parse(gemini.mock.calls[0][0].user)).toEqual({ names: ['leche', 'huevos'] });
  });
  it.each([
    ['no names', { ...body, names: [] }],
    ['too many names', { ...body, names: Array.from({ length: 16 }, (_, i) => `n${i}`) }],
    ['short device id', { ...body, deviceId: 'x' }],
  ])('rejects %s', async (_n, b) => {
    expect((await handleSuggest(post(b), deps())).status).toBe(400);
  });
  it('shares the per-device quota and rejects invalid model output', async () => {
    const d = deps({}, jest.fn().mockResolvedValue(output) as unknown as GeminiCall);
    for (let i = 0; i < 3; i++) await handleSuggest(post(body), d);
    expect((await handleSuggest(post(body), d)).status).toBe(429);
    const bad = jest.fn().mockResolvedValue(JSON.stringify({ ideas: [{ title: '' }] }));
    expect((await handleSuggest(post(body), deps({}, bad as unknown as GeminiCall))).status).toBe(
      502,
    );
  });
});
