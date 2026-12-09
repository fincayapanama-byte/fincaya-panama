-- =====================================================================
-- 0008 · Fecha de última modificación en fincas y anuncios (updated_at)
-- Reconstruida desde producción (9 dic 2026): esta migración se aplicó a mano y no estaba en el repositorio.
-- Ya está aplicada en producción; correrla de nuevo no cambia nada.
-- La usan api/seo.js, api/sitemap.js y api/indexnow.js (lastmod para buscadores).
-- =====================================================================

alter table public.farms    add column if not exists updated_at timestamptz not null default now();
alter table public.listings add column if not exists updated_at timestamptz not null default now();

-- Solo cambia updated_at cuando cambia el contenido (no por vistas ni contactos)
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  if (to_jsonb(new) - array['views','contacts','updated_at'])
     is distinct from (to_jsonb(old) - array['views','contacts','updated_at']) then
    new.updated_at := now();
  else
    new.updated_at := old.updated_at;
  end if;
  return new;
end $$;

drop trigger if exists trg_farms_touch on public.farms;
create trigger trg_farms_touch before update on public.farms
  for each row execute function public.touch_updated_at();
drop trigger if exists trg_listings_touch on public.listings;
create trigger trg_listings_touch before update on public.listings
  for each row execute function public.touch_updated_at();
