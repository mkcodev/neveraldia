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
    expiring: 'Caducan',
  },
  inventory: {
    title: 'Inventario',
    emptyTitle: 'Tu nevera está vacía',
    emptyBody: 'Cuando añadas productos aparecerán aquí, ordenados por zona.',
    noResultsTitle: 'Sin resultados',
    noResultsBody: 'Prueba con otra búsqueda o quita los filtros.',
    searchPlaceholder: 'Buscar producto',
    searchLabel: 'Buscar en el inventario',
    add: 'Añadir producto',
    scan: 'Escanear código',
    all: 'Todo',
    errorTitle: 'No se pudo cargar el inventario',
    errorBody: 'Vuelve a intentarlo. Tus datos no se han modificado.',
    retry: 'Reintentar',
    ate: 'Comido',
    freeze: 'Congelar',
    threw: 'Tirado',
    undo: 'Deshacer',
    undone: 'Acción deshecha',
    actionError: 'No se pudo completar la acción.',
    actions: {
      ate: 'Marcar como comido',
      freeze: 'Pasar al congelador',
      threw: 'Marcar como tirado',
    },
    done: {
      consumed: 'Marcado como comido',
      thrown: 'Marcado como tirado',
      frozen: 'Pasado al congelador',
    },
    expiry: {
      none: 'Sin caducidad',
      today: 'Caduca hoy',
      expired: (days: number) => (days === 1 ? 'Caducó ayer' : `Caducó hace ${days} días`),
      inDays: (days: number) => (days === 1 ? 'Caduca mañana' : `Caduca en ${days} días`),
      on: (date: string) => `Caduca el ${date}`,
    },
  },
  add: {
    title: 'Añadir producto',
    name: 'Producto',
    namePlaceholder: 'Leche, huevos, jamón…',
    quantity: 'Cantidad',
    unit: 'Unidad',
    zone: 'Zona',
    expiresAt: 'Caducidad (AAAA-MM-DD)',
    expiresHint: 'Opcional. Si el producto lo permite, se sugiere una fecha.',
    save: 'Guardar',
    cancel: 'Cancelar',
    errors: {
      name: 'Escribe el nombre del producto.',
      quantity: 'La cantidad debe ser un número mayor que 0.',
      date: 'La fecha no es válida. Usa el formato AAAA-MM-DD.',
      save: 'No se pudo guardar. Inténtalo de nuevo.',
    },
  },
  scan: {
    title: 'Escanear código de barras',
    permissionTitle: 'Necesitamos la cámara',
    permissionBody:
      'La cámara solo se usa para leer el código de barras del producto. No se guardan fotos ni vídeo.',
    grant: 'Permitir cámara',
    deniedBody:
      'El permiso de cámara está desactivado. Actívalo en los ajustes del sistema o añade el producto a mano.',
    hint: 'Apunta al código de barras del producto',
    looking: 'Buscando producto…',
    manual: 'Añadir a mano',
    close: 'Cerrar',
    retry: 'Escanear otro',
    notFound: 'No hemos encontrado este producto. Puedes añadirlo a mano y recordaremos el código.',
    offline: 'No se pudo consultar el catálogo (¿sin conexión?). Puedes añadirlo a mano.',
    rateLimit: 'Demasiadas consultas seguidas. Espera unos segundos y vuelve a intentarlo.',
    invalid: 'El código leído no es válido. Inténtalo de nuevo.',
  },
  zones: {
    fridge: 'Nevera',
    freezer: 'Congelador',
    pantry: 'Despensa',
  },
  units: {
    ud: 'ud',
    g: 'g',
    kg: 'kg',
    ml: 'ml',
    l: 'l',
  },
  categories: {
    dairy: 'Lácteos',
    meat: 'Carne',
    fish: 'Pescado',
    vegetables: 'Verdura',
    fruit: 'Fruta',
    bakery: 'Panadería',
    eggs: 'Huevos',
    legumes: 'Legumbres',
    grains: 'Cereales',
    pasta_rice: 'Pasta y arroz',
    canned: 'Conservas',
    sauces: 'Salsas',
    oils_spices: 'Aceites y especias',
    frozen: 'Congelados',
    ready_meals: 'Platos preparados',
    drinks: 'Bebidas',
    snacks_sweets: 'Snacks y dulces',
    other: 'Otros',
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
    advanceTitle: 'Avisos de caducidad',
    advanceBody: 'Cuántos días antes de que caduque un producto quieres que te avisemos.',
    advanceOption: (days: number) => (days === 1 ? '1 día antes' : `${days} días antes`),
    saveError: 'No se pudo guardar el ajuste.',
    permissionDenied:
      'Las notificaciones están desactivadas. Actívalas en los ajustes del sistema para recibir avisos.',
  },
  notifications: {
    channel: 'Caducidades',
    title: 'Productos a punto de caducar',
    body: (names: string[]) =>
      names.length <= 3
        ? `Caducan pronto: ${names.join(', ')}.`
        : `Caducan pronto: ${names.slice(0, 3).join(', ')} y ${names.length - 3} más.`,
    freeze: (names: string[]) => `Congélalo ya: ${names.join(', ')}.`,
  },
  expiring: {
    title: 'Caducidades',
    emptyTitle: 'Nada caduca pronto',
    emptyBody: 'Aquí verás lo que caduca en los próximos días y lo que ya ha caducado.',
    statusExpired: 'Caducado',
    statusSoon: 'Caduca pronto',
    statusOk: 'En buen estado',
  },
  db: {
    loading: 'Preparando tus datos…',
    errorTitle: 'No se pudo preparar la base de datos',
    errorBody: 'Cierra la app y vuelve a abrirla. Si el problema continúa, reinstálala.',
  },
} as const;

export type Strings = typeof es;
export const t = es;
