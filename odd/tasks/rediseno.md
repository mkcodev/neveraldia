# Rediseño visual (issue #29)

Rama `design/rediseno`, worktree `../neveraldia-design`. Dirección aprobada: `design/neveraldia-app/04-zonas-y-dias.html`. 01–03 son alternativas descartadas.
Solo capa visual: no tocar `src/lib` ni `src/db`. Textos en `src/i18n/es.ts`.

## Specs

- S1: "me gusta el diseño de la 01, con las funcionalidades de la 03 de despensa y mostrar cuantos dias queda para que caduquen." Referencia visual: artboard 04 (lista densa por zonas, tokens verdes de la 01; selector de zona con color/icono y resumen por zona de la 03; barra fija Escanear / A mano / Escribir; caja de días restantes por producto, orden por urgencia).
- S2: Alcance: "Todo, incluidos modales" — pestañas Inventario, Caducan, Lista, Recetas, Ajustes y modales add, scan, quick, cook.
- S3: Implementación de pantallas "Sí, en paralelo" (subagentes con archivos disjuntos) tras la base.
- S4: Reglas fijas de CLAUDE.md: contraste AA, objetivos táctiles ≥ 44 px, estado nunca solo por color, modo claro y oscuro, estados vacío/carga/error.

## Tasks

- T1 (S1, S4) Sistema de diseño definitivo en `design/system.md` + `design/system.html` a partir del 04 — inline — hecho (6dc19f8)
- T2 (S1, S4) Base: tokens en `src/theme/index.ts` (colores claro/oscuro, estados, zonas, radios, tipografía) y componentes compartidos en `src/components/` (incl. caja de días, selector de zona, barra de añadir) — inline — hecho (40e9a25, e85f877, f2ffae6)
- T3 (S1, S2) Inventario + Caducan — worker paralelo — hecho (98a8d6b)
- T4 (S2) Lista + Recetas + Ajustes — worker paralelo — hecho (6516fa0)
- T5 (S2) Modales add, scan, quick, cook — worker paralelo — hecho (3ffef10; textos integrados en a121038)
- T6 (S4) Verificación: lint, typecheck, test; revisión visual claro/oscuro en web — hecho (992b5a3 y commit de correcciones)
- T7 (S4) Avisos de la revisión R3-001..003: error de guardado siempre visible en add/cook/quick; error al añadir visible en Lista tras un fallo de carga; botón de categorías coherente con categoría elegida — worker — hecho (e7ae702); Risk: item 6 (sin tests de componentes)

## Handoff T3-T5 (base de T2)

- Tokens: `src/theme/index.ts` (`Colors` con `surface`, `surfaceMuted`, `onPrimary`, `tabActive`…; `ExpiryColors`, `ZoneColors` vía `usePalette()`; `Spacing`, `Radius`, `Typography`, `Shadows`, `tabularNums`, `PRESSED_OPACITY`, `ROW_MIN_HEIGHT`, `ADD_BAR_HEIGHT`). `backgroundElement`/`backgroundSelected` son alias obsoletos: no usarlos en código nuevo. Nada de colores ni radios literales en pantallas.
- Texto: `ThemedText type` = display, heading, body, section, callout, meta, overline, caption (los antiguos siguen mapeados).
- Componentes (solo lectura para T3-T5): `Icon` + `ZONE_ICONS`/`EXPIRY_ICONS`, `ActionButton` (variant, size md/sm, icon), `Chip`, `DaysBox` + `ExpiryMeta`, `expiry-display.ts` (`daysBoxContent`, `expiryMetaLabel`, `expiryA11yLabel`, `summarizeExpiry`, `summaryLine`, `formatShortDate`), `ZoneSelector` (`ZoneFilter`), `ZoneSummary`, `ZoneHeading`, `ExpiryAlert`, `AddBar`, `ScreenHeader`, `SearchField`, `ListGroup`, `StatusMessage` (empty/error/loading), `EmptyState`, `UndoBar`, `AppTabs`.
- Propiedad de archivos: T3 `src/app/(tabs)/index.tsx`, `src/app/(tabs)/expiring.tsx`, `src/components/inventory-row.tsx`, nuevo `src/components/expiring-card.tsx`. T4 `src/app/(tabs)/shopping.tsx`, `recipes.tsx`, `settings.tsx`. T5 `src/app/add.tsx`, `scan.tsx`, `quick.tsx`, `cook.tsx`, `src/app/_layout.tsx`.
- i18n: `src/i18n/es.ts` no lo edita ningún worker. Textos nuevos en `src/i18n/es-<area>.ts` (`inventory`, `lists`, `modals`), con `export const <area>Ui = { … } as const`; el padre los integra en `es.ts` tras T3-T5.
- Iconos de pestañas: símbolos Material nativos (NativeTabs no admite SVG); el resto con `react-native-svg` (requiere dev build nuevo con EAS).

## Log

- L1: "vale vamos a hacer el diseño en paralelo, hazlo de la mejor manera posible. usa las skills necesarias para que quede de la mejor manera porfavor"
- L2: Respuestas: alcance "Todo, incluidos modales"; paralelo "Sí, en paralelo".
- L3: "me gusta el diseño de la 01, con las funcionalidades de la 03 de despensa y mostrar cuantos dias queda para que caduquen." → artboard 04 creado.
- L4: "Vale lo acepto." Dirección elegida: `design/neveraldia-app/04-zonas-y-dias.html`; 01, 02, 03 alternativas. Generador de artboards: `design/neveraldia-app/_gen.mjs` (`node design/neveraldia-app/_gen.mjs design/neveraldia-app`).
- L5: T1: `design/system.md` definitivo (tokens del 04 con nombres TS, contraste AA medido) y `design/system.html` generado por `design/_system-gen.mjs`.
- L6: Iconos: "react-native-svg (recomendada)" — mismos paths SVG del artboard; requiere nuevo dev build EAS.
- L7: T2 hecho: base de tokens y componentes; lint, typecheck y 245 tests en verde. Límite de slice: 40e9a25..f2ffae6.
- L8: T3-T5 con workers en paralelo (T4 y T5 en worktrees temporales porque el runtime trata `(tabs)` como patrón). Commits 98a8d6b, 6516fa0, 3ffef10; textos integrados en `es.ts` y alias antiguos eliminados en a121038; lint, typecheck y 245 tests en verde. Límite de slice: 98a8d6b..a121038.
- L9: T6: lint, typecheck y 245 tests en verde; revisión visual en web (Chrome headless, claro y oscuro, 390 y 360 px). Corregidos textos cortados, chips < 44 px y un prop nativo filtrado a web. Sin probar en Android: pestañas nativas, cámara, notificaciones, teclado. `Risk: item 6 (las pantallas no tienen tests de componentes)`.
- L10: Revisión nativa review-4a418ebf7cf7eb24 (e1c76b9..HEAD, legibilidad y fiabilidad) aprobada. Avisos no bloqueantes pendientes: R2-001..004, R3-001..004.
- L11: "arregla los R3" → T7 (R3-001, R3-002, R3-003; R3-004, tests, queda aparte).
- L12: T7 verificado (verificador independiente, sin revisión visual) y revisión review-0bf25106ece10cfc aprobada; queda el aviso no bloqueante de falta de tests de pantalla.
