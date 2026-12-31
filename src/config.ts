// Datos del negocio. Edita aquí y vuelve a publicar.
// Los valores entre [CORCHETES] están pendientes.
export const STORE = {
  name: 'DYM TECH',
  legalName: 'DYM TECH C.A.',
  rif: 'J-50172971-9',
  city: 'Yaritagua',
  // Número de WhatsApp con código de país, solo dígitos (ej. 584141234567).
  whatsapp: '584125032900',
  address: 'Carrera 18 esquina Calle 17, Sector San José, Yaritagua, Edo. Yaracuy',
  // Enlace al pin de la tienda en Google Maps.
  mapsUrl: 'https://maps.app.goo.gl/ktgFqFeNFehFWApn7',
  // Deja vacío lo que no uses; no se mostrará.
  social: {
    instagram: 'https://www.instagram.com/dym_tech/',
    facebook: '',
    tiktok: '',
  },
  // Ficha de la tienda en Google (calificación y reseñas), tomada de su perfil el 2026-12-09.
  googleUrl: 'https://share.google/zDvhcLCZgdY3Wj0cg',
  googleRating: { score: '4.9', count: 9 },
  // Horario según Google. days: 0 = domingo ... 6 = sábado; horas en formato 24 h, hora de Venezuela.
  hours: [
    { label: 'Lunes a sábado', days: [1, 2, 3, 4, 5, 6], open: '08:00', close: '17:00' },
    { label: 'Domingo', days: [0], open: '08:00', close: '13:00' },
  ],
  // Dato de respaldo (Daniel 2026-12-09). Vacío = no se muestra.
  shipped: 'Más de 2.000 productos enviados por MRW y ZOOM',
  // Texto de garantía y devoluciones. Vacío = no se muestra.
  warranty: '',
} as const;

/** Precio que corresponde a cada forma de pago. */
export const PAYMENT_METHODS = [
  { id: 'transferencia', label: 'Transferencia bancaria', price: 'max' },
  { id: 'efectivo_usdt', label: 'Divisa o USDT', price: 'offer' },
] as const;

export type PaymentId = (typeof PAYMENT_METHODS)[number]['id'];

// En toda la tienda se muestra primero el de transferencia y luego el de divisa / USDT.
export const PRICE_LABEL = {
  max: 'Precio transferencia bancaria',
  offer: 'Precio divisa / USDT',
} as const;

export const PAGE_SIZE = 24;

/** Empresas de encomienda para envíos nacionales y su buscador oficial de agencias. */
export const COURIERS = [
  { id: 'MRW', label: 'MRW', finder: 'https://mrwve.com/mi-envio#agencias' },
  { id: 'ZOOM', label: 'ZOOM', finder: 'https://zoom.red/consulta-de-oficinas-personas/' },
] as const;

export type CourierId = (typeof COURIERS)[number]['id'];

// Krece: el cliente escoge la inicial (sobre el precio de transferencia) y el
// número de cuotas. Cuota = (precio − inicial) ÷ divisor. El divisor es menor
// que el número de cuotas porque incluye el costo del financiamiento.
// Cambia estos números si Krece cambia sus condiciones.
export const KRECE = {
  minPct: 30,
  maxPct: 50,
  stepPct: 5,
  plans: [
    { installments: 3, divisor: 2.5 },
    { installments: 6, divisor: 4 },
  ],
};

/**
 * Cashea (reglas oficiales de cashea.app, consultadas 2026-12-09): 3 cuotas quincenales sin interés;
 * la inicial depende del nivel del cliente en la app (el que muestra su perfil). Compra mínima $25.
 */
export const CASHEA = {
  installments: 3,
  minPurchase: 25,
  levels: [
    { level: 1, name: 'Semilla', pct: 60 },
    { level: 2, name: 'Raíz', pct: 50 },
    { level: 3, name: 'Hoja', pct: 40 },
    { level: 4, name: 'Tronco', pct: 40 },
    { level: 5, name: 'Árbol', pct: 40 },
    { level: 6, name: 'Araguaney', pct: 40 },
  ],
};

/** Opiniones reales de clientes en Google (texto tal como lo escribieron; nombre abreviado). */
export const REVIEWS = [
  { name: 'Romyth M.', text: 'Exelente tienda, buena atención, buenos precios.' },
  { name: 'Juan Pablo C.', text: 'Excelente lugar de tecnología bueno empleados buenos productos y buenos precios, tiene mucha variedad en sus productos' },
  { name: 'José M.', text: 'Buena atención y buenos precios' },
] as const;

/**
 * Recargas Zinli (tarifas de Daniel, 2026-12-07): comisión sobre el monto a recargar.
 * En Bs, 10 % por debajo de $100 y 8 % desde $100. En divisa o USDT, 5 % desde $20.
 */
export const ZINLI = {
  name: 'Recargas Zinli', // nombre en el menú de categorías
  path: '/zinli',
  bs: { pct: 10, pctFrom100: 8 },
  usd: { pct: 5, min: 20 },
  /** El total en Bs usa el USDT de alcambio.app: el más alto entre compra y venta (decidido por Daniel). Con más de estas horas sin actualizar, no se muestra. */
  rateMaxHours: 48,
  /** Se consulta al entrar al simulador; si tarda más de esto, se usa la última guardada. */
  rateUrl: 'https://api.alcambio.app/graphql',
  rateWaitMs: 6000,
  suggestions: [20, 50, 100, 200],
  max: 10000,
};
