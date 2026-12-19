/**
 * @jest-environment node
 */
import { aiCallsToday, AI_DAILY_LIMIT, getDeviceId, parseWithAi } from '../ai';
import { aiCache } from '../../schema';
import { createTestDb, testContext } from '../../test-utils';

const items = [{ action: 'consumed', name: 'yogur', quantity: 2, unit: 'ud' }];
const okFetch = () =>
  jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ items }),
  }) as unknown as typeof fetch;
const errFetch = (status: number, body: unknown) =>
  jest
    .fn()
    .mockResolvedValue({ ok: false, status, json: async () => body }) as unknown as typeof fetch;
const base = { baseUrl: 'https://api.test', today: '2026-03-10' };

describe('parseWithAi', () => {
  it('returns items, counts the call and caches the answer', async () => {
    const db = createTestDb();
    const ctx = testContext();
    const f = okFetch();
    const first = await parseWithAi(db, 'Gasté dos yogures', { ...base, fetchImpl: f, ctx });
    expect(first).toEqual({ kind: 'ok', items, cached: false });
    expect(aiCallsToday(db, '2026-03-10')).toBe(1);
    const again = await parseWithAi(db, '  gasté DOS yogures ', { ...base, fetchImpl: f, ctx });
    expect(again).toEqual({ kind: 'ok', items, cached: true });
    expect(f).toHaveBeenCalledTimes(1);
    expect(aiCallsToday(db, '2026-03-10')).toBe(1);
  });
  it('sends a stable anonymous device id and no stock data beyond names', async () => {
    const db = createTestDb();
    const f = okFetch();
    await parseWithAi(db, 'hola', { ...base, fetchImpl: f, ctx: testContext() });
    const body = JSON.parse((f as unknown as jest.Mock).mock.calls[0][1].body);
    expect(Object.keys(body).sort()).toEqual(['deviceId', 'knownNames', 'text']);
    expect(body.deviceId).toBe(getDeviceId(db));
  });
  it('enforces the local daily quota without calling the network', async () => {
    const db = createTestDb();
    const ctx = testContext();
    const f = okFetch();
    for (let i = 0; i < AI_DAILY_LIMIT; i++)
      await parseWithAi(db, `frase ${i}`, { ...base, fetchImpl: f, ctx });
    const res = await parseWithAi(db, 'otra frase', { ...base, fetchImpl: f, ctx });
    expect(res).toEqual({ kind: 'error', reason: 'rate_limited' });
    expect(f).toHaveBeenCalledTimes(AI_DAILY_LIMIT);
    expect(
      (await parseWithAi(db, 'otra frase', { ...base, today: '2026-03-11', fetchImpl: f, ctx }))
        .kind,
    ).toBe('ok');
  });
  it.each([
    ['429', errFetch(429, { error: 'rate_limited' }), 'rate_limited'],
    ['busy', errFetch(503, { error: 'busy' }), 'busy'],
    ['unavailable', errFetch(503, { error: 'unavailable' }), 'unavailable'],
    ['bad output', errFetch(502, { error: 'bad_model_output' }), 'bad_output'],
    ['non-JSON error', errFetch(500, null), 'unavailable'],
    ['network', jest.fn().mockRejectedValue(new Error('x')) as unknown as typeof fetch, 'offline'],
  ])('maps %s to a friendly failure and does not count it', async (_n, f, reason) => {
    const db = createTestDb();
    expect(await parseWithAi(db, 'frase', { ...base, fetchImpl: f, ctx: testContext() })).toEqual({
      kind: 'error',
      reason,
    });
    expect(aiCallsToday(db, '2026-03-10')).toBe(0);
  });
  it('rejects a malformed 200 response', async () => {
    const db = createTestDb();
    const f = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ items: [{ action: 'x' }] }),
    });
    expect(
      await parseWithAi(db, 'frase', {
        ...base,
        fetchImpl: f as unknown as typeof fetch,
        ctx: testContext(),
      }),
    ).toEqual({
      kind: 'error',
      reason: 'bad_output',
    });
    expect(db.select().from(aiCache).all()).toHaveLength(0);
  });
  it('handles missing config, empty and oversized input', async () => {
    const db = createTestDb();
    expect(await parseWithAi(db, 'frase', { baseUrl: undefined, ctx: testContext() })).toEqual({
      kind: 'error',
      reason: 'not_configured',
    });
    expect(await parseWithAi(db, '  ', base)).toEqual({ kind: 'error', reason: 'empty' });
    expect(await parseWithAi(db, 'a'.repeat(501), base)).toEqual({
      kind: 'error',
      reason: 'too_long',
    });
  });
  it('does not cache empty results', async () => {
    const db = createTestDb();
    const f = jest
      .fn()
      .mockResolvedValue({ ok: true, status: 200, json: async () => ({ items: [] }) });
    const r = await parseWithAi(db, 'nada', {
      ...base,
      fetchImpl: f as unknown as typeof fetch,
      ctx: testContext(),
    });
    expect(r).toEqual({ kind: 'ok', items: [], cached: false });
    expect(db.select().from(aiCache).all()).toHaveLength(0);
  });
});
