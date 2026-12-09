insert into public.product_drafts (code, brand, description, specs, image_urls, sources)
select v.* from (values
('05033','APPLE','Audífonos Apple EarPods con conector Lightning. Diseño ergonómico que se adapta al oído, control remoto integrado para ajustar volumen, contestar llamadas y controlar la música, y micrófono incorporado. Compatibles con iPhone y iPad con puerto Lightning.','[{"k": "Marca", "v": "Apple"}, {"k": "Conector", "v": "Lightning"}, {"k": "Micrófono", "v": "Sí, en el control remoto"}, {"k": "Controles", "v": "Volumen, reproducción y llamadas"}, {"k": "Compatibilidad", "v": "iPhone y iPad con puerto Lightning"}]'::jsonb,array['https://raw.githubusercontent.com/daedyeye25/dym-tech-tienda/borradores/img/05033-1.jpg']::text[],array['https://www.ldlc.com/en/product/PB00630758.html']::text[]),
('09093','BAOFENG','Antena de repuesto para radios Baofeng. Mejora la recepción y el alcance de la señal; ideal para reemplazar una antena dañada o perdida. Foto referencial: el producto puede variar en color o diseño.','[{"k": "Compatibilidad", "v": "Radios Baofeng (UV-5R, BF-888S y similares)"}, {"k": "Conector", "v": "SMA"}, {"k": "Uso", "v": "Repuesto"}]'::jsonb,array['https://raw.githubusercontent.com/daedyeye25/dym-tech-tienda/borradores/img/09093-1.jpg']::text[],array['https://www.baofengradio.com/products/baofeng-sma-female-antenna']::text[])
) as v(code, brand, description, specs, image_urls, sources)
where exists (select 1 from public.products p where p.code = v.code)
on conflict (code) do update set brand = excluded.brand, description = excluded.description, specs = excluded.specs,
  image_urls = excluded.image_urls, sources = excluded.sources, status = 'pendiente', created_at = now()
  where public.product_drafts.status = 'pendiente';
