import { describe, expect, it } from 'vitest';
import { buildMessage, buildWhatsAppLink, clean, isValidPhone, type Order } from '../whatsapp';

const order: Order = {
  customer: { name: 'Ana *Pérez*', phone: '0414-123.45.67' },
  lines: [
    { code: '06049', name: 'Cable USB Micro HI-TREEK', qty: 2, unit: 3 },
    { code: '01003', name: 'Pendrive 16GB Microdrive', qty: 1, unit: 8.4 },
  ],
  payment: 'efectivo_usdt',
  delivery: { type: 'shipping', courier: 'ZOOM', state: 'Yaracuy', agency: 'ZOOM San Felipe\nCentro' },
};

describe('mensaje de WhatsApp', () => {
  it('tiene el formato acordado', () => {
    const m = buildMessage(order);
    expect(m).toContain('• 2 x Cable USB Micro HI-TREEK (cód. 06049) — $3.00 c/u = $6.00');
    expect(m).toContain('💰 *Total productos: $14.40*');
    expect(m).toContain('👤 Cliente: Ana Pérez');
    expect(m).toContain('🚚 Entrega: Envío por ZOOM');
    expect(m).toContain('🏢 Agencia: ZOOM San Felipe Centro');
    expect(m).toContain('💳 Pago: Efectivo o USDT');
    expect(m).toContain('⚠️ Envío por cotizar');
  });
  it('retiro en tienda', () => {
    const m = buildMessage({ ...order, delivery: { type: 'pickup' } });
    expect(m).toContain('Retiro en tienda (Yaritagua)');
    expect(m).not.toContain('Envío por cotizar');
  });
  it('sanitiza', () => {
    expect(clean('a' + String.fromCharCode(0) + 'b' + String.fromCharCode(0x202e) + '*c*_d_')).toBe('a b cd');
    expect(isValidPhone('0414-1234567')).toBe(true);
    expect(isValidPhone('+58 414 1234567')).toBe(true);
    expect(isValidPhone('12345')).toBe(false);
  });
  it('acorta pedidos muy largos', () => {
    const lines = Array.from({ length: 60 }, (_, i) => ({ code: String(i).padStart(5, '0'), name: 'Producto con un nombre bastante largo número ' + i, qty: 1, unit: 1 }));
    const link = buildWhatsAppLink('584140000000', { ...order, lines });
    expect(link.shortened).toBe(true);
    expect(link.url.length).toBeLessThanOrEqual(4000);
    expect(link.url.startsWith('https://api.whatsapp.com/send?phone=584140000000&text=')).toBe(true);
    expect(decodeURIComponent(link.url.split('&text=')[1])).toContain('Total productos: $60.00');
  });
  it('si ni acortado cabe, pide copiar el mensaje', () => {
    const lines = Array.from({ length: 300 }, (_, i) => ({ code: String(i).padStart(5, '0'), name: 'x', qty: 1, unit: 1 }));
    const link = buildWhatsAppLink('584140000000', { ...order, lines });
    expect(link.tooLong).toBe(true);
    expect(link.url).toBe('https://api.whatsapp.com/send?phone=584140000000');
    expect(link.message).toContain('Total productos: $300.00');
  });
});
