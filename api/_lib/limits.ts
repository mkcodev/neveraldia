/** Counter store used for rate limiting. `incr` returns the new count for the key. */
export interface CounterStore {
  incr(key: string, ttlSeconds: number): Promise<number>;
}

/** Process-local store: fine for tests and local dev, NOT a real limit on serverless. */
export class MemoryStore implements CounterStore {
  private data = new Map<string, { count: number; expires: number }>();
  constructor(private now: () => number = Date.now) {}

  async incr(key: string, ttlSeconds: number): Promise<number> {
    const t = this.now();
    const hit = this.data.get(key);
    if (!hit || hit.expires <= t) {
      this.data.set(key, { count: 1, expires: t + ttlSeconds * 1000 });
      return 1;
    }
    hit.count += 1;
    return hit.count;
  }
}

/** Upstash Redis over REST (works from serverless without sockets). */
export class UpstashStore implements CounterStore {
  constructor(
    private url: string,
    private token: string,
    private fetchImpl: typeof fetch = fetch,
  ) {}

  async incr(key: string, ttlSeconds: number): Promise<number> {
    const res = await this.fetchImpl(`${this.url}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify([
        ['INCR', key],
        ['EXPIRE', key, ttlSeconds, 'NX'],
      ]),
    });
    if (!res.ok) throw new Error(`store ${res.status}`);
    const body = (await res.json()) as { result?: unknown }[];
    const count = body[0]?.result;
    if (typeof count !== 'number') throw new Error('store bad response');
    return count;
  }
}

export type Limits = { perDevice: number; perIp: number; global: number };
export const DEFAULT_LIMITS: Limits = { perDevice: 30, perIp: 100, global: 2000 };

export type LimitVerdict = { ok: true } | { ok: false; scope: 'device' | 'ip' | 'global' };

const DAY_SECONDS = 24 * 60 * 60;

/** Counts one call against the device, IP and global daily budgets. Throws if the store fails. */
export async function checkLimits(
  store: CounterStore,
  ids: { deviceId: string; ip: string },
  limits: Limits,
  now: Date,
): Promise<LimitVerdict> {
  const day = now.toISOString().slice(0, 10);
  // Narrowest scope first, so a blocked device or IP never burns the shared global budget.
  const device = await store.incr(`d:${day}:${ids.deviceId}`, DAY_SECONDS);
  if (device > limits.perDevice) return { ok: false, scope: 'device' };
  const ip = await store.incr(`ip:${day}:${ids.ip}`, DAY_SECONDS);
  if (ip > limits.perIp) return { ok: false, scope: 'ip' };
  const global = await store.incr(`g:${day}`, DAY_SECONDS);
  if (global > limits.global) return { ok: false, scope: 'global' };
  return { ok: true };
}
