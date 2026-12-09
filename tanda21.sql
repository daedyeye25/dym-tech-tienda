insert into public.product_drafts (code, brand, description, specs, image_urls, sources)
select v.* from (values
('06157','','Cargador de pared USB tipo C de 20 W con carga rápida (Power Delivery), compatible con iPhone 15 y modelos más recientes, iPad y teléfonos Android con USB-C. Incluye cable tipo C a tipo C. Foto referencial: el producto puede variar en color o diseño.','[{"k": "Potencia", "v": "20 W"}, {"k": "Puerto", "v": "USB tipo C (Power Delivery)"}, {"k": "Cable", "v": "Tipo C a tipo C"}, {"k": "Compatibilidad", "v": "iPhone 15 en adelante, iPad y Android USB-C"}]'::jsonb,array['https://raw.githubusercontent.com/daedyeye25/dym-tech-tienda/borradores/img/06157-1.jpg']::text[],array['https://www.cyberpuerta.mx/Apple/Mac/Accesorios-para-Mac/Cargadores-para-Apple/Apple-Adaptador-Cargador-de-Corriente-USB-C-20W-Blanco.html']::text[])
) as v(code, brand, description, specs, image_urls, sources)
where exists (select 1 from public.products p where p.code = v.code)
on conflict (code) do update set brand = excluded.brand, description = excluded.description, specs = excluded.specs,
  image_urls = excluded.image_urls, sources = excluded.sources, status = 'pendiente', created_at = now()
  where public.product_drafts.status = 'pendiente';
