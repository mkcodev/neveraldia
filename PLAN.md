# Neveraldia — Plan de desarrollo

App móvil (Android primero) para controlar nevera, congelador y despensa: stock, caducidades, lista de la compra y recetas según lo que hay. Todo en español, datos locales, sin cuentas en el MVP.

Diferenciales: (1) alta/baja rapidísima con lenguaje natural; (2) **compra inversa**: la lista sale de lo que ya tengo.

Estado: plan aprobado. Fases 0a a 9 implementadas y mergeadas, salvo lo que depende de cuentas externas (CI en GitHub por falta de scope `workflow`, builds EAS, despliegue en Vercel, clave de Gemini) y de probar en el móvil.

## Decisiones tomadas

- **Lotes:** el stock se guarda por lote (producto + caducidad). Consumir descuenta primero del lote que caduca antes (FEFO).
- **Git:** una rama por fase con commits pequeños. PR con `Closes #N` solo en fases grandes (0, 4, 5, 6, 7); squash merge. Nunca commits directos a `main`.
- **Recetas:** las aporta el usuario en el formato definido en la fase 6. Esta app incluye esquema Zod y validador, no el contenido.
- **Pruebas:** móvil Android físico con development build (cámara y notificaciones no funcionan bien en Expo Go).
- **Historial inmutable:** `history` solo admite inserciones. Deshacer inserta siempre el movimiento inverso (nunca borra ni edita filas) y el stock se recalcula en la misma transacción.
- **Recetas y compra inversa en el MVP:** el emparejamiento es por presencia del ingrediente (`normalizedName`). Las cantidades solo se comparan si las unidades son convertibles (g↔kg, ml↔l); si no lo son (p. ej. `ud` frente a `g`), cuenta la presencia y no se descuenta cantidad automáticamente. `products.avgWeightG` (nullable) queda preparado para convertir `ud`↔`g` más adelante.
- **Sin secretos en el APK:** cualquier secreto incluido en la app es extraíble, así que no se firman las peticiones. La protección de la función de Vercel es el límite por dispositivo, por IP y global, más un tope de gasto.
- **Catálogo semilla:** ~200 productos españoles habituales cargados en la primera migración (fase 1).
- **Android:** `applicationId` = `com.mkcodev.neveraldia`. Política de privacidad alojada en Vercel. Límite diario de IA: 30 llamadas por dispositivo.

## Versiones verificadas (dic 2026; fijar con `npx expo install`)

| Pieza | Versión / nombre | Nota |
| --- | --- | --- |
| Expo | SDK 58 (`expo@58.1.3`), React Native 0.88 | `create-expo-app` puede crear aún SDK 57 según versión; usar `--template default@sdk-58` si hace falta |
| Expo Router | el que traiga SDK 58 | native tabs estables |
| expo-sqlite | el de SDK 58 | sin libSQL (eliminado, no se usa) |
| drizzle-orm | `0.45.x` (estable) | la 1.0 sigue en `rc`; no usarla en el MVP |
| drizzle-kit | compatible con 0.45.x | `driver: "expo"` en la config |
| Gemini | `gemini-3.5-flash-lite` (GA, jul 2026) | `gemini-3.1-flash-lite` se retira en may 2027: no usar |
| Zod, Jest (`jest-expo`) | última estable | verificar en la fase 0 |

Avisos del SDK 58 que afectan: `expo-notifications` muestra notificaciones en primer plano por defecto (definir `setNotificationHandler`); R8 activado en release de Android (puede requerir reglas keep); Strict TypeScript API de React Native; Metro necesita `sourceExts.push('sql')` para las migraciones de Drizzle.

## Modelo de datos

Convenciones comunes a todas las tablas (preparan la sincronización de v3):
- `id` TEXT UUID v4 (generado en cliente, nunca autoincremental).
- `createdAt`, `updatedAt` INTEGER (epoch ms). `deletedAt` INTEGER NULL (borrado lógico).
- Fechas de caducidad como TEXT `YYYY-MM-DD` (sin zona horaria).
- Cantidades como REAL; unidad como enum (`ud`, `g`, `kg`, `ml`, `l`).

