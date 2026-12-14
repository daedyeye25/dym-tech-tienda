// Lectura del Excel diario de inventario, 100 % en el navegador.
// Solo se extraen las columnas permitidas (lista blanca); las demás se descartan.
// "Costo Unitario" es confidencial: se lee APARTE (ParseResult.costs, nunca en
// InventoryRow) y solo viaja a la tabla privada product_costs (solo admin).

import * as XLSX from '@e965/xlsx';

export interface InventoryRow {
  code: string;
  name: string;
  category: string;
  stock: number;
  price_max: number | null;
  price_offer: number | null;
}

export type ProblemKind = 'sin_codigo' | 'sin_nombre' | 'sin_precio' | 'oferta_mayor' | 'duplicado' | 'stock_invalido';

export interface RowProblem {
  row: number; // número de fila en Excel (1 = primera fila)
  code: string;
  name: string;
  kind: ProblemKind;
  detail: string;
}

export interface ParseResult {
  rows: InventoryRow[];
  problems: RowProblem[];
  categories: string[];
  ignoredTotalsRow: boolean;
  /** Costo Unitario por código (confidencial). Vacío si el Excel no trae la columna. */
  costs: CostRow[];
}

export interface CostRow {
  code: string;
  cost: number;
}

export const PROBLEM_LABEL: Record<ProblemKind, string> = {
  sin_codigo: 'Código vacío',
  sin_nombre: 'Nombre vacío',
  sin_precio: 'Precio vacío',
  oferta_mayor: 'Oferta mayor al máximo',
  duplicado: 'Código repetido',
  stock_invalido: 'Existencia no numérica',
};

