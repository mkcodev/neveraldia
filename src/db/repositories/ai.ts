import { and, eq, gt } from 'drizzle-orm';

import { requestAiParse, type AiFailure } from '@/lib/ai/client';
import { MAX_KNOWN_NAMES, MAX_TEXT_LENGTH, parseResponseSchema } from '@/lib/ai/schema';
import { sha256 } from '@/lib/ai/sha256';
import { toDateString } from '@/lib/dates';
import { normalizeName } from '@/lib/normalize';
import { aiCache } from '../schema';
import type { AppDb } from '../types';
import { defaultContext, type RepoContext } from './context';
import { getSetting, setSetting } from './settings';
import { searchProducts } from './products';
import type { QuickItem } from './quick';

export const AI_DAILY_LIMIT = 30;
export const AI_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const DEVICE_KEY = 'device_id';

export type AiParseOutcome =
  | { kind: 'ok'; items: QuickItem[]; cached: boolean }
  | { kind: 'error'; reason: AiFailure | 'empty' | 'too_long' };

/** Anonymous id for the per-device daily limit; created on first use. */
export function getDeviceId(db: AppDb, ctx: RepoContext = defaultContext): string {
  const existing = getSetting(db, DEVICE_KEY);
  if (existing) return existing;
  const id = ctx.uuid();
  setSetting(db, DEVICE_KEY, id, ctx);
  return id;
}

const usageKey = (day: string) => `ai_calls:${day}`;

export function aiCallsToday(db: AppDb, today: string): number {
  const n = Number(getSetting(db, usageKey(today)));
  return Number.isInteger(n) && n > 0 ? n : 0;
}

/**
 * Asks the AI to parse a sentence the local parser could not. Order: cache, local daily quota,
 * network. Never changes stock: it only returns suggested items for the confirmation screen.
 */
export async function parseWithAi(
  db: AppDb,
  text: string,
  opts: {
    baseUrl: string | undefined;
    fetchImpl?: typeof fetch;
    ctx?: RepoContext;
    today?: string;
  },
): Promise<AiParseOutcome> {
  const ctx = opts.ctx ?? defaultContext;
  const today = opts.today ?? toDateString(new Date(ctx.now()));
  const clean = text.trim();
  if (!clean) return { kind: 'error', reason: 'empty' };
  if (clean.length > MAX_TEXT_LENGTH) return { kind: 'error', reason: 'too_long' };

  const inputHash = sha256(`parse:${normalizeName(clean)}`);
  const hit = db
    .select()
    .from(aiCache)
    .where(and(eq(aiCache.inputHash, inputHash), gt(aiCache.expiresAt, ctx.now())))
    .get();
  if (hit) {
    try {
      const cached = parseResponseSchema.parse(JSON.parse(hit.response));
      return { kind: 'ok', items: cached.items, cached: true };
    } catch {
      // Corrupt cache row: fall through and ask again.
    }
  }

  if (aiCallsToday(db, today) >= AI_DAILY_LIMIT) return { kind: 'error', reason: 'rate_limited' };

  const knownNames = searchProducts(db, '', MAX_KNOWN_NAMES).map((p) => p.normalizedName);
  const result = await requestAiParse(
    { baseUrl: opts.baseUrl, deviceId: getDeviceId(db, ctx), text: clean, knownNames },
    opts.fetchImpl,
  );
  if (result.kind === 'error') return result;

  const now = ctx.now();
  setSetting(db, usageKey(today), String(aiCallsToday(db, today) + 1), ctx);
  if (result.data.items.length > 0) {
    db.insert(aiCache)
      .values({
        id: ctx.uuid(),
        inputHash,
        kind: 'parse',
        response: JSON.stringify(result.data),
        createdAt: now,
        expiresAt: now + AI_CACHE_TTL_MS,
      })
      .onConflictDoUpdate({
        target: aiCache.inputHash,
        set: {
          response: JSON.stringify(result.data),
          createdAt: now,
          expiresAt: now + AI_CACHE_TTL_MS,
        },
      })
      .run();
  }
  return { kind: 'ok', items: result.data.items, cached: false };
}
