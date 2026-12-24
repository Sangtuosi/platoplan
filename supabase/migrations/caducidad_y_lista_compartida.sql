-- Caducidad con fecha y lista de la compra compartida.
-- Solo añade cosas: no borra ni cambia datos, y la versión publicada sigue funcionando.
begin;

alter table public.pantry add column if not exists expires_on date;
alter table public.pantry add column if not exists expires_estimated boolean not null default false;

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  created_at timestamptz not null default now()
);
create table if not exists public.household_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  joined_at timestamptz not null default now()
);
create index if not exists household_members_household_idx on public.household_members (household_id);
alter table public.shopping_list add column if not exists household_id uuid references public.households(id) on delete set null;
create index if not exists shopping_list_household_idx on public.shopping_list (household_id);

-- Hogar del usuario que pregunta
create or replace function public.mi_hogar() returns uuid
language sql stable security definer set search_path = '' as $$
  select household_id from public.household_members where user_id = (select auth.uid())
$$;

create or replace function public.crear_hogar() returns text
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); h public.households;
begin
  if uid is null then raise exception 'Hay que iniciar sesión'; end if;
  if public.mi_hogar() is not null then raise exception 'Ya compartes una lista'; end if;
  insert into public.households default values returning * into h;
  insert into public.household_members (user_id, household_id) values (uid, h.id);
  update public.shopping_list set household_id = h.id where user_id = uid;
  return h.code;
end $$;

create or replace function public.unirse_hogar(codigo text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); h uuid;
begin
  if uid is null then raise exception 'Hay que iniciar sesión'; end if;
  if public.mi_hogar() is not null then raise exception 'Ya compartes una lista'; end if;
  select id into h from public.households where code = upper(trim(codigo)) for update;
  if h is null or (select count(*) from public.household_members where household_id = h) >= 10 then return false; end if;
  insert into public.household_members (user_id, household_id) values (uid, h);
  update public.shopping_list set household_id = h where user_id = uid;
  return true;
end $$;

-- Al salir, cada uno se lleva lo que añadió
create or replace function public.salir_hogar() returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); h uuid := public.mi_hogar();
begin
  if h is null then return; end if;
  update public.shopping_list set household_id = null where user_id = uid;
  delete from public.household_members where user_id = uid;
  delete from public.households where id = h and not exists (select 1 from public.household_members where household_id = h);
end $$;

revoke all on function public.mi_hogar(), public.crear_hogar(), public.unirse_hogar(text), public.salir_hogar() from public, anon;
grant execute on function public.mi_hogar(), public.crear_hogar(), public.unirse_hogar(text), public.salir_hogar() to authenticated;

-- Permisos: solo se ve el propio hogar, y solo se cambia con las funciones de arriba
alter table public.households enable row level security;
alter table public.household_members enable row level security;
revoke all on public.households, public.household_members from anon, authenticated;
grant select on public.households, public.household_members to authenticated;
drop policy if exists "mi hogar" on public.households;
create policy "mi hogar" on public.households for select to authenticated using (id = (select public.mi_hogar()));
drop policy if exists "mi hogar" on public.household_members;
create policy "mi hogar" on public.household_members for select to authenticated using (household_id = (select public.mi_hogar()));

-- Nadie puede meter productos en un hogar que no es el suyo, ni cambiar de quién es un producto
drop policy if exists "solo mis datos" on public.shopping_list;
create policy "solo mis datos" on public.shopping_list for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (household_id is null or household_id = (select public.mi_hogar())));
drop policy if exists "ver la lista de mi hogar" on public.shopping_list;
create policy "ver la lista de mi hogar" on public.shopping_list for select to authenticated using (household_id = (select public.mi_hogar()));
drop policy if exists "marcar en la lista de mi hogar" on public.shopping_list;
create policy "marcar en la lista de mi hogar" on public.shopping_list for update to authenticated
  using (household_id = (select public.mi_hogar())) with check (household_id = (select public.mi_hogar()));
drop policy if exists "quitar de la lista de mi hogar" on public.shopping_list;
create policy "quitar de la lista de mi hogar" on public.shopping_list for delete to authenticated using (household_id = (select public.mi_hogar()));
revoke update on public.shopping_list from anon, authenticated;
grant update (name, checked) on public.shopping_list to authenticated;

-- Cambios al momento en los móviles del hogar
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'shopping_list') then
    alter publication supabase_realtime add table public.shopping_list;
  end if;
end $$;

commit;
