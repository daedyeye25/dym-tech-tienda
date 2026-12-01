import { describe, expect, it } from 'vitest';
import { parseCodes } from '../../pages/admin/SameImage';

describe('parseCodes', () => {
  it('separa por coma, espacio, punto y coma y líneas, sin repetidos', () => {
    expect(parseCodes(' 01001, 01002;01003\n01001  02002 ')).toEqual(['01001', '01002', '01003', '02002']);
    expect(parseCodes('  ')).toEqual([]);
  });
});
