/**
 * New UI strings for the Inventory and Expiring tabs (redesign #29, T3).
 * The parent task merges them into `src/i18n/es.ts` after T3-T5.
 */
export const inventoryUi = {
  inventory: {
    searchIn: {
      fridge: 'Buscar en la nevera',
      freezer: 'Buscar en el congelador',
      pantry: 'Buscar en la despensa',
    },
    showCategories: 'Mostrar filtro por categoría',
    hideCategories: 'Ocultar filtro por categoría',
    categoryLabel: 'Categoría',
  },
  row: {
    a11yLabel: (name: string, quantity: string, expiry: string) =>
      `${name}, ${quantity}. ${expiry}`,
    showActions: 'Toca para ver las acciones',
    hideActions: 'Toca para ocultar las acciones',
  },
  expiring: {
    subtitle: 'Lo que caduca en los próximos 7 días. Márcalo para que tu inventario cuadre.',
    groups: {
      expired: 'Ya caducado',
      today: 'Hoy',
      week: 'Esta semana',
    },
  },
} as const;
