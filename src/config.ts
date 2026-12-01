// Datos del negocio. Edita aquí y vuelve a publicar.
// Los valores entre [CORCHETES] están pendientes.
export const STORE = {
  name: 'DYM TECH',
  city: 'Yaritagua',
  // Número de WhatsApp con código de país, solo dígitos (ej. 584141234567).
  whatsapp: '584245645887',
  address: '[DIRECCIÓN DE LA TIENDA]',
  // Deja vacío lo que no uses; no se mostrará.
  social: {
    instagram: '', // ej. 'https://instagram.com/dymtech'
    facebook: '',
    tiktok: '',
  },
  // Texto de garantía y devoluciones. Vacío = no se muestra.
  warranty: '',
} as const;

/** Precio que corresponde a cada forma de pago. */
export const PAYMENT_METHODS = [
  { id: 'transferencia', label: 'Transferencia bancaria', price: 'max' },
  { id: 'efectivo_usdt', label: 'Efectivo o USDT', price: 'offer' },
] as const;

export type PaymentId = (typeof PAYMENT_METHODS)[number]['id'];

// En toda la tienda se muestra primero el de transferencia y luego el de efectivo / USDT.
export const PRICE_LABEL = {
  max: 'Precio transferencia bancaria',
  offer: 'Precio efectivo / USDT',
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

// En estas categorías el precio de transferencia NO viene del Excel: es el
// precio Krece (efectivo/USDT con las tasas USDT y BCV de Ajustes). Si faltan
// las tasas, se usa el del Excel.
export const RATE_PRICED_CATEGORIES = ['Teléfonos'];
