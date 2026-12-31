-- Pruebas de RLS. Se ejecuta tras supabase_stub.sql + schema.sql.
\set ON_ERROR_STOP 0
insert into auth.users values ('11111111-1111-1111-1111-111111111111', 'admin@dym.test'),
                              ('22222222-2222-2222-2222-222222222222', 'intruso@dym.test');
insert into public.admins (user_id) values ('11111111-1111-1111-1111-111111111111');

-- 1) Admin aplica una carga
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select public.apply_inventory('[
  {"code":"01001","name":"Pendrive 8GB","category":"Almacenamiento","stock":5,"price_max":6,"price_offer":5},
  {"code":"01003","name":"Pendrive 16GB","category":"Almacenamiento","stock":0,"price_max":9,"price_offer":8.4},
  {"code":"06049","name":"Cable USB Micro","category":"Cables y Cargadores","stock":12,"price_max":3.5,"price_offer":3}
]'::jsonb, 'carga1.xls', 0) as carga1;
update public.products set visible = true, description = 'Descripción manual', featured = true,
  images = '[{"id":"a","thumb":"x","large":"y","bytes":1}]' where code in ('01001','06049');
update public.products set visible = false, images = '[{"id":"b","thumb":"x","large":"y","bytes":1}]' where code = '01003';
-- Segunda carga: 01001 cambia precio, 06049 no viene, 02002 es nuevo
select public.apply_inventory('[
  {"code":"01001","name":"Pendrive 8GB Kingston","category":"Almacenamiento","stock":4,"price_max":6.5,"price_offer":5.5},
  {"code":"01003","name":"Pendrive 16GB","category":"Almacenamiento","stock":-2,"price_max":9,"price_offer":8.4},
  {"code":"02002","name":"Forro iPhone","category":"Forros","stock":3,"price_max":4,"price_offer":3.5}
]'::jsonb, 'carga2.xls', 1) as carga2;
select code, name, stock, visible, featured, description, jsonb_array_length(images) imgs, in_last_upload from public.products order by code;
select file_name, total_rows, created, updated, zeroed, problems from public.upload_log order by id;

-- 1b) Cambio de nombre: 01001 tiene fotos y cambió ("Kingston") -> pausado con nombre anterior.
--     Solo cambiar mayúsculas/espacios no pausa. Una tercera carga conserva el nombre original.
select code, name, previous_name, name_review from public.products order by code;
select public.apply_inventory('[
  {"code":"01001","name":"PENDRIVE  8GB Kingston DataTraveler","category":"Almacenamiento","stock":4,"price_max":6.5,"price_offer":5.5},
  {"code":"06049","name":"cable usb   micro","category":"Cables y Cargadores","stock":12,"price_max":3.5,"price_offer":3}
]'::jsonb, 'carga3.xls', 0) as carga3;
select 'renombres' as t, code, name, previous_name, name_review from public.products order by code;

-- 2) Anónimo: solo ve visibles, no puede escribir
reset role;
select set_config('request.jwt.claim.sub', '', false);
set role anon;
select 'anon ve (esperado solo 06049: 01001 pausado)' as t, string_agg(code, ',' order by code) from public.products;
update public.products set price_max = 0;           -- no debe afectar filas
insert into public.products (code, name) values ('X','hack');  -- debe fallar
select 'anon upload_log' as t, count(*) from public.upload_log; -- debe fallar
select 'anon settings' as t, * from public.settings;            -- debe fallar
select public.apply_inventory('[]'::jsonb, 'x', 0);             -- debe fallar
insert into storage.objects (bucket_id, name) values ('productos', 'hack.webp'); -- debe fallar

-- 3) Usuario autenticado que NO es admin
reset role;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
set role authenticated;
select 'intruso ve' as t, count(*) from public.products;
update public.products set price_max = 0;           -- 0 filas
select public.apply_inventory('[]'::jsonb, 'x', 0);  -- debe fallar
insert into storage.objects (bucket_id, name) values ('productos', 'hack.webp'); -- debe fallar
reset role;
select 'precios intactos' as t, count(*) from public.products where price_max = 0;

-- 4) Admin confirma las fotos: vuelve a la tienda
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
set role authenticated;
update public.products set name_review = false, previous_name = null where code = '01001';
reset role;
select set_config('request.jwt.claim.sub', '', false);
set role anon;
select 'anon ve tras confirmar (esperado 01001,06049)' as t, string_agg(code, ',' order by code) from public.products;
reset role;


-- 5) Tasas Krece/Cashea: todos leen, solo el admin escribe
select set_config('request.jwt.claim.sub', '', false);
set role anon;
select 'anon lee tasas' as t, usdt, bcv from public.rates;
update public.rates set usdt = 1;                       -- debe fallar
reset role;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
set role authenticated;
update public.rates set usdt = 1, bcv = 1;              -- 0 filas (no es admin)
reset role;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
set role authenticated;
update public.rates set usdt = 58.4, bcv = 47.3;        -- admin: 1 fila
update public.rates set usdt = -1;                      -- debe fallar (check)
reset role;
select 'tasas finales (esperado 58.4 / 47.3)' as t, usdt, bcv from public.rates;

