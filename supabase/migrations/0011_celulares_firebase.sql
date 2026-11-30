-- Celulares con la app nativa (Firebase Cloud Messaging)
create table if not exists public.fcm_tokens (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  token      text not null unique,
  platform   text not null default 'android',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists fcm_tokens_user on public.fcm_tokens (user_id);
alter table public.fcm_tokens enable row level security;
drop policy if exists "mis celulares" on public.fcm_tokens;
create policy "mis celulares" on public.fcm_tokens for select using (user_id = auth.uid());

-- Registrar el celular a la cuenta que está entrando (si el celular era de otra cuenta, pasa a esta)
create or replace function public.register_fcm_token(p_token text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sin sesión'; end if;
  insert into public.fcm_tokens (user_id, token) values (auth.uid(), p_token)
  on conflict (token) do update set user_id = auth.uid(), updated_at = now();
end $$;

create or replace function public.remove_fcm_token(p_token text) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.fcm_tokens where token = p_token and user_id = auth.uid();
end $$;

revoke all on function public.register_fcm_token(text), public.remove_fcm_token(text) from public;
grant execute on function public.register_fcm_token(text), public.remove_fcm_token(text) to authenticated;
