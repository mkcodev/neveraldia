import type { z } from 'zod';

import {
  apiErrorSchema,
  parseResponseSchema,
  suggestResponseSchema,
  type ParseResponse,
  type SuggestResponse,
} from './schema';

export type AiFailure =
  'not_configured' | 'offline' | 'rate_limited' | 'busy' | 'bad_output' | 'unavailable';
export type AiResult<T> = { kind: 'ok'; data: T } | { kind: 'error'; reason: AiFailure };

const TIMEOUT_MS = 12000;

/** POSTs JSON to the serverless API. Never throws: every failure is a typed result. */
async function postJson<S extends z.ZodType>(
  baseUrl: string | undefined,
  path: string,
  payload: unknown,
  schema: S,
  fetchImpl: typeof fetch,
): Promise<AiResult<z.infer<S>>> {
  if (!baseUrl) return { kind: 'error', reason: 'not_configured' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetchImpl(`${baseUrl.replace(/\/$/, '')}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const body: unknown = await res.json().catch(() => null);
    if (res.ok) {
      const parsed = schema.safeParse(body);
      return parsed.success
        ? { kind: 'ok', data: parsed.data }
        : { kind: 'error', reason: 'bad_output' };
    }
    const err = apiErrorSchema.safeParse(body);
    if (res.status === 429) return { kind: 'error', reason: 'rate_limited' };
    if (err.success && err.data.error === 'busy') return { kind: 'error', reason: 'busy' };
    if (err.success && err.data.error === 'bad_model_output')
      return { kind: 'error', reason: 'bad_output' };
    return { kind: 'error', reason: 'unavailable' };
  } catch {
    return { kind: 'error', reason: 'offline' };
  } finally {
    clearTimeout(timer);
  }
}

export function requestAiParse(
  input: { baseUrl: string | undefined; deviceId: string; text: string; knownNames: string[] },
  fetchImpl: typeof fetch = fetch,
): Promise<AiResult<ParseResponse>> {
  const { baseUrl, ...payload } = input;
  return postJson(baseUrl, '/api/parse', payload, parseResponseSchema, fetchImpl);
}

export function requestAiSuggest(
  input: { baseUrl: string | undefined; deviceId: string; names: string[] },
  fetchImpl: typeof fetch = fetch,
): Promise<AiResult<SuggestResponse>> {
  const { baseUrl, ...payload } = input;
  return postJson(baseUrl, '/api/suggest', payload, suggestResponseSchema, fetchImpl);
}