### `products` (catálogo; el "qué")
| Campo | Tipo | Notas |
| --- | --- | --- |
| name | TEXT | nombre visible |
| normalizedName | TEXT UNIQUE | clave de cruce con recetas y parser |
| category | TEXT | enum de categorías (lácteos, carne, verdura…) |
| defaultZone | TEXT | `fridge` \| `freezer` \| `pantry` |
| defaultUnit | TEXT | unidad habitual |
| freezable | INTEGER (bool) | activa "congélalo ya" |
| shelfLifeDays | INTEGER NULL | caducidad sugerida por categoría/producto |
| minStock | REAL NULL | umbral para la lista automática |
| barcode | TEXT NULL UNIQUE | EAN, si se escaneó |
| avgWeightG | REAL NULL | peso medio de una unidad en gramos; reservado para convertir `ud`↔`g` (no se usa en el MVP) |
| useCount | INTEGER | para autocompletado de frecuentes |

Índices: `normalizedName` (único), `barcode` (único parcial), `category`.

### `stock_batches` (lotes; el "cuánto y hasta cuándo")
| Campo | Tipo | Notas |
| --- | --- | --- |
| productId | TEXT FK → products.id | |
| quantity | REAL | > 0; al llegar a 0 se marca `deletedAt` |
| unit | TEXT | |
| zone | TEXT | puede diferir de `defaultZone` (p. ej. congelado) |
| expiresAt | TEXT NULL | `YYYY-MM-DD` |
| openedAt | TEXT NULL | v2 (caducidad tras abrir) |
| unitPrice | REAL NULL | **precio por unidad**, opcional; base de las estadísticas de v2 |
| currency | TEXT NULL | `EUR` por defecto |
| source | TEXT | `manual` \| `barcode` \| `nl` \| `shopping` \| `receipt` |

Índices: `(productId)`, `(zone, expiresAt)`, `(expiresAt)`.

### `history` (registro inmutable de acciones)
| Campo | Tipo | Notas |
| --- | --- | --- |
| productId | TEXT NULL | puede borrarse el producto; se conserva el nombre |
| batchId | TEXT NULL | lote afectado |
| productName | TEXT | copia del nombre en el momento |
| action | TEXT | `added` \| `consumed` \| `frozen` \| `thrown` |
| quantity, unit | REAL, TEXT | |
| price | REAL NULL | valor monetario de la acción (cantidad × `unitPrice`) |
| reason | TEXT NULL | `expired`, `recipe`, `manual`, `nl`… |
| occurredAt | INTEGER | |

Índices: `(occurredAt)`, `(action, occurredAt)`, `(productId)`. **Inmutable:** no se actualiza ni borra nunca (solo se añade). "Deshacer" siempre inserta el movimiento inverso (`undoOf` apunta a la fila original) y restaura el lote en la misma transacción.

### `shopping_items`
| Campo | Tipo | Notas |
| --- | --- | --- |
| name, normalizedName | TEXT | |
| productId | TEXT NULL | |
| quantity, unit | REAL, TEXT | |
| source | TEXT | `manual` \| `min_stock` \| `reverse` \| `periodic` |
| reason | TEXT NULL | "para arroz con pollo" |
| recipeId | TEXT NULL | receta que motiva la sugerencia |
| checked | INTEGER (bool) | |
| recurrenceDays | INTEGER NULL | v2: cada N días |
| nextDueAt | TEXT NULL | v2: próxima fecha de reposición |

Índices: `(checked)`, `(source)`, `(nextDueAt)`.

### `ai_cache`
| Campo | Tipo | Notas |
| --- | --- | --- |
| inputHash | TEXT UNIQUE | hash (SHA-256) de la entrada normalizada |
| kind | TEXT | `parse` \| `recipe_idea` \| `reverse_idea` |
| response | TEXT | JSON ya validado con Zod |
| expiresAt | INTEGER | TTL por tipo |

Índices: `inputHash` (único), `expiresAt`.

### Diccionario de sinónimos y unidades (datos estáticos en `src/lib/dictionary/`, no en BD)
- `synonyms.json`: `{ "yogures": "yogur", "yogurt": "yogur", ... }` hacia `normalizedName`. Plurales y variantes con reglas + tabla de excepciones.
- `units.json`: `{ "ud": ["ud","uds","unidad","unidades"], "g": [...], "kg": [...], "l": [...], "ml": [...] }` y factores de conversión.
- `quantities.json`: expresiones vagas → valor (`medio`/`media` = 0.5, `un poco` = valor por defecto por unidad, `un par` = 2, `docena` = 12).
- `categories.json`: categoría → caducidad sugerida (días) y `freezable` por defecto.
- Usuario puede añadir sinónimos propios (tabla `user_synonyms` en v2, no en el MVP).

