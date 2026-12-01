// Muestra en consola el mismo resumen que ve el admin antes de confirmar una carga,
// sin tocar la base de datos. Uso:
//   node --experimental-strip-types scripts/resumen-carga.ts "Toma de Inventario.xls"
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { buildPreview, parseInventoryBuffer, PROBLEM_LABEL } from '../src/lib/excel.ts';

const file = process.argv[2];
if (!file) {
  console.error('Indica la ruta del Excel.');
  process.exit(1);
}
const res = parseInventoryBuffer(readFileSync(file));
const preview = buildPreview(res.rows, []); // base vacía = primera carga
const soldOut = res.rows.filter((r) => r.stock <= 0).length;
const noPrice = res.rows.filter((r) => r.price_max === null || r.price_offer === null).length;

console.log(`Archivo: ${basename(file)}`);
console.log(`Productos leídos: ${res.rows.length}${res.ignoredTotalsRow ? ' (fila de totales ignorada)' : ''}`);
console.log(`Se crearán: ${preview.toCreate.length} · Se actualizarán: ${preview.toUpdate.length} · Sin cambios: ${preview.unchanged} · Quedarán sin stock: ${preview.toZero.length}`);
console.log(`Agotados en el archivo (stock <= 0): ${soldOut} · Sin precio: ${noPrice}`);
console.log(`Categorías (${res.categories.length}):`);
for (const c of res.categories) console.log(`  - ${c}: ${res.rows.filter((r) => r.category === c).length}`);
console.log(`Filas con problemas: ${res.problems.length}`);
for (const p of res.problems.slice(0, 50)) console.log(`  fila ${p.row} · ${p.code || '(sin código)'} · ${p.name} · ${PROBLEM_LABEL[p.kind]}: ${p.detail}`);
console.log(`Columnas enviadas a la base: ${Object.keys(res.rows[0] ?? {}).join(', ')}`);
