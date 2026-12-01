// Genera un Excel de ejemplo con la misma estructura del archivo real
// (Toma_de_Inventario_Fisico_Detallado_actualizado.xls) para pruebas.
// Los datos son inventados. Uso: npx tsx scripts/make-sample.ts salida.xls
import * as XLSX from '@e965/xlsx';

export function makeSampleWorkbook(n = 1160): XLSX.WorkBook {
  const deptos = [
    '01 - ALMACENAMIENTO', '02 - FORROS', '03 - VIDRIO TEMPLADO', '04 - VIDRIO CERAMICA', '05 - AUDIFONOS',
    '06 - CABLES Y CARGADORES', '07 - COMPUTACION', '08 - CORNETAS', '09 - TECNOLOGIA VARIADA', '10 - COSMETICOS',
    '11 - SEGURIDAD', '12 - VIDRIO TEMPLADO NEON', '13 - TELEFONOS', '14 - PROTECTOR', '15 - MQ', '16 - ZM',
  ];
  const header = ['Código', 'Nombre', 'Referencia', 'Dpto. Descrip.', 'Existencia Actual', 'Reposición', 'Und. Princ.',
    'Dep. 01', 'Costo Unitario', 'Precio Maximo', 'Precio Oferta', 'Moneda Factor Cambio'];
  const aoa: unknown[][] = [header];
  let total = 0;
  for (let i = 0; i < n; i++) {
    const d = i % deptos.length;
    const code = String(d + 1).padStart(2, '0') + String(Math.floor(i / deptos.length) + 1).padStart(3, '0');
    const max = Math.round((2 + ((i * 37) % 120) + ((i * 7) % 100) / 100) * 100) / 100;
    const offer = Math.round(max * 0.9 * 100) / 100;
    const stock = (i * 13) % 9 - 2; // incluye negativos y ceros
    total += stock;
    aoa.push([code, `Producto de prueba ${i + 1}`, `REF${i}`, deptos[d], stock, 0, 'UND', stock, Math.round(max * 0.6 * 100) / 100, max, offer, 1]);
  }
  // Filas con problemas
  aoa.push(['', 'Producto sin código', '', deptos[0], 1, 0, 'UND', 1, 1, 2, 1, 1]);
  aoa.push(['99001', 'Producto sin precio', '', deptos[8], 2, 0, 'UND', 2, 1, '', '', 1]);
  aoa.push(['99002', 'Oferta mal cargada', '', deptos[8], 2, 0, 'UND', 2, 1, 5, 7, 1]);
  // Fila de totales (sin código)
  aoa.push(['', '', '', '', total, '', '', '', '', '', '', '']);
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Hoja1');
  return wb;
}

if (process.argv[2]) {
  XLSX.writeFile(makeSampleWorkbook(), process.argv[2], { bookType: process.argv[2].endsWith('.xlsx') ? 'xlsx' : 'biff8' });
  console.log('Escrito', process.argv[2]);
}
