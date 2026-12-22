/**
 * New UI strings of the add, scan, quick and cook modals (redesign #29, T5).
 * The parent task merges them into `es.ts`; until then the modals import them from here.
 */
export const modalsUi = {
  add: {
    suggestions: 'Productos que ya conoces',
    datePlaceholder: '2026-01-31',
  },
  scan: {
    checkingPermission: 'Comprobando el permiso de cámara…',
    camera: 'Vista de la cámara. Apunta al código de barras.',
  },
  quick: {
    emptyTitle: 'No queda nada que guardar',
    emptyBody: 'Vuelve atrás y escribe otra frase.',
  },
} as const;
