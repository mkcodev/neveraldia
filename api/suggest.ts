import { createGemini } from './_lib/gemini';
import { DEFAULT_LIMITS, MemoryStore, UpstashStore, type CounterStore } from './_lib/limits';
import { handleSuggest } from './_lib/suggest-handler';

// Module-level store so warm instances share the fallback counters (dev only).
const memoryStore = new MemoryStore();

function store(): CounterStore | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return new UpstashStore(url, token);
  // Without a shared store the limits are not real: only allow it outside production.
  return process.env.VERCEL_ENV === 'production' ? null : memoryStore;
}

const num = (value: string | undefined, fallback: number) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export async function POST(request: Request): Promise<Response> {
  const apiKey = process.env.GEMINI_API_KEY;
  const counters = store();
  if (!apiKey || !counters) {
    return new Response(JSON.stringify({ error: 'unavailable' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  return handleSuggest(request, {
    gemini: createGemini(apiKey),
    store: counters,
    limits: {
      perDevice: DEFAULT_LIMITS.perDevice,
      perIp: num(process.env.IP_DAILY_LIMIT, DEFAULT_LIMITS.perIp),
      global: num(process.env.GLOBAL_DAILY_LIMIT, DEFAULT_LIMITS.global),
    },
    now: () => new Date(),
  });
}
