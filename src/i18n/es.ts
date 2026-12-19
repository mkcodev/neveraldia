/**
 * All user-facing text lives here (Spanish) so the app can be translated later.
 * Keys are in English; values are the Spanish UI copy.
 */
export const es = {
  app: {
    name: 'Neveraldia',
  },
  tabs: {
    inventory: 'Inventario',
    shopping: 'Lista',
    recipes: 'Recetas',
    settings: 'Ajustes',
  },
  inventory: {
    title: 'Inventario',
    emptyTitle: 'Tu nevera está vacía',
    emptyBody: 'Cuando añadas productos aparecerán aquí, ordenados por zona.',
  },
  shopping: {
    title: 'Lista de la compra',
    emptyTitle: 'Nada que comprar',
    emptyBody: 'Aquí verás lo que necesitas comprar.',
  },
  recipes: {
    title: 'Recetas',
    emptyTitle: 'Aún no hay recetas',
    emptyBody: 'Aquí verás recetas según lo que tienes en casa.',
  },
  settings: {
    title: 'Ajustes',
    emptyTitle: 'Sin ajustes todavía',
    emptyBody: 'Aquí podrás configurar avisos, copia de seguridad y más.',
  },
  db: {
    loading: 'Preparando tus datos…',
    errorTitle: 'No se pudo preparar la base de datos',
    errorBody: 'Cierra la app y vuelve a abrirla. Si el problema continúa, reinstálala.',
  },
} as const;

export type Strings = typeof es;
export const t = es;
