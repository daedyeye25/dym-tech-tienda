-- =====================================================================
-- DYM TECH — USDT automático para Zinli (solo Supabase; ejecutar DESPUÉS de schema.sql)
-- Cada 30 minutos la base de datos consulta el USDT (Binance P2P) de alcambio.app
-- y guarda el más alto entre compra y venta en rates.usdt_prom. Con él se
-- calcula el total en bolívares de las recargas Zinli. No toca el "Precio USDT"
-- que se escribe a mano para Krece.
-- Es la consulta que hace su propia página, no un servicio con garantía: si deja
-- de responder, el valor no se actualiza y a las 48 h la tienda deja de mostrar
-- el total en bolívares. Es idempotente.
-- =====================================================================

create extension if not exists pg_net;
create extension if not exists pg_cron;

-- Lee la respuesta más reciente (últimas 2 h) y, si es válida, actualiza el precio.
create or replace function public.apply_usdt_prom()
returns numeric
language plpgsql
security definer
set search_path = public, net
as $$
declare
  v_body jsonb;
  v_new numeric;
  v_old numeric;
begin
  select r.content::jsonb #> '{data,getBinanceP2PAverages}' into v_body
    from net._http_response r
   where r.status_code = 200
     and r.created > now() - interval '2 hours'
     and r.content like '{"data":{"getBinanceP2PAverages":{%'
   order by r.created desc
   limit 1;
  if v_body ->> 'sellAverage' is null or v_body ->> 'buyAverage' is null then
    return null;
  end if;
  -- El más alto entre compra y venta (decidido por Daniel).
  v_new := round(greatest((v_body ->> 'sellAverage')::numeric, (v_body ->> 'buyAverage')::numeric), 2);
  if v_new is null or v_new <= 0 then
    return null;
  end if;
  select usdt_prom into v_old from public.rates where id;
  -- Protección: ignora saltos absurdos (más de ±50 % de un golpe).
  if v_old is not null and (v_new > v_old * 1.5 or v_new < v_old * 0.5) then
    return null;
  end if;
  update public.rates set usdt_prom = v_new, usdt_prom_at = now() where id;
  return v_new;
end;
$$;

revoke all on function public.apply_usdt_prom() from public, anon, authenticated;

-- Programación: pedirlo a los minutos 5 y 35, aplicarlo 2 minutos después.
do $$
begin
  perform cron.unschedule(jobname) from cron.job where jobname in ('usdt-prom-pedir', 'usdt-prom-aplicar');
end $$;
select cron.schedule('usdt-prom-pedir', '5,35 * * * *', $$select net.http_post('https://api.alcambio.app/graphql', '{"query":"{getBinanceP2PAverages{sellAverage buyAverage}}"}'::jsonb)$$);
select cron.schedule('usdt-prom-aplicar', '7,37 * * * *', $$select public.apply_usdt_prom()$$);

-- Primera consulta ahora mismo (se aplica en el próximo minuto 7 o 37,
-- o corriendo: select public.apply_usdt_prom(); )
select net.http_post('https://api.alcambio.app/graphql', '{"query":"{getBinanceP2PAverages{sellAverage buyAverage}}"}'::jsonb);