Tablas auxiliares: `recipes` se carga desde JSON (`src/data/recipes.json`), no se guarda en BD, salvo `cooked_recipes` (historial de cocinadas, en fase 6) y `settings` (clave/valor: `deviceId`, preferencias).

### Cómo no bloquea v2 y v3
- **Estadísticas v2** (dinero/kilos tirados): `unitPrice` y `currency` en lotes, `price` y `reason` en `history`, unidades convertibles a kg en el diccionario.
- **Compras periódicas v2:** `recurrenceDays` y `nextDueAt` en `shopping_items`.
- **Foto de ticket v2:** `source = receipt` y `unitPrice` rellenable.
- **Retos y rachas v2:** salen de `history` (`thrown` por día); tabla `challenges` nueva sin tocar las demás.
- **Nevera compartida v3:** UUID, `updatedAt` y `deletedAt` en todo; añadir `householdId` (nullable) mediante migración y un `deviceId` por dispositivo en `settings`. Resolución de conflictos por `updatedAt` (last-write-wins) y por lote en cantidades.

## Configuración externa (la hace el usuario, yo guío)

1. **GitHub:** repo con `.github/` (plantillas de issue/PR, `workflows/ci.yml`) y `docs/FLUJO.md`.
2. **EAS (Expo):** cuenta en expo.dev, `npm i -g eas-cli`, `eas login`, `eas init` (crea el projectId), `eas build:configure`. Perfiles: `development` (dev build APK), `preview` (APK interno), `production` (AAB). Solo Android.
3. **Android:** móvil con depuración USB; `applicationId` = `com.mkcodev.neveraldia` (definitivo: no se cambia tras publicar).
4. **Vercel:** proyecto aparte con la carpeta `api/` (función `POST /api/parse` y `POST /api/suggest`). Conectado al repo o con `vercel deploy`.
5. **Google AI Studio:** clave de API de Gemini (proyecto gratuito).
6. **Variables de entorno:**

| Variable | Dónde | Contenido |
| --- | --- | --- |
| `GEMINI_API_KEY` | Vercel (secreta) | clave de Gemini; nunca en la app ni en el repo |
| `GEMINI_MODEL` | Vercel | `gemini-3.5-flash-lite` (cambiable sin redeploy de la app) |
| `DAILY_LIMIT_PER_DEVICE` | Vercel | `30` |
| `DAILY_LIMIT_PER_IP` | Vercel | límite por IP (valor a fijar en la fase 5) |
| `DAILY_LIMIT_GLOBAL` | Vercel | tope global de llamadas al día |
| `KV_*` / Upstash Redis | Vercel | contadores de los límites |
| `EXPO_PUBLIC_API_URL` | EAS / `.env` | URL de la función (no es secreta) |

`.env*` en `.gitignore`; se incluye `.env.example` sin valores.

7. **Id anónimo del dispositivo:** al primer arranque se genera un UUID v4 (`expo-crypto`), se guarda en `expo-secure-store` (y copia en `settings`). No contiene datos personales. La app lo envía como cabecera `X-Device-Id`, sin firma (un secreto dentro del APK se puede extraer). La función lo usa solo para el límite diario por dispositivo. Limitación honesta: es un id suave, no autenticación; un usuario puede regenerarlo. Por eso se aplican además límite por IP, límite global diario y un **tope de gasto** (alerta y corte en Google Cloud / AI Studio; con el plan gratuito, el techo es el propio límite del proyecto).
8. **Política de privacidad:** texto alojado en una URL pública en Vercel (para Google Play).

## Fases

Cada fase termina con: la app arrancando sin errores, `lint`, `typecheck` y tests pasando, y un commit. Resumen final de máx. 10 líneas.

