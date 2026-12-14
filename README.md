# DYM TECH — Tienda web

Catálogo en línea de DYM TECH (Yaritagua, Venezuela). El cliente arma un carrito y envía el pedido por WhatsApp. El dueño entra a `/admin`, sube cada día el Excel de inventario y agrega fotos y descripciones.

- **Sitio:** GitHub Pages (archivos estáticos, gratis).
- **Backend:** Supabase Free: login del admin, base de datos Postgres e imágenes.
- **Código:** Vite + React + TypeScript. Rutas con `#` (HashRouter), así que funciona en Pages sin trucos de 404.

> La guía paso a paso para dejarlo publicado desde cero está en [docs/GUIA.md](docs/GUIA.md).

## Reglas importantes

- **Costo Unitario es confidencial.** El Excel se lee en el navegador con SheetJS y solo se extraen Código, Nombre, Dpto. Descrip., Existencia Actual, Precio Maximo, Precio Oferta y Costo Unitario (`src/lib/excel.ts`). El costo nunca va en `products` (que el público lee): se guarda aparte en `product_costs`, una tabla sin ningún permiso para `anon` y con RLS solo para admins. La tienda nunca la consulta; solo la usa la pestaña **Utilidad** del panel (costo, precio, utilidad y margen). Probado en `supabase/tests/rls_test.sql`.
- **En el repo solo va la clave pública (`anon`).** La `service_role` no se usa en ningún lado.
- **RLS en todas las tablas.** El público solo puede leer productos visibles *con al menos una imagen*. Todo lo demás exige ser admin (tabla `admins`). Probado en `supabase/tests/rls_test.sql`.
- Los productos sin fotos solo los ve el admin. Aparecen en la tienda en cuanto tienen una imagen (se puede cambiar en Admin > Ajustes).

## Correr en local

Requisitos: Node 22.

```bash
npm install
cp .env.example .env.local   # completa URL y anon key de Supabase
npm run dev                  # http://localhost:5173
```

Otros comandos:

```bash
npm test          # pruebas (lectura del Excel, mensaje de WhatsApp)
npm run build     # compila a dist/
node --experimental-strip-types scripts/resumen-carga.ts "Toma de Inventario.xls"
                  # muestra el resumen de una carga sin tocar la base
```

### Variables de entorno

| Variable | Qué es |
|---|---|
| `VITE_SUPABASE_URL` | URL del proyecto (Supabase > Project Settings > API) |
| `VITE_SUPABASE_ANON_KEY` | Clave pública `anon` (nunca la `service_role`) |
| `VITE_SITE_URL` | URL pública terminada en `/`, para Open Graph. En GitHub Actions se calcula sola |

En GitHub van como **Variables** del repositorio (Settings > Secrets and variables > Actions > Variables), no como secretos: la anon key es pública por diseño y la protege RLS.

## Datos del negocio

WhatsApp, dirección, redes sociales y texto de garantía están en [`src/config.ts`](src/config.ts). Edita, haz commit y se publica solo.

## Estructura

```
supabase/schema.sql        tablas, RLS, función de carga, bucket de imágenes
supabase/tests/            pruebas de RLS contra un Postgres local
src/lib/excel.ts           lectura del Excel y vista previa de la carga
src/lib/whatsapp.ts        armado y saneado del mensaje del pedido
src/lib/images.ts          ÚNICO módulo que sabe dónde viven las imágenes
src/lib/cart.ts            carrito en localStorage, revalida stock
src/pages/                 tienda pública
src/pages/admin/           panel de administración
.github/workflows/         publicar en Pages y mantener Supabase activo
```

## Carga diaria del Excel

1. Admin > Cargar Excel: arrastrar el `.xls`/`.xlsx`.
2. Vista previa: cuántos se crean, actualizan o quedan sin stock, y filas con problemas (código vacío, precio vacío, oferta mayor al máximo, código repetido).
3. Confirmar. Se aplica en una sola transacción con la función `apply_inventory`:
   - Actualiza solo nombre, categoría, stock y precios. No toca imágenes, descripción, marca, especificaciones, destacado ni visibilidad.
   - Los que no vienen en el Excel quedan con stock 0 y marcados como "no presentes". No se borran.
   - Guarda un registro en el historial (fecha, archivo, cantidades). El archivo no se guarda.

## Imágenes y espacio

- Se comprimen en el navegador a WebP: miniatura ~400 px (≤ 30 KB) para listados y grande ~1000 px (≤ 120 KB) para la página del producto. Máximo 4 por producto.
- Caché de 1 año (cada imagen tiene nombre único) y `loading="lazy"`.
- El panel muestra el espacio usado contra 1 GB.
- **Plan B:** si se queda corto, mover a Cloudflare R2 (10 GB gratis, sin cobro por descarga). Solo hay que cambiar `src/lib/images.ts`.

## Mantener Supabase activo

Supabase Free pausa el proyecto tras 1 semana sin uso. El workflow `keepalive.yml` hace una lectura cada 3 días.

GitHub **desactiva los workflows programados si el repo pasa 60 días sin commits**. Si te pasa, entra a Actions > "Mantener Supabase activo" > Enable workflow. Alternativa sin mantenimiento: un monitor de uptime gratuito (por ejemplo UptimeRobot o cron-job.org) que cada día haga un GET a:

```
https://TU-PROYECTO.supabase.co/rest/v1/products?select=code&limit=1
Cabecera: apikey: TU_ANON_KEY
```

## Nota sobre SheetJS

Se usa el paquete `@e965/xlsx`, una copia publicada en npm de SheetJS 0.20.3 (el paquete `xlsx` de npm está congelado en 0.18.5 con fallos conocidos). Si prefieres la fuente oficial: `npm i https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz` y cambia el import en `src/lib/excel.ts`.
