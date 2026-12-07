-- Banners de ejemplo para el carrusel de la portada. Se ejecuta UNA vez, después de schema.sql.
-- Usa la foto del producto más destacado (o con más stock) de cada categoría.
-- Si ya hay banners, no agrega nada.
with foto as (
  select distinct on (category) category, images -> 0 as image
  from public.products
  where visible and not name_review and jsonb_array_length(images) > 0
  order by category, featured desc, stock desc, code
)
insert into public.banners (position, theme, title, subtitle, button_text, link, image)
select v.position, v.theme, v.title, v.subtitle, v.button_text, v.link, f.image
from (values
  (1, 'marino',  'Somos más que tecnología', 'Teléfonos, accesorios y almacenamiento con envíos a toda Venezuela.', 'Ver catálogo', '/catalogo', null),
  (2, 'naranja', 'Estrena teléfono a cuotas', 'Aceptamos Krece y Cashea en teléfonos seleccionados. Llévatelo hoy.', 'Ver teléfonos', '/catalogo?cat=Teléfonos', 'Teléfonos'),
  (3, 'marino',  'Más espacio para tus recuerdos', 'Memorias y pendrives de las mejores marcas para guardar todo.', 'Ver almacenamiento', '/catalogo?cat=Almacenamiento', 'Almacenamiento'),
  (4, 'claro',   'Tu música, sin cables', 'Audífonos para el día a día, el gimnasio y el trabajo.', 'Ver audífonos', '/catalogo?cat=Audífonos', 'Audífonos'),
  (5, 'claro',   'Protege tu teléfono con estilo', 'Forros para los modelos más vendidos.', 'Ver forros', '/catalogo?cat=Forros', 'Forros')
) as v(position, theme, title, subtitle, button_text, link, cat)
left join foto f on f.category = v.cat
where not exists (select 1 from public.banners)
  and (v.cat is null or f.image is not null);