### Fase 0a — Proyecto, navegación, BD y tests
- **Objetivo:** esqueleto que arranca, con base de datos y tests, listo para construir encima.
- **Crea/toca:** `package.json`, `app.json` (`android.package` = `com.mkcodev.neveraldia`), `tsconfig.json` (strict), `src/app/_layout.tsx`, `src/app/{index,shopping,recipes,settings}.tsx` (rutas planas con `NativeTabs`), `src/db/{schema,client}.ts`, `drizzle.config.ts`, `drizzle/` (migración 0), `metro.config.js`, `src/i18n/es.ts`, `src/theme/`, `jest.config.js`, `eslint.config.js`, `.prettierrc`, `.env.example`, `.gitignore`.
- **Hecho cuando:** 4 pestañas navegables (Inventario, Lista, Recetas, Ajustes) en claro y oscuro; la migración 0 crea todas las tablas del modelo y se aplica al arrancar; `lint`, `typecheck` y `test` pasan en local; un test de ejemplo y un test de esquema (que las tablas existen) pasan.
- **Cómo probar:** `npm run lint && npm run typecheck && npm test`; `npx expo start`.

### Fase 0b — CI, plantillas de GitHub y dev build
- **Objetivo:** el flujo de trabajo automatizado y la app instalada en el móvil.
- **Crea/toca:** `.github/{ISSUE_TEMPLATE,pull_request_template.md,workflows/ci.yml}`, `docs/FLUJO.md`, `eas.json`, configuración EAS (`eas init`).
- **CI (GitHub Actions):** en cada PR y push a `main`: `npm ci` → `npm run lint` → `npm run typecheck` → `npm test`. Node LTS, caché de npm.
- **Hecho cuando:** el CI corre y pasa en un PR; la development build está instalada en el móvil y arranca; se probó una build `preview` temprana (R8 activado en release).
- **Cómo probar:** abrir un PR y ver el check verde; `eas build --profile development --platform android` e instalar el APK.

### Fase 1 — Inventario
- **Objetivo:** gestionar productos y lotes por zona.
- **Crea/toca:** `src/lib/stock/` (FEFO, sumas, filtros), `src/db/repositories/`, `src/data/products-seed.json` (~200 productos españoles habituales: `name`, `normalizedName`, `category`, `shelfLifeDays`, `freezable`, `defaultUnit`), carga del catálogo en la primera migración, pantallas de inventario, alta/edición con autocompletado desde el catálogo, componente de fila deslizable, `history`.
- **Hecho cuando:** el catálogo semilla se carga una sola vez y sin duplicados (`normalizedName` único); CRUD por zona; búsqueda y filtro por categoría; deslizar = comido / congelado / tirado con deshacer (~5 s) que inserta el movimiento inverso en `history` (nunca borra filas); estados vacíos y error; tamaños táctiles ≥ 44 px.
- **Probar:** tests de `src/lib/stock` (FEFO, consumir más de lo que hay, descuento multi-lote, deshacer = movimiento inverso, historial inmutable); test del seed (JSON válido con Zod, ~200 entradas, sin `normalizedName` repetidos); prueba manual en el móvil.

### Fase 2 — Caducidades y notificaciones
- **Objetivo:** ver qué caduca antes y recibir avisos.
- **Crea/toca:** `src/lib/expiry/`, vista de caducidades, `src/notifications/`, ajustes de antelación (1–3 días).
- **Hecho cuando:** orden por caducidad; colores (caducado / 1–3 días / ok, no solo color: también texto/icono); notificación local programada y reprogramada al cambiar lotes; aviso "congélalo ya" en `freezable`.
- **Probar:** tests con fechas fijas (límites, hoy, mañana, caducado); notificación real en el móvil.

### Fase 3 — Escáner y OpenFoodFacts
- **Objetivo:** alta por código de barras.
- **Crea/toca:** `src/features/scanner/`, `src/lib/openfoodfacts.ts` (cliente + Zod + User-Agent propio), caché en `products.barcode`.
- **Hecho cuando:** permiso de cámara con explicación; escanea EAN; rellena nombre/categoría; si no existe en OFF, formulario manual con el código guardado; sin internet funciona la caché y el alta manual.
- **Probar:** tests del mapeo de respuestas (con fixtures); escaneo real.

### Fase 4 — Normalización y parser local (PR grande)
- **Objetivo:** "he gastado 2 yogures y media barra de pan" sin IA.
- **Crea/toca:** `src/lib/normalize/`, `src/lib/parser/`, `src/lib/dictionary/*.json`, pantalla de confirmación editable.
- **Hecho cuando:** reconoce acciones (gastar/comprar/congelar/tirar), cantidades (números, "medio", "un par", "docena"), unidades y plurales, varios ítems con "y" y comas; si no entiende, devuelve `unknown` (la IA llega en la fase 5); nunca toca el stock sin confirmar.
- **Probar:** batería amplia de frases en `src/lib/parser/__tests__` (incluye casos rotos, vacío y ambiguos).

