import { describe, expect, it } from 'vitest';
import { byLabel, findCandidates, onePerGroup, suggestLabels } from '../variants';

const p = (code: string, name: string, variant_group: string | null = null, category = 'Memorias') => ({ code, name, category, variant_group });

describe('variantes', () => {
  it('deja una tarjeta por grupo', () => {
    const l = [p('1', 'A', 'g'), p('2', 'B'), p('3', 'C', 'g'), p('4', 'D', 'h')];
    expect(onePerGroup(l).map((x) => x.code)).toEqual(['1', '2', '4']);
  });
  it('sugiere la palabra que cambia', () => {
    expect(suggestLabels(['MEMORIA SD 16GB MICRODRIVE', 'MEMORIA SD 64GB MICRODRIVE'])).toEqual(['16GB', '64GB']);
    expect(suggestLabels(['MEMORIA SD 16GB MICRODRIVE', 'MEMORIA SD 32GB KINGSTON'])).toEqual(['16GB MICRODRIVE', '32GB KINGSTON']);
  });
  it('ordena 16GB, 32GB, 128GB', () => {
    const l = ['128GB', '16GB', '32GB'].map((variant_label) => ({ variant_label, name: '' }));
    expect(l.sort(byLabel).map((x) => x.variant_label)).toEqual(['16GB', '32GB', '128GB']);
  });
  it('encuentra candidatos en la misma categoría', () => {
    const l = [
      p('01005', 'MEMORIA SD 16GB MICRODRIVE'),
      p('01006', 'MEMORIA SD 32GB KINGSTON'),
      p('01007', 'MEMORIA SD 64GB MICRODRIVE'),
      p('01008', 'MEMORIA SD 32GB MICRODRIVE'),
      p('09000', 'MEMORIA SD 8GB MICRODRIVE', null, 'Otra'),
      p('01009', 'MEMORIA SD 128GB MICRODRIVE', 'ya'),
    ];
    expect(findCandidates(l).map((g) => g.map((x) => x.code))).toEqual([['01005', '01007', '01008']]);
  });
});

import { suggestGroupName } from '../variants';
describe('nombre del grupo', () => {
  it('toma lo que comparten todos', () => {
    expect(suggestGroupName(['MEMORIA SD 16GB MICRODRIVE', 'MEMORIA SD 64GB MICRODRIVE'])).toBe('MEMORIA SD MICRODRIVE');
  });
});
