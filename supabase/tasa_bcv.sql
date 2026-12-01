-- =====================================================================
-- DYM TECH — Tasa BCV automática (solo Supabase; ejecutar DESPUÉS de schema.sql)
-- Cada 30 minutos la base de datos consulta la tasa oficial del BCV en
-- ve.dolarapi.com (que la toma de bcv.org.ve) y la guarda en rates.tasa_bcv.
-- No usa claves ni secretos: todo corre dentro de Supabase con pg_cron + pg_net.
-- Es idempotente: se puede volver a correr.
-- =====================================================================

create extension if not exists pg_net;
create extension if not exists pg_cron;

-- Lee la respuesta más reciente de dolarapi (últimas 2 h) y, si es válida, actualiza la tasa.
create or replace function public.apply_tasa_bcv()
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
  select r.content::jsonb into v_body
    from net._http_response r
   where r.status_code = 200
     and r.created > now() - interval '2 hours'
     and r.content like '%"fuente"%"oficial"%'
   order by r.created desc
   limit 1;
  if v_body is null then
    return null;
  end if;
  v_new := round((v_body ->> 'promedio')::numeric, 4);
  if v_new is null or v_new <= 0 then
    return null;
  end if;
  select tasa_bcv into v_old from public.rates where id;
  -- Protección: ignora saltos absurdos (más de ±50 % de un golpe).
  if v_old is not null and (v_new > v_old * 1.5 or v_new < v_old * 0.5) then
    return null;
  end if;
  update public.rates set tasa_bcv = v_new, tasa_bcv_at = now() where id and tasa_bcv is distinct from v_new;
  update public.rates set tasa_bcv_at = now() where id and tasa_bcv = v_new;
  return v_new;
end;
$$;

revoke all on function public.apply_tasa_bcv() from public, anon, authenticated;

-- Programación: pedir la tasa a los minutos 0 y 30, aplicarla 2 minutos después.
do $$
begin
  perform cron.unschedule(jobname) from cron.job where jobname in ('tasa-bcv-pedir', 'tasa-bcv-aplicar');
end $$;
select cron.schedule('tasa-bcv-pedir', '0,30 * * * *', $$select net.http_get('https://ve.dolarapi.com/v1/dolares/oficial')$$);
select cron.schedule('tasa-bcv-aplicar', '2,32 * * * *', $$select public.apply_tasa_bcv()$$);

-- Primera consulta ahora mismo (se aplica en el próximo minuto 2 o 32,
-- o corriendo: select public.apply_tasa_bcv(); )
select net.http_get('https://ve.dolarapi.com/v1/dolares/oficial');
