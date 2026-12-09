insert into public.product_drafts (code, brand, description, specs, image_urls, sources)
select v.* from (values
('09252','','Inflador eléctrico de globos 73005 con doble boquilla: infla dos globos a la vez en segundos. Ideal para fiestas, decoraciones y eventos. Foto referencial: el producto puede variar en color o diseño.','[{"k": "Modelo", "v": "73005"}, {"k": "Boquillas", "v": "2"}, {"k": "Alimentación", "v": "Eléctrico (110 V)"}]'::jsonb,array['https://raw.githubusercontent.com/daedyeye25/dym-tech-tienda/borradores/img/09252-1.jpg']::text[],array['https://www.easy.cl/inflador-globos-portatil-electrico-mkoeapcsxm/p']::text[])
) as v(code, brand, description, specs, image_urls, sources)
where exists (select 1 from public.products p where p.code = v.code)
on conflict (code) do update set brand = excluded.brand, description = excluded.description, specs = excluded.specs,
  image_urls = excluded.image_urls, sources = excluded.sources, status = 'pendiente', created_at = now()
  where public.product_drafts.status = 'pendiente';
