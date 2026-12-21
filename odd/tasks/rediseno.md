# Rediseño visual (issue #29)

Rama `design/rediseno`, worktree `../neveraldia-design`. Dirección aprobada: `design/neveraldia-app/04-zonas-y-dias.html`. 01–03 son alternativas descartadas.
Solo capa visual: no tocar `src/lib` ni `src/db`. Textos en `src/i18n/es.ts`.

## Specs

- S1: "me gusta el diseño de la 01, con las funcionalidades de la 03 de despensa y mostrar cuantos dias queda para que caduquen." Referencia visual: artboard 04 (lista densa por zonas, tokens verdes de la 01; selector de zona con color/icono y resumen por zona de la 03; barra fija Escanear / A mano / Escribir; caja de días restantes por producto, orden por urgencia).
- S2: Alcance: "Todo, incluidos modales" — pestañas Inventario, Caducan, Lista, Recetas, Ajustes y modales add, scan, quick, cook.
- S3: Implementación de pantallas "Sí, en paralelo" (subagentes con archivos disjuntos) tras la base.
- S4: Reglas fijas de CLAUDE.md: contraste AA, objetivos táctiles ≥ 44 px, estado nunca solo por color, modo claro y oscuro, estados vacío/carga/error.

## Tasks

- T1 (S1, S4) Sistema de diseño definitivo en `design/system.md` + `design/system.html` a partir del 04 — inline — hecho (commit pendiente de hash)
- T2 (S1, S4) Base: tokens en `src/theme/index.ts` (colores claro/oscuro, estados, zonas, radios, tipografía) y componentes compartidos en `src/components/` (incl. caja de días, selector de zona, barra de añadir) — inline/worker — pendiente
- T3 (S1, S2) Inventario + Caducan — worker paralelo — pendiente
- T4 (S2) Lista + Recetas + Ajustes — worker paralelo — pendiente
- T5 (S2) Modales add, scan, quick, cook — worker paralelo — pendiente
- T6 (S4) Verificación: lint, typecheck, test; revisión visual claro/oscuro en web — pendiente

## Log

- L1: "vale vamos a hacer el diseño en paralelo, hazlo de la mejor manera posible. usa las skills necesarias para que quede de la mejor manera porfavor"
- L2: Respuestas: alcance "Todo, incluidos modales"; paralelo "Sí, en paralelo".
- L3: "me gusta el diseño de la 01, con las funcionalidades de la 03 de despensa y mostrar cuantos dias queda para que caduquen." → artboard 04 creado.
- L4: "Vale lo acepto." Dirección elegida: `design/neveraldia-app/04-zonas-y-dias.html`; 01, 02, 03 alternativas. Generador de artboards: `design/neveraldia-app/_gen.mjs` (`node design/neveraldia-app/_gen.mjs design/neveraldia-app`).
- L5: T1: `design/system.md` definitivo (tokens del 04 con nombres TS, contraste AA medido) y `design/system.html` generado por `design/_system-gen.mjs`.
