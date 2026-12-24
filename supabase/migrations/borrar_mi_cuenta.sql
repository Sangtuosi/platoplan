-- Permite que cada usuario borre SU cuenta y SUS datos desde la app. Nadie puede borrar la de otro.
create or replace function public.borrar_mi_cuenta()
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'Hay que iniciar sesión'; end if;
  delete from public.pantry where user_id = uid;
  delete from public.shopping_list where user_id = uid;
  delete from public.history where user_id = uid;
  delete from public.profiles where id = uid;
  delete from auth.users where id = uid;
end $$;
revoke all on function public.borrar_mi_cuenta() from public, anon;
grant execute on function public.borrar_mi_cuenta() to authenticated;
