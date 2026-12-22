/** UI strings added by the redesign of Lista, Recetas and Ajustes (#29); merged into es.ts later. */
const products = (n: number) => (n === 1 ? '1 producto' : `${n} productos`);

export const listsUi = {
  sectionLabel: (title: string, n: number) => `${title}, ${products(n)}`,
  shopping: {
    summary: (pending: number, done: number) =>
      done === 0
        ? `${products(pending)} por comprar`
        : `${pending} por comprar · ${done === 1 ? '1 comprado' : `${done} comprados`}`,
    loading: 'Cargando la lista…',
    errorBody: 'Vuelve a intentarlo. Tu lista no se ha modificado.',
    forRecipes: (names: string[]) => `Para: ${names.join(', ')}`,
    suggestionsLabel: 'Sugerencias para cocinar',
  },
  recipes: {
    count: (n: number) => (n === 1 ? '1 receta' : `${n} recetas`),
    filtersLabel: 'Filtrar recetas',
    loading: 'Cargando recetas…',
    errorTitle: 'No se pudieron cargar las recetas',
    errorBody: 'Vuelve a intentarlo. Tus datos no se han modificado.',
    canCook: 'Puedes cocinarla',
    missingCount: (n: number) => (n === 1 ? 'Falta 1 ingrediente' : `Faltan ${n} ingredientes`),
    surpriseHeading: '¿Qué cocino con lo que caduca?',
  },
  settings: {
    notificationsSection: 'Avisos',
    backupSection: 'Tus datos',
  },
} as const;
