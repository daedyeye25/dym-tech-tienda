import { describe, expect, it } from 'vitest';
import * as XLSX from '@e965/xlsx';
import { buildPreview, cleanCategory, parseInventoryBuffer, parseNumber } from '../excel.ts';
import { makeSampleWorkbook } from '../../../scripts/make-sample.ts';

function roundtrip(wb: XLSX.WorkBook, bookType: 'biff8' | 'xlsx') {
  const out = XLSX.write(wb, { bookType, type: 'array' }) as ArrayBuffer;
  return parseInventoryBuffer(out);
}

describe('cleanCategory', () => {
  it('quita el prefijo y capitaliza', () => {
    expect(cleanCategory('06 - CABLES Y CARGADORES')).toBe('Cables y Cargadores');
    expect(cleanCategory('15 - MQ')).toBe('MQ');
    expect(cleanCategory('12 - VIDRIO TEMPLADO NEON')).toBe('Vidrio Templado Neón');
    expect(cleanCategory('05 - AUDIFONOS')).toBe('Audífonos');
    expect(cleanCategory('')).toBe('Sin categoría');
  });
});

describe('parseNumber', () => {
  it('entiende formatos comunes', () => {
    expect(parseNumber(3)).toBe(3);
    expect(parseNumber('12,50')).toBe(12.5);
    expect(parseNumber('1.234,56')).toBe(1234.56);
    expect(parseNumber('1,234.56')).toBe(1234.56);
    expect(parseNumber('$ 3.00')).toBe(3);
    expect(parseNumber('')).toBeNull();
  });
});

describe('lectura del Excel', () => {
  for (const bookType of ['biff8', 'xlsx'] as const) {
    it(`lee ${bookType === 'biff8' ? '.xls' : '.xlsx'} y descarta Costo Unitario`, () => {
      const res = roundtrip(makeSampleWorkbook(), bookType);
      expect(res.rows.length).toBe(1162); // 1160 + sin precio + oferta mayor
      expect(res.ignoredTotalsRow).toBe(true);
      expect(res.rows[0].code).toBe('01001');
      expect(res.categories).toHaveLength(16);
      for (const r of res.rows) {
        expect(Object.keys(r).sort()).toEqual(['category', 'code', 'name', 'price_max', 'price_offer', 'stock']);
      }
      expect(JSON.stringify(res)).not.toMatch(/costo/i);
      const kinds = res.problems.map((p) => p.kind).sort();
      expect(kinds).toEqual(['oferta_mayor', 'sin_codigo', 'sin_precio']);
    });
  }

  it('conserva ceros a la izquierda cuando el código es numérico con formato 00000', () => {
    const ws = XLSX.utils.aoa_to_sheet([
      ['Código', 'Nombre', 'Dpto. Descrip.', 'Existencia Actual', 'Costo Unitario', 'Precio Maximo', 'Precio Oferta'],
      [1001, 'Pendrive', '01 - ALMACENAMIENTO', 3, 2, 5, 4],
    ]);
    ws['A2'].z = '00000';
    delete ws['A2'].w;
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'H');
    const res = roundtrip(wb, 'biff8');
    expect(res.rows[0].code).toBe('01001');
  });
});

describe('vista previa', () => {
  it('cuenta crear, actualizar, sin cambios y a cero', () => {
    const rows = [
      { code: 'A', name: 'a', category: 'X', stock: 1, price_max: 2, price_offer: 1 },
      { code: 'B', name: 'b', category: 'X', stock: 1, price_max: 2, price_offer: 1 },
      { code: 'C', name: 'c', category: 'X', stock: 0, price_max: 2, price_offer: 1 },
    ];
    const existing = [
      { code: 'A', name: 'a', category: 'X', stock: 1, price_max: 2, price_offer: 1, in_last_upload: true },
      { code: 'B', name: 'b viejo', category: 'X', stock: 1, price_max: 2, price_offer: 1, in_last_upload: true },
      { code: 'D', name: 'd', category: 'X', stock: 4, price_max: 2, price_offer: 1, in_last_upload: true },
      { code: 'E', name: 'e', category: 'X', stock: 0, price_max: 2, price_offer: 1, in_last_upload: false },
    ];
    const p = buildPreview(rows, existing);
    expect(p.toCreate.map((r) => r.code)).toEqual(['C']);
    expect(p.toUpdate.map((r) => r.code)).toEqual(['B']);
    expect(p.unchanged).toBe(1);
    expect(p.toZero.map((r) => r.code)).toEqual(['D']);
    expect(p.soldOutInFile).toBe(1);
  });

  it('detecta cambios de nombre y pausa solo los que tienen fotos', () => {
    const rows = [
      { code: 'A', name: 'Cable  USB', category: 'X', stock: 1, price_max: 2, price_offer: 1 },
      { code: 'B', name: 'Forro iPhone 15', category: 'X', stock: 1, price_max: 2, price_offer: 1 },
      { code: 'C', name: 'Mouse nuevo', category: 'X', stock: 1, price_max: 2, price_offer: 1 },
    ];
    const img = [{}];
    const existing = [
      { code: 'A', name: 'cable usb', category: 'X', stock: 1, price_max: 2, price_offer: 1, in_last_upload: true, images: img },
      { code: 'B', name: 'Forro iPhone 14', category: 'X', stock: 1, price_max: 2, price_offer: 1, in_last_upload: true, images: img },
      { code: 'C', name: 'Mouse', category: 'X', stock: 1, price_max: 2, price_offer: 1, in_last_upload: true, images: [] },
    ];
    const p = buildPreview(rows, existing);
    expect(p.renamed).toEqual([
      { code: 'B', oldName: 'Forro iPhone 14', newName: 'Forro iPhone 15', paused: true },
      { code: 'C', oldName: 'Mouse', newName: 'Mouse nuevo', paused: false },
    ]);
  });
});
