-- El barrio (privado o no) del cliente tiene prioridad sobre un distrito o departamento deducido de la dirección.
begin;

update public.barrios
set aliases = array(select distinct unnest(aliases || '{barrio viamonte,b viamonte,rincon de viamonte}'::text[]))
where public.barrio_key(name) = public.barrio_key('Rincón Viamonte');

-- 'barrio' para barrios de la lista y para nombres escritos que no están en ella (barrios privados nuevos).
create or replace function public.zona_kind(p_name text)
returns text
language sql
stable
set search_path = ''
as $$
  select case when coalesce(trim(p_name), '') = '' then null else coalesce(
    (select b.kind from public.barrios b
     where public.barrio_key(b.name) = public.barrio_key(p_name)
        or exists (select 1 from unnest(b.aliases) a where public.barrio_key(a) = public.barrio_key(p_name))
     order by public.barrio_key(b.name) = public.barrio_key(p_name) desc
     limit 1),
    'barrio') end
$$;

-- Un barrio mencionado gana sobre un distrito: "La Puntilla, Palmares Valley" -> Palmares Valley.
create or replace function public.zona_match(p_text text, p_include_streets boolean)
returns text
language sql
stable
set search_path = ''
as $$
  select b.name
  from public.barrios b
  cross join lateral (select public.zona_text(p_text) t) x
  where b.active and b.kind <> 'departamento'
    and ((b.match_free or p_include_streets) and strpos(x.t, public.zona_text(b.name)) > 0
      or exists (select 1 from unnest(b.aliases) a where strpos(x.t, public.zona_text(a)) > 0))
  order by b.kind = 'barrio' desc, length(b.name) desc
  limit 1
$$;

-- Barrio más reciente del cliente, priorizando el elegido a mano.
create or replace function public.client_barrio(p_client_id uuid, p_exclude uuid)
returns text
language sql
stable
set search_path = ''
as $$
  select a.neighborhood
  from public.appointments a
  where a.client_id = p_client_id and a.id is distinct from p_exclude
    and public.zona_kind(a.neighborhood) = 'barrio'
  order by a.neighborhood_auto, a.created_at desc
  limit 1
$$;

create or replace function public.normalize_appointment_neighborhood()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  typed text;
  canonical text;
  manual boolean;
  known text;
begin
  typed := nullif(trim(regexp_replace(coalesce(new.neighborhood, ''), '^\s*(barrio|b[°º]\.?|b\.)\s+', '', 'i')), '');
  typed := regexp_replace(typed, '\s+', ' ', 'g');
  -- Una calle escrita en el campo barrio ("Fragata Moyano 252") no es un barrio.
  if typed is not null and (length(typed) < 2 or typed ~ '[0-9]{2,}') then typed := null; end if;

  manual := tg_op = 'INSERT' or new.neighborhood is distinct from old.neighborhood;

  if typed is not null and (manual or not old.neighborhood_auto or new.address is not distinct from old.address) then
    select b.name into canonical
    from public.barrios b
    where public.barrio_key(b.name) = public.barrio_key(typed)
       or exists (select 1 from unnest(b.aliases) a where public.barrio_key(a) = public.barrio_key(typed))
    order by public.barrio_key(b.name) = public.barrio_key(typed) desc
    limit 1;
    new.neighborhood := coalesce(canonical, typed);
    if manual then new.neighborhood_auto := false; end if;
    return new;
  end if;

  new.neighborhood := public.resolve_zona(new.address);
  -- Si la dirección solo da un distrito o departamento, se usa el barrio ya conocido del cliente.
  if new.client_id is not null and coalesce(public.zona_kind(new.neighborhood), '') <> 'barrio' then
    known := public.client_barrio(new.client_id, new.id);
    if known is not null then new.neighborhood := known; end if;
  end if;
  new.neighborhood_auto := new.neighborhood is not null;
  return new;
end;
$$;

-- Al elegir un barrio a mano, los demás turnos automáticos del cliente con distrito o departamento lo toman.
create or replace function public.propagate_client_barrio()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if pg_trigger_depth() > 1 or new.client_id is null or new.neighborhood_auto
     or public.zona_kind(new.neighborhood) <> 'barrio' then
    return null;
  end if;
  update public.appointments a
  set neighborhood = null
  where a.client_id = new.client_id and a.id <> new.id and a.neighborhood_auto
    and coalesce(public.zona_kind(a.neighborhood), '') <> 'barrio';
  return null;
end;
$$;

drop trigger if exists appointments_propagate_client_barrio on public.appointments;
create trigger appointments_propagate_client_barrio
  after insert or update of neighborhood on public.appointments
  for each row execute function public.propagate_client_barrio();

-- Turnos existentes: los automáticos con distrito/departamento (o vacíos) se recalculan con la nueva prioridad.
update public.appointments
set neighborhood = null
where (neighborhood_auto or coalesce(trim(neighborhood), '') = '')
  and coalesce(public.zona_kind(neighborhood), '') <> 'barrio';

commit;
