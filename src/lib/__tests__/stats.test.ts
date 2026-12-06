import { describe, expect, it } from 'vitest';
import { normTerm, topTerms, type LogRow } from '../stats';

const r = (id: number, kind: LogRow['kind'], term: string, created_at: string, code: string | null = null, results: number | null = 3): LogRow => ({ id, kind, term, code, results, created_at });

describe('estadísticas', () => {
  it('normaliza el texto', () => expect(normTerm('  Memoria   SD ')).toBe('memoria sd'));
  it('agrupa y ordena por veces; guarda lo más reciente', () => {
    const rows = [
      r(3, 'busqueda', 'cargador', '2026-12-05T03:00:00Z', null, 0),
      r(2, 'busqueda', 'memoria', '2026-12-05T02:00:00Z'),
      r(1, 'busqueda', 'cargador', '2026-12-05T01:00:00Z', null, 4),
      r(4, 'consulta', 'forro', '2026-12-05T01:00:00Z', '02001'),
    ];
    const t = topTerms(rows, 'busqueda');
    expect(t.map((x) => [x.term, x.count, x.results])).toEqual([['cargador', 2, 0], ['memoria', 1, 3]]);
    expect(topTerms(rows, 'consulta')[0].code).toBe('02001');
  });
});