### Fase 5 — Función Vercel con Gemini (PR grande)
- **Objetivo:** IA solo cuando el parser no entiende.
- **Crea/toca:** `api/parse.ts`, `src/lib/ai/` (cliente, esquema Zod compartido), `ai_cache`, límite diario.
- **Hecho cuando:** la función aplica límite por dispositivo (30/día), por IP y global, con tope de gasto (sin firma ni secreto en la app), llama a `gemini-3.5-flash-lite` con prompt mínimo (solo texto del usuario y nombres normalizados), valida la salida con Zod y responde JSON; ante `429`, error o JSON inválido, la app cae al parser y muestra un error amable sin tocar stock; caché de entradas repetidas.
- **Probar:** tests de la función con Gemini simulado (válido, inválido, 429, timeout, límite excedido); prueba real con una clave de prueba; comprobar que la clave no está en el bundle (`grep` en el build).

### Fase 6 — Recetas (PR grande)
- **Objetivo:** recetas según lo que hay.
- **Formato JSON (lo aportas tú):**
  ```json
  { "id": "arroz-con-pollo", "name": "Arroz con pollo", "minutes": 40, "servings": 4,
    "ingredients": [ { "name": "pollo", "normalizedName": "pollo", "quantity": 500, "unit": "g", "optional": false } ],
    "steps": ["..."], "tags": ["arroz"] }
  ```
- **Crea/toca:** `src/data/recipes.json`, `src/lib/recipes/` (esquema Zod, filtrado, orden por caducidad), `scripts/validate-recipes.ts` (avisa de ingredientes sin `normalizedName` conocido o con unidad inválida), pantalla de recetas, "cocinada" con descuento confirmado, "Sorpréndeme" vía IA (10–15 productos que caducan antes).
- **Emparejamiento:** por presencia de `normalizedName` en el inventario. Las cantidades solo se comparan si las unidades son convertibles (g↔kg, ml↔l). Con unidades no convertibles (`ud` frente a `g`) cuenta como "lo tengo" y al cocinar se pide la cantidad a descontar en la confirmación editable. `avgWeightG` no se usa todavía.
- **Hecho cuando:** el validador pasa con tus recetas; lista filtrada ("puedo cocinarla", "me falta 1–2"); cocinar descuenta por FEFO tras confirmar.
- **Probar:** tests de filtrado y descuento; `npm run validate:recipes`.

### Fase 7 — Compra inversa (PR grande)
- **Objetivo:** sugerir qué comprar a partir de lo que hay.
- **Crea/toca:** `src/lib/reverse-shopping/` (reutiliza el filtrado de la fase 6), tarjeta de sugerencias.
- **Hecho cuando:** emparejamiento por presencia (mismas reglas de unidades que la fase 6); recetas completables con 2–3 ingredientes faltantes como máximo; prioridad a las que usan lo que caduca antes; cada sugerencia con su motivo ("pimiento → arroz con pollo"); aviso de lo que no hace falta comprar.
- **Probar:** tests con inventarios y recetas fixture (orden, límite, deduplicación de ingredientes comunes).

### Fase 8 — Lista de la compra
- **Objetivo:** lista completa y vuelta al inventario.
- **Crea/toca:** `src/lib/shopping/`, pantalla de lista, integración con stock mínimo y compra inversa.
- **Hecho cuando:** manual + stock mínimo + sugerencias de compra inversa (sin duplicados); marcar comprado ofrece pasarlo al inventario con un toque (con precio opcional).
- **Probar:** tests de generación y deduplicación; flujo completo en el móvil.

### Fase 9 — Cierre y primer build
- **Objetivo:** versión instalable.
- **Crea/toca:** `src/lib/backup/` (exportar/importar JSON con versión de esquema y validación Zod), iconos, splash, `docs/privacy-policy.md`, `eas.json`.
- **Hecho cuando:** exportar e importar restaura el estado idéntico (con confirmación antes de sobrescribir); política de privacidad redactada (incluye que el plan gratuito de Gemini puede usar los datos para mejorar sus modelos); build `production` (AAB) y `preview` (APK) con EAS instalado y probado.
- **Probar:** test de ida y vuelta del backup; instalar el APK en el móvil.

