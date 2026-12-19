import { apiErrorSchema, parseResponseSchema, type ParseResponse } from './schema';

export type AiFailure =
  'not_configured' | 'offline' | 'rate_limited' | 'busy' | 'bad_output' | 'unavailable';
export type AiResult = { kind: 'ok'; data: ParseResponse } | { kind: 'error'; reason: AiFailure };

const TIMEOUT_MS = 12000;

/** Calls the serverless parse function. Never throws: every failure is a typed result. */
export async function requestAiParse(
  input: { baseUrl: string | undefined; deviceId: string; text: string; knownNames: string[] },
  fetchImpl: typeof fetch = fetch,
): Promise<AiResult> {
  if (!input.baseUrl) return { kind: 'error', reason: 'not_configured' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetchImpl(`${input.baseUrl.replace(/\/$/, '')}/api/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId: input.deviceId,
        text: input.text,
        knownNames: input.knownNames,
      }),
      signal: controller.signal,
    });
    const body: unknown = await res.json().catch(() => null);
    if (res.ok) {
      const parsed = parseResponseSchema.safeParse(body);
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
