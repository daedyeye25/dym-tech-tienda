-- Banner de recargas Zinli (ejecutar una vez).
insert into public.banners (position, active, theme, mode, title, subtitle, button_text, link)
select coalesce(max(position), 0) + 1, true, 'naranja', 'texto',
  'Recargas Zinli',
  '10% en Bs (menos de $99) · 8% en Bs (desde $100) · 5% en divisa o USDT (desde $20)',
  'Pedir mi recarga',
  'https://api.whatsapp.com/send?phone=584125032900&text=%C2%A1Hola%20DYM%20TECH%21%20%F0%9F%98%8A%20Quiero%20hacer%20una%20recarga%20Zinli.%20%C2%BFMe%20ayudan%3F'
from public.banners
where not exists (select 1 from public.banners where title = 'Recargas Zinli');