## Hoja de ruta v2 (por orden propuesto)

1. **Estadísticas** (dinero y kilos tirados vs. ahorrados, lo que más caduca, racha sin tirar): solo consultas sobre `history`; necesita `unitPrice`.
2. **Compras periódicas:** `recurrenceDays`/`nextDueAt`, generación al abrir la app o por tarea en segundo plano.
3. **Retos e insignias** ("una semana sin tirar nada"…): tabla `challenges`, rachas desde `history`.
4. **Foto del ticket → inventario** (IA con confirmación): nueva función Vercel, imagen enviada solo bajo acción explícita y reducida antes de subir.
5. **Entrada por voz:** dictado del sistema en el cuadro de lenguaje natural (sin librería extra si el teclado ya lo ofrece).

## Hoja de ruta v3

1. **Nevera compartida (Supabase):** `householdId`, sincronización por `updatedAt`/`deletedAt`, autenticación mínima (enlace/código de invitación). Decisión de seguridad y RLS antes de empezar.
2. **Menú semanal** con la lista de lo que falta (reutiliza recetas y compra inversa).
3. **Widget de Android** con lo que caduca hoy.

## Riesgos y alternativas

| Riesgo | Impacto | Mitigación / alternativa |
| --- | --- | --- |
| **OpenFoodFacts no tiene el producto** (frecuente en marcas blancas) o falla/sin red | El escáner no rellena nada | Alta manual precargada con el código; guardar el producto en `products.barcode` para la próxima vez; caché local de respuestas; User-Agent identificable. Alternativa: base propia que crezca con el uso o aportar el producto a OFF. |
| **Límites de OpenFoodFacts** (límites de lectura por minuto; verificar cifras actuales en su documentación al hacer la fase 3; no las doy por verificadas) | Bloqueo temporal | Una petición por escaneo, sin sondeo; caché; manejo de error amable. |
| **Límites de Gemini (plan gratuito):** RPM, tokens/min y peticiones/día por proyecto (cifras en AI Studio, no publicadas); responde `429` | Funciones de IA dejan de responder | Parser local primero; caché; límite por dispositivo y global; reintento con backoff; mensaje claro; la app sigue siendo usable sin IA. Alternativa: pasar a plan de pago (sin uso de datos para entrenamiento) o Gemma 4. |
| **Datos del plan gratuito de Gemini pueden usarse para mejorar productos de Google** | Privacidad | Enviar solo nombres normalizados o el texto escrito; política de privacidad lo indica; con plan de pago deja de aplicar. |
| **Cambio o retirada de modelo** (`gemini-3.1-flash-lite` se retira en may 2027; `2.5-*` ya reenrutados) | Respuestas distintas o fallos | Modelo en variable `GEMINI_MODEL` en Vercel; salida siempre validada con Zod; tests con fixtures; revisar avisos de deprecación cada trimestre. |
| **Id de dispositivo suplantable** | Abuso del límite diario | Límite por dispositivo (30/día), límite por IP, límite global y tope de gasto. Sin firma: un secreto en el APK es extraíble. |
| **Parser local con frases ambiguas** | Stock incorrecto | Confirmación editable obligatoria; `unknown` antes que adivinar. |
| **Notificaciones en Android** (ahorro de batería, permiso en Android 13+) | Avisos que no llegan | Pedir permiso con explicación; reprogramar al abrir la app; probar en móvil real. |
| **Migraciones de Drizzle tras publicar** | Pérdida de datos | Nunca editar migraciones aplicadas; backup JSON antes de migrar; tests de migración sobre BD de ejemplo. |
| **SDK 58 / React Native 0.88 recientes** (R8, Strict TS API) | Fallos en release | Probar el build `preview` pronto (fase 0) y no solo en dev. |
| **Retirar versión 1.0 de Drizzle / cambios de API** | Actualización forzada | Fijar `0.45.x`; evaluar la 1.0 cuando salga estable. |

## Pendientes
- Límites por IP y global (valores concretos) en la fase 5.
- Límites de OpenFoodFacts verificados (fase 3): 15 lecturas de producto por minuto y por IP, 10 búsquedas por minuto; el cliente espacia las peticiones 5 s y exige User-Agent propio.
- Primer commit y rama base: el repo está en `master` sin commits; confirmar si `main` y repo de GitHub se crean antes de la fase 0b.
