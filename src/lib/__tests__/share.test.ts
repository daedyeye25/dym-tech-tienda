import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('window', { location: { origin: 'https://daedyeye25.github.io', pathname: '/dym-tech-tienda/', search: '?v=abc', hash: '#/x' } });
const { contactLink, productUrl, shareLink, shareText } = await import('../share');

describe('compartir por WhatsApp', () => {
  const p = { code: '01004', name: 'HONOR CHOICE T10 (4/64)', price_max: 38, price_offer: 32 };
  it('el enlace del producto es limpio', () => {
    expect(productUrl('01004')).toBe('https://daedyeye25.github.io/dym-tech-tienda/#/producto/01004');
  });
  it('el texto pone primero transferencia y luego divisa', () => {
    const t = shareText(p);
    expect(t.indexOf('Transferencia')).toBeLessThan(t.indexOf('Divisa'));
    expect(t).toContain('HONOR CHOICE T10 (4/64)');
    expect(t).toContain('#/producto/01004');
    expect(t).not.toMatch(/efectivo/i);
  });
  it('compartir no lleva número (la persona escoge el chat)', () => {
    expect(shareLink(p).startsWith('https://api.whatsapp.com/send?text=')).toBe(true);
  });
  it('contacto va al número de la tienda y menciona el producto si lo hay', () => {
    expect(contactLink().startsWith('https://api.whatsapp.com/send?phone=584125032900&text=')).toBe(true);
    expect(decodeURIComponent(contactLink({ code: '01004', name: 'HONOR' }))).toContain('HONOR');
  });
});
