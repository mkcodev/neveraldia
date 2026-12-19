export const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
const TIMEOUT_MS = 8000;

export class GeminiError extends Error {
  constructor(readonly kind: 'rate_limit' | 'timeout' | 'http' | 'empty') {
    super(kind);
  }
}

/** Sends one prompt and returns the raw JSON text the model produced. */
export type GeminiCall = (input: {
  system: string;
  user: string;
  schema: object;
}) => Promise<string>;

export function createGemini(apiKey: string, fetchImpl: typeof fetch = fetch): GeminiCall {
  return async ({ system, user, schema }) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetchImpl(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: user }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: schema,
            temperature: 0,
            maxOutputTokens: 800,
          },
        }),
        signal: controller.signal,
      });
      if (res.status === 429) throw new GeminiError('rate_limit');
      if (!res.ok) throw new GeminiError('http');
      const body = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const text = body.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new GeminiError('empty');
      return text;
    } catch (e) {
      if (e instanceof GeminiError) throw e;
      if (e instanceof Error && e.name === 'AbortError') throw new GeminiError('timeout');
      throw new GeminiError('http');
    } finally {
      clearTimeout(timer);
    }
  };
}