-- 6) Costos (confidencial): la carga los guarda solo en product_costs; solo el admin los ve.
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
set role authenticated;
select public.apply_inventory('[
  {"code":"01001","name":"PENDRIVE  8GB Kingston DataTraveler","category":"Almacenamiento","stock":4,"price_max":6.5,"price_offer":5.5,"cost":3.25},
  {"code":"06049","name":"cable usb   micro","category":"Cables y Cargadores","stock":12,"price_max":3.5,"price_offer":3,"cost":1.1},
  {"code":"02002","name":"Forro iPhone","category":"Forros","stock":3,"price_max":4,"price_offer":3.5}
]'::jsonb, 'carga4.xls', 0) as carga4;
select 'admin ve costos (esperado 01001=3.25, 06049=1.1)' as t, string_agg(code || '=' || cost::float8, ',' order by code) from public.product_costs;
-- Sin costo en el Excel se conserva el anterior
select public.apply_inventory('[
  {"code":"01001","name":"PENDRIVE  8GB Kingston DataTraveler","category":"Almacenamiento","stock":4,"price_max":6.5,"price_offer":5.5},
  {"code":"06049","name":"cable usb   micro","category":"Cables y Cargadores","stock":12,"price_max":3.5,"price_offer":3,"cost":1.2}
]'::jsonb, 'carga5.xls', 0) as carga5;
select 'costos tras carga sin costo (esperado 01001=3.25, 06049=1.2)' as t, string_agg(code || '=' || cost::float8, ',' order by code) from public.product_costs;
select 'products no tiene columna de costo (esperado 0)' as t, count(*) from information_schema.columns
 where table_schema = 'public' and table_name = 'products' and column_name ilike '%cost%';
reset role;
select set_config('request.jwt.claim.sub', '', false);
set role anon;
select 'anon lee costos' as t, count(*) from public.product_costs;    -- debe fallar
insert into public.product_costs (code, cost) values ('01001', 0);  -- debe fallar
reset role;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
set role authenticated;
select 'intruso lee costos (esperado 0)' as t, count(*) from public.product_costs;
update public.product_costs set cost = 0;                            -- 0 filas
insert into public.product_costs (code, cost) values ('02002', 0);  -- debe fallar
reset role;
select 'costos intactos (esperado 0 en cero)' as t, count(*) from public.product_costs where cost = 0;

-- 7) Orden del menú: de la categoría más visitada a la menos visitada (vistas de productos + entradas).
reset role;
delete from public.search_log;
update public.products set visible = true;
select set_config('request.jwt.claim.sub', '', false);
set role anon;
insert into public.search_log (kind, term, code) values ('vista', 'forro iphone', '02002');
insert into public.search_log (kind, term) values
  ('categoria', 'forros'), ('categoria', 'forros'), ('categoria', 'cables y cargadores'), ('categoria', 'inventada');
select 'orden (esperado {Forros,"Cables y Cargadores"})' as t, public.category_ranking();
select 'anon lee search_log' as t, count(*) from public.search_log;  -- debe fallar
reset role;
update public.search_log set created_at = now() - interval '91 days' where term = 'forros';
insert into public.search_log (kind, term) values ('categoria', 'cables y cargadores');
select 'orden sin visitas viejas (esperado {"Cables y Cargadores",Forros})' as t, public.category_ranking();

-- 8) Categorías principales: el admin escribe, todos leen, y la principal suma las visitas de sus subcategorías.
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
set role authenticated;
insert into public.category_parents values ('Forros', 'Accesorios'), ('Cables y Cargadores', 'Accesorios');
insert into public.category_parents values ('Forros2', 'Forros2');  -- debe fallar
reset role;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
set role authenticated;
insert into public.category_parents values ('Almacenamiento', 'X');  -- debe fallar (no es admin)
delete from public.category_parents;                                 -- 0 filas
reset role;
set role anon;
delete from public.category_parents;                                 -- debe fallar
select 'anon lee principales (esperado 2)' as t, count(*) from public.category_parents;
select 'orden con principal (esperado {Accesorios,"Cables y Cargadores",Forros})' as t, public.category_ranking();
reset role;

-- 9) Recargas Zinli cuenta como una categoría más en el orden.
insert into public.search_log (kind, term) select 'categoria', 'recargas zinli' from generate_series(1, 9);
select 'orden con Zinli (esperado primero "Recargas Zinli")' as t, public.category_ranking();

-- 10) Categorías fijas: solo el admin las cambia.
set role anon;
update public.rates set categorias_fijas = '{X}';  -- debe fallar
reset role;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
set role authenticated;
update public.rates set categorias_fijas = '{X}';  -- 0 filas
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
update public.rates set categorias_fijas = '{Forros,Teléfonos}';  -- 1 fila
reset role;
select 'fijas (esperado {Forros,Teléfonos})' as t, categorias_fijas from public.rates;
