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
  { id: 'efectivo', label: 'Efectivo', price: 'offer' },
  { id: 'usdt', label: 'USDT', price: 'offer' },
] as const;

export type PaymentId = (typeof PAYMENT_METHODS)[number]['id'];

// En toda la tienda se muestra primero el de transferencia y luego el de efectivo / USDT.
export const PRICE_LABEL = {
  max: 'Precio transferencia bancaria',
  offer: 'Precio efectivo / USDT',
} as const;

export const PAGE_SIZE = 24;