/** Normaliza un encabezado: minúsculas, sin acentos ni signos. */
export function normHeader(v: unknown): string {
  return String(v ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Columnas que SÍ leemos. Todo lo demás se ignora.
const COLUMNS = {
  code: ['codigo', 'cod', 'codigo producto'],
  name: ['nombre', 'descripcion', 'nombre producto'],
  category: ['dpto descrip', 'dpto descripcion', 'departamento', 'categoria'],
  stock: ['existencia actual', 'existencia'],
  price_max: ['precio maximo', 'precio max'],
  price_offer: ['precio oferta'],
} as const;

type ColKey = keyof typeof COLUMNS;

// Opcional: si falta, la carga sigue y los costos guardados no cambian.
const COST_COLUMN = ['costo unitario', 'costo unit', 'costo'];

// El sistema exporta sin acentos; los ponemos para mostrar bonito.
const ACCENTS: Record<string, string> = {
  audifonos: 'audífonos', computacion: 'computación', cosmeticos: 'cosméticos', tecnologia: 'tecnología',
  telefonos: 'teléfonos', ceramica: 'cerámica', neon: 'neón', camaras: 'cámaras', electronica: 'electrónica',
  accesorios: 'accesorios', bateria: 'batería', baterias: 'baterías', proteccion: 'protección',
};

const SMALL_WORDS = new Set(['y', 'de', 'del', 'la', 'las', 'el', 'los', 'en', 'con', 'para', 'e', 'o']);

/** "06 - CABLES Y CARGADORES" -> "Cables y Cargadores". "MQ" y "ZM" se quedan en mayúsculas. */
export function cleanCategory(raw: unknown): string {
  const s = String(raw ?? '')
    .replace(/^\s*\d+\s*[-–.:]?\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s) return 'Sin categoría';
  return s
    .split(' ')
    .map((w, i) => {
      const raw = w.toLocaleLowerCase('es');
      const lower = ACCENTS[raw] ?? raw;
      if (i > 0 && SMALL_WORDS.has(lower)) return lower;
      if (w.length <= 2 && /^[A-ZÑ]+$/.test(w)) return w; // siglas: MQ, ZM
      return lower.charAt(0).toLocaleUpperCase('es') + lower.slice(1);
    })
    .join(' ');
}

/** Convierte números del Excel: 12, "12", "12,50", "1.234,56", "$ 3.00". */
export function parseNumber(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v).replace(/[^\d.,-]/g, '');
  if (!s || s === '-') return null;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.'); // 1.234,56
  else s = s.replace(/,/g, ''); // 1,234.56
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Cadena de una celda tal como se ve en Excel (conserva ceros a la izquierda). */
function cellText(cell: XLSX.CellObject | undefined): string {
  if (!cell) return '';
  if (cell.w !== undefined && cell.w !== null) return String(cell.w).trim();
  if (cell.v === undefined || cell.v === null) return '';
  return String(cell.v).trim();
}

function cellValue(cell: XLSX.CellObject | undefined): unknown {
  return cell ? cell.v : undefined;
}

/** Celdas crudas (objetos de SheetJS) de una hoja, fila por fila. */
export function sheetToCells(ws: XLSX.WorkSheet): (XLSX.CellObject | undefined)[][] {
  if (!ws['!ref']) return [];
  const range = XLSX.utils.decode_range(ws['!ref']);
  const out: (XLSX.CellObject | undefined)[][] = [];
  for (let r = range.s.r; r <= range.e.r; r++) {
    const row: (XLSX.CellObject | undefined)[] = [];
    for (let c = range.s.c; c <= range.e.c; c++) {
      row.push(ws[XLSX.utils.encode_cell({ r, c })] as XLSX.CellObject | undefined);
    }
    out.push(row);
  }
  return out;
}

/** Busca la fila de encabezados en las primeras 30 filas. */
function findHeader(cells: (XLSX.CellObject | undefined)[][]): { index: number; map: Record<ColKey, number>; cost: number } {
  for (let r = 0; r < Math.min(cells.length, 30); r++) {
    const headers = cells[r].map((c) => normHeader(cellText(c)));
    const map = {} as Record<ColKey, number>;
    for (const key of Object.keys(COLUMNS) as ColKey[]) {
      map[key] = headers.findIndex((h) => (COLUMNS[key] as readonly string[]).includes(h));
    }
    if (map.code >= 0 && map.name >= 0) {
      const missing = (Object.keys(map) as ColKey[]).filter((k) => map[k] < 0);
      if (missing.length) {
        throw new Error(`Faltan columnas en el Excel: ${missing.join(', ')}. Revisa que sea el archivo de inventario.`);
      }
      return { index: r, map, cost: headers.findIndex((h) => COST_COLUMN.includes(h)) };
    }
  }
  throw new Error('No encontré la fila de encabezados (Código, Nombre…). ¿Es el archivo de inventario correcto?');
}

/** Lógica de lectura sobre celdas ya extraídas (se usa también en las pruebas). */
export function parseCells(cells: (XLSX.CellObject | undefined)[][]): ParseResult {
  const { index, map, cost: costCol } = findHeader(cells);
  const costs = new Map<string, number>();
  const problems: RowProblem[] = [];
  const byCode = new Map<string, InventoryRow>();
  const firstRowOfCode = new Map<string, number>();
  let ignoredTotalsRow = false;

  for (let r = index + 1; r < cells.length; r++) {
    const row = cells[r];
    if (!row || row.every((c) => cellText(c) === '')) continue;
    const excelRow = r + 1;
    const code = cellText(row[map.code]);
    const name = cellText(row[map.name]).replace(/\s+/g, ' ');

    if (!code) {
      // La fila de totales del final no tiene código ni nombre: se ignora en silencio.
      if (!name) {
        ignoredTotalsRow = true;
      } else {
        problems.push({ row: excelRow, code: '', name, kind: 'sin_codigo', detail: 'Fila descartada' });
      }
      continue;
    }

    const stockRaw = cellValue(row[map.stock]);
    let stock = parseNumber(stockRaw);
    if (stock === null) {
      if (cellText(row[map.stock]) !== '') {
        problems.push({ row: excelRow, code, name, kind: 'stock_invalido', detail: `"${cellText(row[map.stock])}" se toma como 0` });
      }
      stock = 0;
    }
    const priceMax = parseNumber(cellValue(row[map.price_max]));
    const priceOffer = parseNumber(cellValue(row[map.price_offer]));

    if (!name) problems.push({ row: excelRow, code, name, kind: 'sin_nombre', detail: 'Se guarda con el código como nombre' });
    if (priceMax === null || priceOffer === null) {
      const which = [priceMax === null && 'máximo', priceOffer === null && 'oferta'].filter(Boolean).join(' y ');
      problems.push({ row: excelRow, code, name, kind: 'sin_precio', detail: `Falta precio ${which}` });
    }
    if (priceMax !== null && priceOffer !== null && priceOffer > priceMax) {
      problems.push({ row: excelRow, code, name, kind: 'oferta_mayor', detail: `Oferta $${priceOffer} > máximo $${priceMax}` });
    }
    if (byCode.has(code)) {
      problems.push({ row: excelRow, code, name, kind: 'duplicado', detail: `Ya aparece en la fila ${firstRowOfCode.get(code)}; se usa esta última` });
    } else {
      firstRowOfCode.set(code, excelRow);
    }

    if (costCol >= 0) {
      const cost = parseNumber(cellValue(row[costCol]));
      if (cost !== null && cost >= 0) costs.set(code, Math.round(cost * 10000) / 10000);
      else costs.delete(code);
    }

    byCode.set(code, {
      code,
      name: name || code,
      category: cleanCategory(cellText(row[map.category])),
      stock: round2(stock),
      price_max: priceMax === null ? null : round2(priceMax),
      price_offer: priceOffer === null ? null : round2(priceOffer),
    });
  }

  const rows = [...byCode.values()];
  const categories = [...new Set(rows.map((r) => r.category))].sort((a, b) => a.localeCompare(b, 'es'));
  return { rows, problems, categories, ignoredTotalsRow, costs: [...costs].map(([code, cost]) => ({ code, cost })) };
}

/** Lee un archivo .xls / .xlsx (primera hoja) en el navegador. */
export async function parseInventoryFile(file: File): Promise<ParseResult> {
  const buf = await file.arrayBuffer();
  return parseInventoryBuffer(buf);
}

export function parseInventoryBuffer(buf: ArrayBuffer | Uint8Array): ParseResult {
  const wb = XLSX.read(buf, { type: 'array', cellDates: false, cellText: true, cellNF: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) throw new Error('El archivo no tiene hojas.');
  return parseCells(sheetToCells(ws));
}

// ---------------------------------------------------------------------
// Vista previa: compara el Excel con lo que hay en la base de datos.
// ---------------------------------------------------------------------
export interface ExistingProduct {
  code: string;
  name: string;
  category: string;
  stock: number;
  price_max: number | null;
  price_offer: number | null;
  in_last_upload: boolean;
  images?: unknown[];
}

export interface Renamed {
  code: string;
  oldName: string;
  newName: string;
  paused: boolean; // tiene fotos: quedará fuera de la tienda hasta confirmarlas
}

/** Igual que name_key() en Postgres: sin mayúsculas ni espacios repetidos. */
export const nameKey = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

export interface Preview {
  toCreate: InventoryRow[];
  toUpdate: InventoryRow[]; // existen y algo cambió
  unchanged: number; // existen y no cambió nada
  toZero: ExistingProduct[]; // no vienen en el Excel y hoy tienen stock o estaban presentes
  soldOutInFile: number; // vienen con stock <= 0
  renamed: Renamed[]; // existen y el nombre cambió
}

export function buildPreview(rows: InventoryRow[], existing: ExistingProduct[]): Preview {
  const ex = new Map(existing.map((p) => [p.code, p]));
  const inFile = new Set(rows.map((r) => r.code));
  const toCreate: InventoryRow[] = [];
  const toUpdate: InventoryRow[] = [];
  const renamed: Renamed[] = [];
  let unchanged = 0;
  for (const r of rows) {
    const p = ex.get(r.code);
    if (!p) {
      toCreate.push(r);
      continue;
    }
    if (nameKey(p.name) !== nameKey(r.name)) {
      renamed.push({ code: r.code, oldName: p.name, newName: r.name, paused: (p.images?.length ?? 0) > 0 });
    }
    const same =
      p.name === r.name &&
      p.category === r.category &&
      Number(p.stock) === r.stock &&
      numEq(p.price_max, r.price_max) &&
      numEq(p.price_offer, r.price_offer) &&
      p.in_last_upload;
    if (same) unchanged++;
    else toUpdate.push(r);
  }
  const toZero = existing.filter((p) => !inFile.has(p.code) && (Number(p.stock) !== 0 || p.in_last_upload));
  const soldOutInFile = rows.filter((r) => r.stock <= 0).length;
  return { toCreate, toUpdate, unchanged, toZero, soldOutInFile, renamed };
}

function numEq(a: number | null, b: number | null): boolean {
  if (a === null || a === undefined) return b === null;
  if (b === null) return false;
  return Number(a) === b;
}
