import type { ApiErrorCode } from '../../src/lib/ai/schema';

export const MAX_BODY_BYTES = 8 * 1024;

const STATUS: Record<ApiErrorCode, number> = {
  invalid_request: 400,
  rate_limited: 429,
  busy: 503,
  bad_model_output: 502,
  unavailable: 503,
};

export function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers },
  });
}

export const fail = (code: ApiErrorCode, headers?: Record<string, string>) =>
  json({ error: code }, STATUS[code], headers);

export function clientIp(req: Request) {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

/** Reads and validates the JSON body size; returns the parsed payload or a ready 400/405 response. */
export async function readJson(
  req: Request,
): Promise<{ ok: true; payload: unknown } | { ok: false; response: Response }> {
  if (req.method !== 'POST')
    return { ok: false, response: json({ error: 'invalid_request' }, 405, { Allow: 'POST' }) };
  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES)
    return { ok: false, response: fail('invalid_request') };
  try {
    return { ok: true, payload: JSON.parse(raw) };
  } catch {
    return { ok: false, response: fail('invalid_request') };
  }
}
