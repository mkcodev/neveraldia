# Flujo de trabajo

Issue -> rama desde `main` -> commits pequeños -> PR con `Closes #N` -> CI verde -> squash merge. Nunca se commitea directo a `main`.

## Pasos

1. **Issue.** Crear (o comprobar que existe) el issue de la fase con las plantillas de `.github/ISSUE_TEMPLATE`.
2. **Rama.** `git switch main && git pull && git switch -c fase-N-nombre`.
3. **Commits.** Pequeños, con Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`, `ci:`). Tests y docs junto al código que cubren.
4. **Comprobaciones locales** antes de subir: `npm run lint`, `npm run typecheck`, `npm test`.
5. **PR.** `git push -u origin <rama>` y abrir el PR con `Closes #N`. El CI (`.github/workflows/ci.yml`) ejecuta lint, typecheck y tests.
6. **Merge.** Solo con CI en verde, con squash merge. Después borrar la rama.

## Migraciones de base de datos

Tras cambiar `src/db/schema.ts`, ejecutar `npm run db:generate`. Nunca se editan migraciones ya aplicadas: se crea una nueva.

## Builds (EAS, solo Android)

- `eas build --profile development --platform android`: APK con cliente de desarrollo para el móvil.
- `eas build --profile preview --platform android`: APK de release interno (R8 activado), para probar el comportamiento real.
- `eas build --profile production --platform android`: AAB para Play Store.

Requiere `eas login` y `eas init` (una sola vez) para enlazar el proyecto.
