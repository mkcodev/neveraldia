# Neveraldia

App móvil (Android primero) para controlar nevera, congelador y despensa: stock, caducidades, lista de la compra y recetas. Plan completo en `PLAN.md`; seguirlo fase a fase.

## Stack
- Expo SDK 58 + React Native 0.88 + TypeScript estricto, Expo Router.
- Datos locales: `expo-sqlite` + Drizzle ORM (`0.45.x`) con migraciones. Funciona sin internet.
- Validación: Zod. Notificaciones: `expo-notifications`. Escáner: `expo-camera` + OpenFoodFacts.
- IA: `gemini-3.5-flash-lite` solo desde función serverless en Vercel (`api/`). Nunca claves en la app.
- Tests: Jest (`jest-expo`); los de BD usan `better-sqlite3` en memoria con las migraciones reales. Builds: EAS Build, solo Android. Sin login en el MVP.

## Estructura
- `src/app/` rutas (Expo Router, `NativeTabs`): `index` (Inventario), `shopping`, `recipes`, `settings`.
- `src/lib/` lógica pura y testeada (parser, normalización, caducidades, stock mínimo, recetas, compra inversa).
- `src/db/` esquema Drizzle (`schema.ts`), enums, cliente, repositorios. `drizzle/` migraciones generadas (no editar las aplicadas).
- `src/i18n/es.ts` textos de la UI. `src/theme/` claro y oscuro.
- `src/data/` recetas JSON y diccionarios. `api/` funciones Vercel. `docs/` flujo y privacidad.

## Comandos
- `npx expo start` (dev build en móvil Android físico)
- `npm run lint` · `npm run typecheck` · `npm test`
- `npm run db:generate` (tras cambiar el esquema; regenera `drizzle/migrations.js`)
- `npm run format` (Prettier)
- `npm run validate:recipes` (desde la fase 6)
- `eas build --profile development|preview|production --platform android`

## Reglas fijas
- Fases pequeñas. Cada fase termina con la app arrancando, lint+typecheck+tests en verde y un commit. Resumen de máx. 10 líneas, sin pegar archivos enteros.
- Plan breve antes de fases grandes; en las pequeñas, directo.
- Lógica en `src/lib`, separada de la UI, con tests Jest.
- Stock por lotes (FEFO). Al editar el esquema: nueva migración, nunca editar las ya aplicadas.
- Nada de dependencias innecesarias; preguntar antes de añadir una grande.
- Secretos solo en variables de entorno; nunca en el repo. `.env.example` sin valores.
- UI en español centralizada en `src/i18n`; código y nombres en inglés.
- Accesibilidad: contraste, objetivos táctiles ≥ 44 px, lectores de pantalla, no depender solo del color. Modo oscuro, estados vacíos y de error.
- IA: solo cuando el código no puede; prompts mínimos (nombres normalizados); salida JSON validada con Zod; si falla, error amable y no tocar el stock. Siempre confirmación editable antes de cambiar el stock.
- Git: issue → rama desde `main` → commits pequeños (Conventional Commits) → PR con `Closes #N` en fases grandes → CI verde → squash merge. Nunca directo a `main`. No commit/push/PR sin que se pida.
- Recetas las aporta el usuario con el esquema de la fase 6.
