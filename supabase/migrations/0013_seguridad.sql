-- =====================================================================
-- 0013 · Endurecimiento de seguridad (auditoría security-audit, run-1)
-- Cierra: #1 farm_id ajeno · #5 bloqueo sin efecto · #6 columnas de comentarios
--         #7 fechas/métricas de anuncios · #8 sello verificado · #11 RPC anónimos
--         #14 atribución de precios
-- No borra ni modifica datos existentes. Se puede correr más de una vez.
-- =====================================================================

-- ---------- Ayudantes ----------
-- true cuando quien escribe es un usuario normal (anon/authenticated) y no es admin.
-- Service role (edge functions), postgres (cron) y funciones SECURITY DEFINER no quedan restringidos.
create or replace function public.es_usuario_restringido() returns boolean
language sql stable set search_path = public as $$
  select current_user in ('anon', 'authenticated') and not public.is_admin();
$$;

-- true si el usuario actual está bloqueado por el admin
create or replace function public.esta_bloqueado() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select blocked from public.profiles where id = auth.uid()), false);
$$;

-- Rechaza escrituras de usuarios bloqueados
create or replace function public.rechazar_bloqueado() returns trigger
language plpgsql set search_path = public as $$
begin
  if public.es_usuario_restringido() and public.esta_bloqueado() then
    raise exception 'Tu cuenta está bloqueada. Escríbenos si crees que es un error.' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;

-- ---------- #5 Perfiles: el usuario no puede cambiar su propio "blocked" ----------
drop policy if exists "editar perfil propio" on public.profiles;
create policy "editar perfil propio" on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid()
              and role    = (select p.role    from public.profiles p where p.id = auth.uid())
              and blocked = (select p.blocked from public.profiles p where p.id = auth.uid()));

-- ---------- #5 Usuarios bloqueados no escriben ----------
drop trigger if exists trg_bloqueo_farms on public.farms;
create trigger trg_bloqueo_farms before insert or update on public.farms
  for each row execute function public.rechazar_bloqueado();
drop trigger if exists trg_bloqueo_listings on public.listings;
create trigger trg_bloqueo_listings before insert or update on public.listings
  for each row execute function public.rechazar_bloqueado();
drop trigger if exists trg_bloqueo_prices on public.prices;
create trigger trg_bloqueo_prices before insert on public.prices
  for each row execute function public.rechazar_bloqueado();
drop trigger if exists trg_bloqueo_comments on public.comments;
create trigger trg_bloqueo_comments before update on public.comments
  for each row execute function public.rechazar_bloqueado();

drop policy if exists "subir fotos propias" on storage.objects;
create policy "subir fotos propias" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos'
              and (storage.foldername(name))[1] = auth.uid()::text
              and not public.esta_bloqueado());

-- ---------- #1 Anuncios: al editar, la finca también debe ser tuya ----------
drop policy if exists "editar anuncio propio" on public.listings;
create policy "editar anuncio propio" on public.listings for update
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and status in ('pendiente','vendido') and featured = false
              and exists (select 1 from public.farms f where f.id = farm_id and f.owner_id = auth.uid()));

-- ---------- #7 Anuncios: fechas y métricas las pone el servidor ----------
create or replace function public.proteger_columnas_anuncio() returns trigger
language plpgsql set search_path = public as $$
begin
  if not public.es_usuario_restringido() then return new; end if;
  if tg_op = 'INSERT' then
    new.created_at  := now();
    new.expires_at  := now() + interval '30 days';
    new.approved_at := null;
    new.views       := 0;
    new.contacts    := 0;
  else
    new.created_at  := old.created_at;
    new.expires_at  := old.expires_at;
    new.approved_at := old.approved_at;
    new.views       := old.views;
    new.contacts    := old.contacts;
  end if;
  return new;
end $$;
drop trigger if exists trg_proteger_anuncio on public.listings;
create trigger trg_proteger_anuncio before insert or update on public.listings
  for each row execute function public.proteger_columnas_anuncio();

-- ---------- #8 Fincas: el sello se quita si el dueño cambia identidad, ubicación o contacto ----------
create or replace function public.revisar_sello_finca() returns trigger
language plpgsql set search_path = public as $$
declare
  k text;
  claves text[] := array['name','slug','province','district','address','lat','lng','whatsapp','phone',
                         'email','instagram','tiktok','facebook','website','logo_url','cover_url'];
begin
  if not public.es_usuario_restringido() or not old.verified then return new; end if;
  foreach k in array claves loop
    if (to_jsonb(new) -> k) is distinct from (to_jsonb(old) -> k) then
      new.verified := false;
      exit;
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists trg_sello_finca on public.farms;
create trigger trg_sello_finca before update on public.farms
  for each row execute function public.revisar_sello_finca();

-- La política debe permitir que el sello baje a false (antes solo permitía conservarlo)
drop policy if exists "editar finca propia" on public.farms;
create policy "editar finca propia" on public.farms for update
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid()
              and (verified = false or verified = (select f.verified from public.farms f where f.id = farms.id)));

-- ---------- #6 Comentarios: el dueño solo puede escribir la respuesta ----------
create or replace function public.proteger_columnas_comentario() returns trigger
language plpgsql set search_path = public as $$
begin
  if not public.es_usuario_restringido() then return new; end if;
  new.listing_id          := old.listing_id;
  new.social_post_id      := old.social_post_id;
  new.network             := old.network;
  new.external_comment_id := old.external_comment_id;
  new.author_name         := old.author_name;
  new.message             := old.message;
  new.notified_at         := old.notified_at;
  new.created_at          := old.created_at;
  return new;
end $$;
drop trigger if exists trg_proteger_comentario on public.comments;
create trigger trg_proteger_comentario before update on public.comments
  for each row execute function public.proteger_columnas_comentario();

-- ---------- #14 Precios de productores: fuente y fecha fijas ----------
create or replace function public.normalizar_reporte_precio() returns trigger
language plpgsql set search_path = public as $$
begin
  if not public.es_usuario_restringido() then return new; end if;
  new.source      := 'Reporte de productores';
  new.source_url  := null;
  new.date        := current_date;
  new.price_min   := null;
  new.price_max   := null;
  new.origin      := null;
  new.external_id := null;
  return new;
end $$;
drop trigger if exists trg_normalizar_precio on public.prices;
create trigger trg_normalizar_precio before insert on public.prices
  for each row execute function public.normalizar_reporte_precio();

-- ---------- #11 Funciones de cron: nadie las llama desde la web ----------
revoke all on function public.snapshot_reference_prices() from public, anon, authenticated;
revoke all on function public.expire_listings()           from public, anon, authenticated;

-- Las funciones nuevas tampoco se exponen como RPC
revoke all on function public.es_usuario_restringido()       from public, anon, authenticated;
grant execute on function public.es_usuario_restringido()    to anon, authenticated;  -- la usan los triggers
revoke all on function public.esta_bloqueado()               from public, anon;
grant execute on function public.esta_bloqueado()            to authenticated;        -- la usa la política de fotos
revoke all on function public.rechazar_bloqueado()           from public, anon, authenticated;
revoke all on function public.proteger_columnas_anuncio()    from public, anon, authenticated;
revoke all on function public.revisar_sello_finca()          from public, anon, authenticated;
revoke all on function public.proteger_columnas_comentario() from public, anon, authenticated;
revoke all on function public.normalizar_reporte_precio()    from public, anon, authenticated;
