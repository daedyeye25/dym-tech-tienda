-- =====================================================================
-- DYM TECH — Esquema de Supabase
-- Ejecutar completo en: Supabase > SQL Editor > New query > Run.
-- Es idempotente: se puede volver a correr sin perder datos.
--
-- Importante: "Costo Unitario" es confidencial. NO va en products (que el
-- público lee): vive aparte en public.product_costs, que solo el admin puede
-- leer o escribir (pedido de Daniel 2026-12-14, para ver la utilidad).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Administradores
-- Solo los usuarios listados aquí pueden escribir. Así, aunque alguien
-- activara por error el registro público, un usuario nuevo no tendría
-- permisos de escritura.
-- ---------------------------------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------------
-- Productos
-- ---------------------------------------------------------------------
create table if not exists public.products (
  code            text primary key,                 -- "Código" (texto, conserva ceros a la izquierda)
  name            text not null,                    -- "Nombre"
  category        text not null default 'Sin categoría', -- "Dpto. Descrip." sin el prefijo numérico
  stock           numeric(12, 2) not null default 0,-- "Existencia Actual" (<= 0 es agotado)
  price_max       numeric(12, 2),                   -- "Precio Maximo"  -> Precio transferencia bancaria (USD)
  price_offer     numeric(12, 2),                   -- "Precio Oferta"  -> Precio efectivo / USDT (USD)
  -- Datos que agrega el admin a mano (la carga del Excel NUNCA los toca)
  description     text not null default '',
  brand           text not null default '',
  specs           jsonb not null default '[]'::jsonb, -- [{ "k": "Capacidad", "v": "16 GB" }]
  images          jsonb not null default '[]'::jsonb, -- [{ "id", "thumb", "large", "bytes" }]; la primera es la principal
  featured        boolean not null default false,
  visible         boolean not null default true,  -- el admin puede ocultarlo a mano
  -- Cambio de nombre en el Excel: si el producto tenía fotos, queda pausado
  -- (fuera de la tienda) hasta que el admin confirme que las fotos sirven.
  name_review     boolean not null default false,
  previous_name   text,
  -- Financiamiento: el admin marca qué productos se pueden comprar con Krece o Cashea.
  krece           boolean not null default false,
  cashea          boolean not null default false,
  -- Variantes: productos casi iguales (cambia la capacidad, el color...) comparten
  -- variant_group y la tienda muestra una sola tarjeta con botones para escoger.
  variant_group   text,
  variant_label   text not null default '',
  variant_name    text not null default '',          -- nombre del grupo que se muestra en la tienda
  -- Control de cargas
  in_last_upload  boolean not null default true,    -- false = "no presente en la última carga"
  last_seen_at    timestamptz not null default now(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint products_code_not_blank check (length(btrim(code)) > 0),
  constraint products_images_max4 check (jsonb_typeof(images) = 'array' and jsonb_array_length(images) <= 4),
  constraint products_specs_array check (jsonb_typeof(specs) = 'array')
);

-- Para bases creadas antes de que existieran estas columnas.
alter table public.products add column if not exists name_review boolean not null default false;
alter table public.products add column if not exists previous_name text;
alter table public.products add column if not exists krece boolean not null default false;
alter table public.products add column if not exists cashea boolean not null default false;
alter table public.products add column if not exists variant_group text;
alter table public.products add column if not exists variant_label text not null default '';
alter table public.products add column if not exists variant_name text not null default '';
-- Imagen del grupo (la misma en todas las variantes): es la que se ve en la tarjeta del catálogo.
alter table public.products add column if not exists variant_image jsonb;
alter table public.products drop constraint if exists products_variant_image_check;
alter table public.products add constraint products_variant_image_check
  check (variant_image is null or (jsonb_typeof(variant_image) = 'object' and variant_image ? 'thumb' and variant_image ? 'large'));
create index if not exists products_variant_group_idx on public.products (variant_group) where variant_group is not null;

create index if not exists products_category_idx on public.products (category);
create index if not exists products_visible_idx on public.products (visible);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists products_touch on public.products;
create trigger products_touch
before update on public.products
for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Historial de cargas (solo números, nunca el archivo)
-- ---------------------------------------------------------------------
create table if not exists public.upload_log (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  file_name   text not null,
  total_rows  integer not null default 0,
  created     integer not null default 0,
  updated     integer not null default 0,
  zeroed      integer not null default 0,
  problems    integer not null default 0,
  user_id     uuid default auth.uid()
);

-- ---------------------------------------------------------------------
-- Ajustes (una sola fila)
-- ---------------------------------------------------------------------
-- new_products_visible: los productos nuevos del Excel nacen "visibles", pero
-- igual no salen en la tienda hasta tener al menos una imagen (ver RLS).
-- Ponlo en false si prefieres revisarlos uno a uno antes de publicarlos.
create table if not exists public.settings (
  id                   boolean primary key default true check (id),
  new_products_visible boolean not null default true
);
insert into public.settings (id) values (true) on conflict do nothing;

-- ---------------------------------------------------------------------
-- Tasas para Krece y Cashea (una sola fila, lectura pública)
-- Precio Krece = redondear hacia arriba(precio efectivo × usdt ÷ bcv).
-- ---------------------------------------------------------------------
create table if not exists public.rates (
  id          boolean primary key default true check (id),
  usdt        numeric(14, 4) check (usdt > 0),  -- "Precio USDT" (Bs por USDT)
  bcv         numeric(14, 4) check (bcv > 0),   -- "Precio BCV" (Bs por USD) para el cálculo de Krece
  tasa_bcv    numeric(14, 4) check (tasa_bcv > 0), -- "Tasa BCV" oficial: se actualiza sola (supabase/tasa_bcv.sql), solo lectura
  tasa_bcv_at timestamptz,                          -- cuándo se actualizó la Tasa BCV
  updated_at  timestamptz not null default now()
);
alter table public.rates add column if not exists tasa_bcv numeric(14, 4) check (tasa_bcv > 0);
alter table public.rates add column if not exists tasa_bcv_at timestamptz;
-- USDT de alcambio.app (el más alto entre compra y venta) para las recargas Zinli: se actualiza solo (supabase/tasa_usdt.sql), solo lectura.
alter table public.rates add column if not exists usdt_prom numeric(14, 4) check (usdt_prom > 0);
alter table public.rates add column if not exists usdt_prom_at timestamptz;
-- Interruptores generales: apagan Krece o Cashea en toda la tienda sin borrar lo marcado en cada producto.
alter table public.rates add column if not exists krece_on boolean not null default true;
alter table public.rates add column if not exists cashea_on boolean not null default true;
-- Mensajes de la barra superior: rotan en la tienda; el admin los agrega, edita o borra en Ajustes.
alter table public.rates add column if not exists avisos text[] not null
  default array['💱 Tasa BCV del día: {tasa}', '✨ ¡Aceptamos Krece y Cashea! Llévatelo hoy y paga a cuotas', '📱 Estrena teléfono con Krece desde 30 % de inicial', '🚚 Envíos a toda Venezuela por MRW y ZOOM', '💵 Paga por transferencia, divisa o USDT', '🏬 Retira tu pedido en nuestra tienda en Yaritagua', '💬 ¿Dudas? Escríbenos por WhatsApp y te atendemos al instante', '⚡ DYM TECH: somos más que tecnología'];
-- Segundos que se ve cada mensaje antes de pasar al siguiente.
alter table public.rates add column if not exists avisos_segundos smallint not null default 4 check (avisos_segundos between 2 and 30);
alter table public.rates drop constraint if exists rates_avisos_check;
alter table public.rates add constraint rates_avisos_check
  check (cardinality(avisos) <= 12 and coalesce(length(array_to_string(avisos, '')), 0) <= 1500);
insert into public.rates (id) values (true) on conflict do nothing;

-- updated_at = última vez que el admin cambió USDT o BCV (la Tasa BCV tiene tasa_bcv_at).
create or replace function public.rates_touch()
returns trigger
language plpgsql
as $$
begin
  if new.usdt is distinct from old.usdt or new.bcv is distinct from old.bcv then
    new.updated_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists rates_touch on public.rates;
create trigger rates_touch
before update on public.rates
for each row execute function public.rates_touch();

-- ---------------------------------------------------------------------
-- Banners del carrusel de la portada (publicidad). El público ve los activos;
-- el admin los crea, ordena, edita y borra en la pestaña Banners.
-- ---------------------------------------------------------------------
create table if not exists public.banners (
  id          uuid primary key default gen_random_uuid(),
  position    integer not null default 0,
  active      boolean not null default true,
  title       text not null check (length(title) between 1 and 80),
  subtitle    text not null default '' check (length(subtitle) <= 160),
  button_text text not null default '' check (length(button_text) <= 30),
  link        text not null default '' check (length(link) <= 300 and (link = '' or link like '/%' or link like 'https://%')),
  image       jsonb check (image is null or (jsonb_typeof(image) = 'object' and image ? 'thumb' and image ? 'large')),
  theme       text not null default 'marino' check (theme in ('marino', 'naranja', 'claro')),
  created_at  timestamptz not null default now()
);
-- mode: 'texto' = título, texto y botón con una foto al lado; 'imagen' = la imagen ocupa todo el banner.
-- image_mobile: imagen opcional para celulares (si falta, se usa image recortada).
alter table public.banners add column if not exists mode text not null default 'texto';
alter table public.banners drop constraint if exists banners_mode_check;
alter table public.banners add constraint banners_mode_check check (mode in ('texto', 'imagen'));
alter table public.banners add column if not exists image_mobile jsonb;
alter table public.banners drop constraint if exists banners_image_mobile_check;
alter table public.banners add constraint banners_image_mobile_check
  check (image_mobile is null or (jsonb_typeof(image_mobile) = 'object' and image_mobile ? 'thumb' and image_mobile ? 'large'));
create index if not exists banners_position_idx on public.banners (position);

-- ---------------------------------------------------------------------
-- Estadísticas: qué buscan los clientes y qué productos agotados piden.
-- El público solo puede agregar filas; leerlas o borrarlas es solo del admin.
-- ---------------------------------------------------------------------
create table if not exists public.search_log (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  kind        text not null default 'busqueda' check (kind in ('busqueda', 'consulta')),
  term        text not null check (length(term) between 1 and 100),
  code        text check (length(code) <= 40),
  results     integer check (results between 0 and 100000)
);
create index if not exists search_log_created_idx on public.search_log (created_at desc);

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.admins      enable row level security;
alter table public.products    enable row level security;
alter table public.upload_log  enable row level security;
alter table public.settings    enable row level security;
alter table public.rates       enable row level security;
alter table public.search_log  enable row level security;
alter table public.banners     enable row level security;

-- Permisos de tabla: anon solo puede leer productos.
revoke all on public.admins, public.products, public.upload_log, public.settings, public.rates, public.search_log, public.banners from anon, authenticated;
-- Banners: todos leen (RLS deja ver solo los activos); el admin escribe.
grant select on public.banners to anon, authenticated;
grant insert, update, delete on public.banners to authenticated;
-- Estadísticas: cualquiera registra (solo estas columnas); solo el admin lee y borra.
grant insert (kind, term, code, results) on public.search_log to anon, authenticated;
grant select, delete on public.search_log to authenticated;
grant select on public.products to anon;
grant select on public.rates to anon, authenticated;
revoke update on public.rates from authenticated;
grant update (usdt, bcv, krece_on, cashea_on, avisos, avisos_segundos) on public.rates to authenticated; -- la Tasa BCV es informativa: nadie la edita a mano
grant select, insert, update, delete on public.products to authenticated;
grant select, insert on public.upload_log to authenticated;
grant select, update on public.settings to authenticated;
grant select on public.admins to authenticated;

-- products: el público SOLO ve los productos visibles que tienen al menos una
-- imagen y no están pausados por cambio de nombre (los demás solo los ve el
-- admin). El admin ve y edita todo.
drop policy if exists products_public_read on public.products;
create policy products_public_read on public.products
  for select to anon, authenticated
  using ((visible = true and jsonb_array_length(images) > 0 and not name_review) or public.is_admin());

drop policy if exists products_admin_insert on public.products;
create policy products_admin_insert on public.products
  for insert to authenticated with check (public.is_admin());

drop policy if exists products_admin_update on public.products;
create policy products_admin_update on public.products
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists products_admin_delete on public.products;
create policy products_admin_delete on public.products
  for delete to authenticated using (public.is_admin());

-- upload_log y settings: solo admin.
drop policy if exists upload_log_admin_all on public.upload_log;
create policy upload_log_admin_all on public.upload_log
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists settings_admin_all on public.settings;
create policy settings_admin_all on public.settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- rates: todos pueden leer las tasas (la tienda calcula el precio Krece); solo el admin las cambia.
drop policy if exists rates_public_read on public.rates;
create policy rates_public_read on public.rates
  for select to anon, authenticated using (true);

drop policy if exists rates_admin_update on public.rates;
create policy rates_admin_update on public.rates
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists banners_public_read on public.banners;
create policy banners_public_read on public.banners
  for select to anon, authenticated using (active or public.is_admin());

drop policy if exists banners_admin_write on public.banners;
create policy banners_admin_write on public.banners
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists search_log_public_insert on public.search_log;
create policy search_log_public_insert on public.search_log
  for insert to anon, authenticated with check (true);

drop policy if exists search_log_admin_read on public.search_log;
create policy search_log_admin_read on public.search_log
  for select to authenticated using (public.is_admin());

drop policy if exists search_log_admin_delete on public.search_log;
create policy search_log_admin_delete on public.search_log
  for delete to authenticated using (public.is_admin());

-- admins: cada admin puede verse a sí mismo (para saber si es admin).
drop policy if exists admins_self_read on public.admins;
create policy admins_self_read on public.admins
  for select to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- Costos (confidencial). Una fila por código con el último "Costo Unitario"
-- del Excel. Solo el admin la lee o escribe: anon no tiene ningún permiso y
-- RLS exige is_admin(). La tienda nunca la consulta. Sirve para la pestaña
-- "Utilidad" del panel.
-- ---------------------------------------------------------------------
create table if not exists public.product_costs (
  code        text primary key references public.products (code) on delete cascade on update cascade,
  cost        numeric(12, 4) not null check (cost >= 0),
  updated_at  timestamptz not null default now()
);
alter table public.product_costs enable row level security;
revoke all on public.product_costs from public, anon, authenticated;
grant select, insert, update, delete on public.product_costs to authenticated;
drop policy if exists product_costs_admin on public.product_costs;
create policy product_costs_admin on public.product_costs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- Carga diaria del Excel (upsert por Código) en una sola transacción.
-- p_rows: [{ code, name, category, stock, price_max, price_offer, cost }]
-- (cost = Costo Unitario: va solo a product_costs, nunca a products)
-- Solo actualiza nombre, categoría, stock y precios. Nunca toca
-- imágenes, descripción, marca, specs, destacado, visibilidad, Krece ni Cashea.
-- Los productos que no vienen quedan con stock 0 y in_last_upload=false.
-- Si el nombre cambia (sin contar mayúsculas ni espacios) y el producto tiene
-- fotos, queda pausado (name_review) con el nombre anterior en previous_name.
-- ---------------------------------------------------------------------
-- Nombre comparable: sin mayúsculas ni espacios repetidos.
create or replace function public.name_key(t text)
returns text
language sql
immutable
set search_path = ''
as $$ select lower(regexp_replace(btrim(coalesce(t, '')), '\s+', ' ', 'g')) $$;

create or replace function public.apply_inventory(p_rows jsonb, p_file_name text, p_problems integer default 0)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_new_visible boolean;
  v_created integer;
  v_updated integer;
  v_zeroed integer;
  v_total integer;
  v_renamed integer;
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  select new_products_visible into v_new_visible from public.settings where id;

  create temp table _inv on commit drop as
  select distinct on (btrim(x.code))
         btrim(x.code) as code,
         left(btrim(x.name), 300) as name,
         coalesce(nullif(btrim(x.category), ''), 'Sin categoría') as category,
         coalesce(x.stock, 0) as stock,
         x.price_max,
         x.price_offer
  from jsonb_to_recordset(p_rows) as x(code text, name text, category text, stock numeric, price_max numeric, price_offer numeric)
  where x.code is not null and btrim(x.code) <> '';

  select count(*) into v_total from _inv;

  select count(*) into v_renamed
    from public.products p join _inv i on i.code = p.code
   where public.name_key(p.name) <> public.name_key(i.name)
     and jsonb_array_length(p.images) > 0;

  update public.products p
     set previous_name = case
           when public.name_key(p.name) <> public.name_key(i.name) and jsonb_array_length(p.images) > 0
             then coalesce(case when p.name_review then p.previous_name end, p.name)
           else p.previous_name end,
         name_review = p.name_review
           or (public.name_key(p.name) <> public.name_key(i.name) and jsonb_array_length(p.images) > 0),
         name = i.name,
         category = i.category,
         stock = i.stock,
         price_max = i.price_max,
         price_offer = i.price_offer,
         in_last_upload = true,
         last_seen_at = now()
    from _inv i
   where p.code = i.code;
  get diagnostics v_updated = row_count;

  insert into public.products (code, name, category, stock, price_max, price_offer, visible, in_last_upload, last_seen_at)
  select i.code, i.name, i.category, i.stock, i.price_max, i.price_offer, coalesce(v_new_visible, false), true, now()
    from _inv i
   where not exists (select 1 from public.products p where p.code = i.code);
  get diagnostics v_created = row_count;

  -- Costo Unitario: solo a la tabla privada product_costs. Si en el Excel viene
  -- vacío (o falta la columna) se conserva el costo anterior.
  insert into public.product_costs (code, cost, updated_at)
  select x.code, x.cost, now()
    from (
      select distinct on (btrim(r.code)) btrim(r.code) as code, r.cost
        from jsonb_to_recordset(p_rows) as r(code text, cost numeric)
       where r.code is not null and btrim(r.code) <> ''
    ) x
   where x.cost is not null and x.cost >= 0
  on conflict (code) do update set cost = excluded.cost, updated_at = excluded.updated_at
   where public.product_costs.cost is distinct from excluded.cost;

  update public.products p
     set stock = 0,
         in_last_upload = false
   where not exists (select 1 from _inv i where i.code = p.code)
     and (p.stock <> 0 or p.in_last_upload);
  get diagnostics v_zeroed = row_count;

  insert into public.upload_log (file_name, total_rows, created, updated, zeroed, problems)
  values (left(coalesce(p_file_name, ''), 200), v_total, v_created, v_updated, v_zeroed, coalesce(p_problems, 0));

  return jsonb_build_object('total', v_total, 'created', v_created, 'updated', v_updated, 'zeroed', v_zeroed, 'renamed', v_renamed);
end;
$$;

revoke all on function public.apply_inventory(jsonb, text, integer) from public, anon;
grant execute on function public.apply_inventory(jsonb, text, integer) to authenticated;

-- ---------------------------------------------------------------------
-- Storage: bucket público de imágenes (lectura pública, escritura admin)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('productos', 'productos', true, 524288, array['image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = 524288, allowed_mime_types = array['image/webp'];

drop policy if exists productos_admin_insert on storage.objects;
create policy productos_admin_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'productos' and public.is_admin());

drop policy if exists productos_admin_update on storage.objects;
create policy productos_admin_update on storage.objects
  for update to authenticated using (bucket_id = 'productos' and public.is_admin());

drop policy if exists productos_admin_delete on storage.objects;
create policy productos_admin_delete on storage.objects
  for delete to authenticated using (bucket_id = 'productos' and public.is_admin());

-- Para listar/borrar archivos el admin necesita poder ver los objetos.
-- La descarga pública de imágenes no pasa por esta política (bucket público).
drop policy if exists productos_admin_select on storage.objects;
create policy productos_admin_select on storage.objects
  for select to authenticated using (bucket_id = 'productos' and public.is_admin());


-- ---------------------------------------------------------------------
-- Estadísticas ampliadas: visitas, productos vistos y clics a WhatsApp.
-- ---------------------------------------------------------------------
alter table public.search_log drop constraint if exists search_log_kind_check;
alter table public.search_log add constraint search_log_kind_check
  check (kind in ('busqueda', 'consulta', 'visita', 'vista', 'categoria', 'whatsapp'));

-- ---------------------------------------------------------------------
-- Categorías principales (pedido de Daniel 2026-12-31): cada fila mete una
-- categoría del Excel dentro de una principal, que puede ser otra categoría
-- o un nombre nuevo. Se edita en la pestaña "Categorías" del panel.
-- ---------------------------------------------------------------------
create table if not exists public.category_parents (
  category  text primary key check (length(category) between 1 and 100),
  parent    text not null check (length(btrim(parent)) between 1 and 100),
  check (category <> parent)
);
alter table public.category_parents enable row level security;
revoke all on public.category_parents from anon, authenticated;
grant select on public.category_parents to anon, authenticated;
grant insert, update, delete on public.category_parents to authenticated;
drop policy if exists category_parents_public_read on public.category_parents;
create policy category_parents_public_read on public.category_parents
  for select to anon, authenticated using (true);
drop policy if exists category_parents_admin_write on public.category_parents;
create policy category_parents_admin_write on public.category_parents
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Categorías fijas al principio del menú, en orden (pestaña "Categorías" del panel); el resto va por visitas.
alter table public.rates add column if not exists categorias_fijas text[] not null default array['Teléfonos'];
alter table public.rates drop constraint if exists rates_categorias_fijas_check;
alter table public.rates add constraint rates_categorias_fijas_check
  check (coalesce(length(array_to_string(categorias_fijas, '')), 0) <= 5000);
grant update (categorias_fijas) on public.rates to authenticated;

-- ---------------------------------------------------------------------
-- Orden del menú de categorías (pedido de Daniel 2026-12-31): de la más a la
-- menos visitada en los últimos 90 días. Suma las entradas a la categoría y los
-- productos vistos de esa categoría; una principal suma también lo de sus
-- subcategorías. Es pública, pero solo entrega los nombres en orden: las
-- cifras siguen siendo solo del admin.
-- ---------------------------------------------------------------------
create or replace function public.category_ranking()
returns text[]
language sql stable security definer set search_path = ''
as $$
  with nombres as (
    select category as nombre from public.products where visible
    union
    select g.parent from public.category_parents g
      join public.products p on p.category = g.category and p.visible
    union
    select 'Recargas Zinli' -- página propia, sin productos (ZINLI en src/config.ts)
  ), visitas as (
    select p.category as nombre
      from public.search_log l join public.products p on p.code = l.code
     where l.kind = 'vista' and l.created_at > now() - interval '90 days'
    union all
    select n.nombre
      from public.search_log l join nombres n on lower(n.nombre) = l.term
     where l.kind = 'categoria' and l.created_at > now() - interval '90 days'
  ), sumadas as (
    select nombre from visitas
    union all
    select g.parent from visitas v join public.category_parents g on g.category = v.nombre
  ), totales as (
    select nombre, count(*) as n from sumadas join nombres using (nombre) group by nombre
  )
  select coalesce(array_agg(nombre order by n desc, nombre), '{}') from totales
$$;
revoke all on function public.category_ranking() from public;
grant execute on function public.category_ranking() to anon, authenticated;

-- ---------------------------------------------------------------------
-- Visitantes (pedido de Daniel 2026-12-09): en cada visita se guarda el
-- tipo de equipo, un número anónimo del navegador (para contar personas
-- distintas) y el país y estado aproximados según la conexión.
-- ---------------------------------------------------------------------
alter table public.search_log add column if not exists device  text check (device in ('telefono', 'pc', 'tablet'));
alter table public.search_log add column if not exists visitor text check (length(visitor) <= 40);
alter table public.search_log add column if not exists country text check (length(country) <= 60);
alter table public.search_log add column if not exists region  text check (length(region) <= 60);
grant insert (kind, term, code, results, device, visitor, country, region) on public.search_log to anon, authenticated;

-- ---------------------------------------------------------------------
-- Borradores generados automáticamente (fotos de internet, descripción,
-- marca y características). Solo el admin los ve. Nada se publica hasta
-- que el admin lo aprueba en el panel ("Por revisar").
-- ---------------------------------------------------------------------
create table if not exists public.product_drafts (
  code         text primary key references public.products (code) on delete cascade,
  brand        text not null default '' check (length(brand) <= 60),
  description  text not null default '' check (length(description) <= 2000),
  specs        jsonb not null default '[]'::jsonb check (jsonb_typeof(specs) = 'array'),
  image_urls   text[] not null default '{}' check (cardinality(image_urls) <= 4),
  sources      text[] not null default '{}',
  status       text not null default 'pendiente' check (status in ('pendiente', 'aprobado', 'rechazado')),
  created_at   timestamptz not null default now(),
  reviewed_at  timestamptz
);
create index if not exists product_drafts_status_idx on public.product_drafts (status);
alter table public.product_drafts enable row level security;
revoke all on public.product_drafts from anon, authenticated;
grant select, insert, update, delete on public.product_drafts to authenticated;
drop policy if exists product_drafts_admin on public.product_drafts;
create policy product_drafts_admin on public.product_drafts
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- Después de crear tu usuario en Authentication > Users, conviértelo en
-- admin (cambia el correo):
--
--   insert into public.admins (user_id)
--   select id from auth.users where email = 'tu-correo@ejemplo.com';
-- ---------------------------------------------------------------------

-- ---------------------------------------------------------------------
-- Fotos de la tienda: galería real de "Visítanos". El admin las sube, ordena y borra
-- en la pestaña "Fotos de la tienda". Rutas que empiezan con tienda/ viven en el sitio (public/tienda).
-- ---------------------------------------------------------------------
create table if not exists public.store_photos (
  id         uuid primary key default gen_random_uuid(),
  position   integer not null default 0,
  active     boolean not null default true,
  caption    text not null default '' check (length(caption) <= 80),
  image      jsonb not null check (jsonb_typeof(image) = 'object' and image ? 'thumb' and image ? 'large'),
  created_at timestamptz not null default now()
);
alter table public.store_photos enable row level security;
revoke all on public.store_photos from anon, authenticated;
grant select on public.store_photos to anon, authenticated;
grant insert, update, delete on public.store_photos to authenticated;
drop policy if exists store_photos_public_read on public.store_photos;
create policy store_photos_public_read on public.store_photos
  for select to anon, authenticated using (active or public.is_admin());
drop policy if exists store_photos_admin_write on public.store_photos;
create policy store_photos_admin_write on public.store_photos
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
insert into public.store_photos (position, caption, image)
select * from (values
  (1, 'Nuestra tienda en Yaritagua', '{"id":"fachada","thumb":"tienda/fachada-thumb.webp","large":"tienda/fachada-large.webp","bytes":0}'::jsonb),
  (2, 'Nuestro equipo y teléfonos nuevos', '{"id":"equipo","thumb":"tienda/equipo-thumb.webp","large":"tienda/equipo-large.webp","bytes":0}'::jsonb)
) v(position, caption, image)
where not exists (select 1 from public.store_photos);

-- Más fotos de Google (2026-12-09)
insert into public.store_photos (position, caption, image)
select 10 + n, c, ('{"id":"' || i || '","thumb":"tienda/' || i || '-thumb.webp","large":"tienda/' || i || '-large.webp","bytes":0}')::jsonb
from (values (1,'entrada','Entrada de DYM TECH'),(2,'esquina','Estamos en la esquina de Carrera 18 con Calle 17'),(3,'honor','Teléfonos de las mejores marcas')) v(n,i,c)
where not exists (select 1 from public.store_photos where image->>'id' = v.i);
