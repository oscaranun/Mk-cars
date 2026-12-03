-- Gestión de la lista de barrios desde el panel.
drop policy if exists "admins gestionan barrios" on public.barrios;
create policy "admins gestionan barrios" on public.barrios
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Al renombrar un barrio, los turnos guardados con el nombre anterior pasan al nuevo
-- para que los envíos por barrio y las estadísticas los sigan agrupando.
create or replace function public.rename_barrio_appointments()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.name is distinct from old.name then
    update public.appointments
    set neighborhood = new.name
    where public.barrio_key(neighborhood) = public.barrio_key(old.name);
  end if;
  return new;
end;
$$;

drop trigger if exists barrios_rename_appointments on public.barrios;
create trigger barrios_rename_appointments
  after update of name on public.barrios
  for each row execute function public.rename_barrio_appointments();

-- Turnos por barrio de la lista (solo administradores).
create or replace function public.barrio_appointment_counts()
returns table (barrio_id uuid, appointments bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select b.id, count(a.id)
  from public.barrios b
  left join public.appointments a on public.barrio_key(a.neighborhood) = public.barrio_key(b.name)
  where public.is_admin()
  group by b.id
$$;

revoke execute on function public.barrio_appointment_counts() from anon;
