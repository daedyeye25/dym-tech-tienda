// Arma el mensaje del pedido para WhatsApp. Todo lo que escribe el cliente
// pasa por clean(): sin caracteres de control, sin formato de WhatsApp
// (* _ ~ `) para que no pueda alterar el mensaje, y con largo máximo.

import { PAYMENT_METHODS, STORE, type CourierId, type PaymentId } from '../config';
import { usd } from './format';

export interface OrderLine {
  code: string;
  name: string;
  qty: number;
  unit: number; // precio unitario según forma de pago
}

export interface Customer {
  name: string;
  phone: string;
  idNumber?: string; // cédula (obligatoria para envíos)
}

export type Delivery =
  | { type: 'pickup' }
  | { type: 'shipping'; courier: CourierId; state: string; agency: string };

/** Producto agotado por el que el cliente pregunta (sin precio). */
export interface ConsultaLine {
  code: string;
  name: string;
  qty: number;
}

export interface Order {
  customer: Customer;
  lines: OrderLine[];
  consultas?: ConsultaLine[];
  payment: PaymentId;
  delivery: Delivery;
}

// Caracteres de control y de dirección de texto (pueden "esconder" contenido).
const CONTROL = new RegExp("[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]", "g");

export function clean(s: string | undefined, max = 120): string {
  return (s ?? '')
    .replace(CONTROL, ' ')
    .replace(/[*_~`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export function cleanPhone(s: string): string {
  return (s ?? '').replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '').slice(0, 16);
}

/** Teléfono venezolano (0414…, 11 dígitos) o internacional (+58…, 10 a 15 dígitos). */
export function isValidPhone(s: string): boolean {
  const digits = cleanPhone(s).replace('+', '');
  return digits.length >= 10 && digits.length <= 15;
}

export const orderTotal = (lines: OrderLine[]) =>
  Math.round(lines.reduce((t, l) => t + l.qty * l.unit, 0) * 100) / 100;

function lineText(l: OrderLine, nameMax: number | null): string {
  const code = clean(l.code, 20);
  // Formato compacto (sin nombre ni símbolos especiales) para pedidos muy largos.
  if (nameMax === null) return `- ${l.qty} x cód. ${code} = ${usd(l.qty * l.unit)}`;
  return `• ${l.qty} x ${clean(l.name, nameMax)} (cód. ${code}) — ${usd(l.unit)} c/u = ${usd(l.qty * l.unit)}`;
}

export function paymentLabel(id: PaymentId): string {
  const pay = PAYMENT_METHODS.find((p) => p.id === id);
  if (!pay) return '';
  return pay.label;
}

function consultaText(l: ConsultaLine, nameMax: number | null): string {
  const code = clean(l.code, 20);
  if (nameMax === null) return `- ${l.qty} x cód. ${code}`;
  return `• ${l.qty} x ${clean(l.name, nameMax)} (cód. ${code})`;
}

export function buildMessage(order: Order, nameMax: number | null = 120): string {
  const c = order.customer;
  const consultas = order.consultas ?? [];
  // Solo consultas de productos agotados: no hay pago ni entrega todavía.
  if (!order.lines.length) {
    const out = ['🔎 *Consulta de disponibilidad — DYM TECH*', `👤 Cliente: ${clean(c.name, 80)}`, `📞 Teléfono: ${cleanPhone(c.phone)}`];
    out.push('*Productos agotados que me interesan* (¿cuándo llegan?):');
    for (const l of consultas) out.push(consultaText(l, nameMax));
    out.push('¡Gracias! Quedo atento a la disponibilidad o fecha de llegada.');
    return out.join('\n');
  }
  const out: string[] = [
    '🛒 *Nuevo pedido — DYM TECH*',
    `👤 Cliente: ${clean(c.name, 80)}`,
    `📞 Teléfono: ${cleanPhone(c.phone)}`,
  ];
  const idn = clean(c.idNumber, 20);
  if (idn) out.push(`🆔 Cédula: ${idn}`);
  out.push('*Productos:*');
  for (const l of order.lines) out.push(lineText(l, nameMax));
  out.push(`💳 Pago: ${paymentLabel(order.payment)}`);
  out.push(`💰 *Total productos: ${usd(orderTotal(order.lines))}*`);
  if (consultas.length) {
    out.push('🔎 *Además consulto disponibilidad o fecha de llegada de:*');
    for (const l of consultas) out.push(consultaText(l, nameMax));
  }
  const d = order.delivery;
  if (d.type === 'pickup') {
    out.push('🏬 Entrega: Retiro en tienda (Yaritagua)');
    if (!STORE.address.startsWith('[')) out.push(`📍 ${STORE.address}`);
  } else {
    out.push(`🚚 Entrega: Envío por ${clean(d.courier, 10)}`);
    out.push(`📍 Estado: ${clean(d.state, 40)}`);
    out.push(`🏢 Agencia: ${clean(d.agency, 150)}`);
    out.push('⚠️ Envío por cotizar');
  }
  out.push(d.type === 'pickup' ? '¡Gracias! Quedo atento a la confirmación.' : '¡Gracias! Quedo atento a la cotización.');
  return out.join('\n');
}

/** Largo máximo seguro del enlace (algunos navegadores y teléfonos fallan con más). */
export const MAX_URL = 4000;

export interface WhatsAppLink {
  url: string;
  message: string;
  /** Se acortaron los nombres de los productos. */
  shortened: boolean;
  /** Ni acortado cabe: hay que copiar el mensaje y pegarlo en el chat. */
  tooLong: boolean;
}

/** Devuelve el enlace. Si es muy largo, acorta los nombres y, si hace falta, deja solo el código. */
export function buildWhatsAppLink(phone: string, order: Order): WhatsAppLink {
  // Se usa api.whatsapp.com y no wa.me: la redirección de wa.me convierte
  // los emojis (🛒 👤 📞…) en "�". Comprobado el 2026-12-01.
  const base = `https://api.whatsapp.com/send?phone=${phone.replace(/\D/g, '')}`;
  for (const nameMax of [120, 40, 20, null] as const) {
    const message = buildMessage(order, nameMax);
    const url = `${base}&text=${encodeURIComponent(message)}`;
    if (url.length <= MAX_URL) return { url, message, shortened: nameMax !== 120, tooLong: false };
  }
  return { url: base, message: buildMessage(order), shortened: false, tooLong: true };
}
