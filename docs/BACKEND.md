# Backend de IA (Vercel)

Función `POST /api/parse` (`api/parse.ts`). Solo se usa cuando el parser local no entiende una frase y el usuario pulsa "Probar con IA".

## Variables de entorno (Vercel)

| Variable | Obligatoria | Descripción |
| --- | --- | --- |
| `GEMINI_API_KEY` | sí | Clave de Google AI Studio. Solo existe en Vercel, nunca en la app. |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | sí en producción | Contadores compartidos para los límites. Sin ellos, en producción la función responde `503` (falla cerrada). |
| `GLOBAL_DAILY_LIMIT` | no | Llamadas totales por día (por defecto 2000). Es el tope de gasto. |
| `IP_DAILY_LIMIT` | no | Llamadas por IP y día (por defecto 100). |

Límite por dispositivo: 30 al día (fijo). La app también lo comprueba en local.

En la app, `EXPO_PUBLIC_API_URL` apunta al despliegue (por ejemplo `https://neveraldia.vercel.app`). No es un secreto.

## Contrato

Petición: `{ "deviceId": string, "text": string (<= 500), "knownNames": string[] (<= 150) }`.
Respuesta `200`: `{ "items": [{ "action": "added|consumed|frozen|thrown", "name": string, "quantity": number, "unit": "ud|g|kg|ml|l" }] }`.
Errores: `{ "error": "invalid_request|rate_limited|busy|bad_model_output|unavailable" }` con `400/429/503/502/503`.

## Notas

- El modelo es `gemini-3.5-flash-lite`. La salida se valida con Zod; si no cumple, `502` y la app no toca el stock.
- Cualquier cosa que cambie stock pasa siempre por la pantalla de confirmación editable.
- El plan gratuito de Gemini puede usar los datos enviados para mejorar los modelos: está recogido en la política de privacidad (fase 9).
- Sin firma ni secreto en la app (todo secreto de un APK es extraíble): la protección son los límites y el tope de gasto.

## Segunda función: `POST /api/suggest`

"Sorpréndeme" en Recetas. Petición: `{ "deviceId": string, "names": string[] (1-15) }` con los nombres normalizados de lo que caduca antes. Respuesta: `{ "ideas": [{ "title", "uses": string[], "summary" }] }` (máx. 5). Mismos límites, validación y errores que `/api/parse`; la cuota diaria por dispositivo se comparte. La app guarda las ideas un día en `ai_cache`.
