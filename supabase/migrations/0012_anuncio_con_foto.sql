-- Todo anuncio nuevo debe traer al menos una foto (sin foto no se puede publicar en Facebook e Instagram).
-- Solo aplica a anuncios nuevos; los anteriores no se tocan.
create or replace function public.require_listing_photo() returns trigger
language plpgsql as $$
begin
  if coalesce(array_length(new.images, 1), 0) < 1 then
    raise exception 'Agrega al menos una foto a tu anuncio';
  end if;
  return new;
end $$;
drop trigger if exists listings_require_photo on public.listings;
create trigger listings_require_photo before insert on public.listings
  for each row execute function public.require_listing_photo();
