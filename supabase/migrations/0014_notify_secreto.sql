-- =====================================================================
-- 0014 · La función "notify" solo acepta avisos que vienen de la base de datos
-- (auditoría security-audit, pista #13)
-- Crea un secreto aleatorio en app_secrets y lo envía en la cabecera x-notify-secret
-- desde todos los puntos que llaman a notify. Se puede correr más de una vez.
-- ORDEN: correr ESTE SQL primero y DESPUÉS desplegar la función notify nueva.
-- =====================================================================

-- Secreto compartido (solo lo leen service role y las funciones de abajo; app_secrets no tiene políticas RLS)
insert into public.app_secrets (key, value)
values ('notify_secret', to_jsonb(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')))
on conflict (key) do nothing;

-- Cabeceras para llamar a notify
create or replace function public.notify_headers() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'Content-Type', 'application/json',
    'x-notify-secret', (select value #>> '{}' from public.app_secrets where key = 'notify_secret'));
$$;
revoke all on function public.notify_headers() from public, anon, authenticated;

-- Mismas funciones de producción, solo cambia la línea headers
create or replace function public.fire_notify(payload jsonb) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform net.http_post(
    url := 'https://grxnghtgkrlgndwefptw.supabase.co/functions/v1/notify',
    body := payload,
    headers := public.notify_headers());
end $$;
revoke all on function public.fire_notify(jsonb) from public, anon, authenticated;

create or replace function public.notify_comment_event() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if new.created_at < now() - interval '2 days' then
    return new;
  end if;
  perform net.http_post(
    url := 'https://grxnghtgkrlgndwefptw.supabase.co/functions/v1/notify',
    body := jsonb_build_object('event', 'comment', 'comment_id', new.id),
    headers := public.notify_headers());
  return new;
end $$;

create or replace function public.notify_listing_event() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare ev text;
begin
  if tg_op = 'INSERT' and new.status = 'pendiente' then ev := 'listing_created';
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status and new.status in ('pendiente', 'aprobado', 'rechazado') then
    ev := case when new.status = 'pendiente' then 'listing_created' else 'listing_status' end;
  end if;
  if ev is not null then
    perform net.http_post(
      url := 'https://grxnghtgkrlgndwefptw.supabase.co/functions/v1/notify',
      body := jsonb_build_object('event', ev, 'listing_id', new.id),
      headers := public.notify_headers());
  end if;
  return new;
end $$;
