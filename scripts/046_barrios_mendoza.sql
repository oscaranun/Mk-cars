-- Base de barrios, distritos y departamentos del Gran Mendoza y asignación automática del barrio de cada turno.
begin;

alter table public.barrios add column if not exists department text;
alter table public.barrios add column if not exists kind text not null default 'barrio';
alter table public.barrios add column if not exists aliases text[] not null default '{}';
-- false: el nombre también es una calle común, solo cuenta si se escribe "Barrio X" o se elige de la lista.
alter table public.barrios add column if not exists match_free boolean not null default true;
alter table public.barrios drop constraint if exists barrios_kind_check;
alter table public.barrios add constraint barrios_kind_check check (kind in ('barrio', 'distrito', 'departamento'));

alter table public.appointments add column if not exists neighborhood_auto boolean not null default false;

insert into public.barrios (name, department, kind, match_free, aliases) values
  -- Departamentos (última instancia)
  ('Capital', 'Capital', 'departamento', true, '{ciudad de mendoza,mendoza capital,cuidad mendoza,ciudad mendoza,cdad de mendoza}'),
  ('Godoy Cruz', 'Godoy Cruz', 'departamento', true, '{}'),
  ('Guaymallén', 'Guaymallén', 'departamento', true, '{gllen}'),
  ('Las Heras', 'Las Heras', 'departamento', true, '{}'),
  ('Luján de Cuyo', 'Luján de Cuyo', 'departamento', true, '{lujan}'),
  ('Maipú', 'Maipú', 'departamento', true, '{}'),
  ('Lavalle', 'Lavalle', 'departamento', true, '{}'),
  -- Capital
  ('Parque Central', 'Capital', 'distrito', true, '{1ra seccion,primera seccion}'),
  ('Barrio Cívico', 'Capital', 'distrito', true, '{2da seccion,segunda seccion}'),
  ('3ra Sección', 'Capital', 'distrito', true, '{tercera seccion,3a seccion,parque o higgins,parque ohiggins}'),
  ('4ta Sección', 'Capital', 'distrito', true, '{cuarta seccion,4a seccion,area fundacional}'),
  ('5ta Sección', 'Capital', 'distrito', true, '{quinta seccion,5a seccion,residencial sur}'),
  ('6ta Sección', 'Capital', 'distrito', true, '{sexta seccion,6a seccion,residencial norte}'),
  ('7ma Sección', 'Capital', 'distrito', true, '{septima seccion,7a seccion,residencial parque}'),
  ('8va Sección', 'Capital', 'distrito', true, '{octava seccion,8a seccion,aeroparque}'),
  ('9na Sección', 'Capital', 'distrito', true, '{novena seccion,9a seccion,parque general san martin}'),
  ('10ma Sección', 'Capital', 'distrito', true, '{decima seccion,10a seccion,residencial los cerros}'),
  ('11va Sección', 'Capital', 'distrito', true, '{undecima seccion,11a seccion}'),
  ('Dalvian', 'Capital', 'barrio', true, '{}'),
  ('La Favorita', 'Capital', 'barrio', true, '{}'),
  ('San Agustín', 'Capital', 'barrio', false, '{}'),
  -- Godoy Cruz
  ('Bombal', 'Godoy Cruz', 'barrio', true, '{}'),
  ('Bombal Sur', 'Godoy Cruz', 'barrio', true, '{}'),
  ('Palmares', 'Godoy Cruz', 'barrio', true, '{palamres}'),
  ('Palmares Valley', 'Godoy Cruz', 'barrio', true, '{palamres valley}'),
  ('La Estanzuela', 'Godoy Cruz', 'barrio', true, '{}'),
  ('Trapiche', 'Godoy Cruz', 'barrio', true, '{}'),
  ('San Francisco del Monte', 'Godoy Cruz', 'distrito', true, '{}'),
  ('Benegas', 'Godoy Cruz', 'distrito', false, '{gobernador benegas,gdor benegas}'),
  ('Las Tortugas', 'Godoy Cruz', 'distrito', true, '{}'),
  ('Presidente Sarmiento', 'Godoy Cruz', 'distrito', true, '{pte sarmiento}'),
  ('Villa Marini', 'Godoy Cruz', 'distrito', true, '{}'),
  ('Villa Hipódromo', 'Godoy Cruz', 'distrito', true, '{}'),
  ('Villa del Parque', 'Godoy Cruz', 'distrito', true, '{}'),
  -- Luján de Cuyo
  ('Chacras de Coria', 'Luján de Cuyo', 'distrito', true, '{chacras}'),
  ('Mayor Drummond', 'Luján de Cuyo', 'distrito', true, '{drummond}'),
  ('Carrodilla', 'Luján de Cuyo', 'distrito', true, '{}'),
  ('La Puntilla', 'Luján de Cuyo', 'distrito', true, '{}'),
  ('Vistalba', 'Luján de Cuyo', 'distrito', true, '{}'),
  ('Perdriel', 'Luján de Cuyo', 'distrito', true, '{}'),
  ('Agrelo', 'Luján de Cuyo', 'distrito', true, '{}'),
  ('Ugarteche', 'Luján de Cuyo', 'distrito', true, '{}'),
  ('El Carrizal', 'Luján de Cuyo', 'distrito', true, '{}'),
  ('Las Compuertas', 'Luján de Cuyo', 'distrito', true, '{}'),
  ('Potrerillos', 'Luján de Cuyo', 'distrito', true, '{}'),
  ('Cacheuta', 'Luján de Cuyo', 'distrito', true, '{}'),
  ('Industrial', 'Luján de Cuyo', 'distrito', false, '{}'),
  ('Chacras de Farrel', 'Luján de Cuyo', 'barrio', true, '{}'),
  ('El Huerto', 'Luján de Cuyo', 'barrio', true, '{}'),
  ('Rincón Viamonte', 'Luján de Cuyo', 'barrio', true, '{}'),
  ('La Capilla', 'Luján de Cuyo', 'barrio', true, '{}'),
  ('Las Jarillas', null, 'barrio', true, '{}'),
  ('Las Acacias', null, 'barrio', true, '{}'),
  ('Huerto del Sol', null, 'barrio', true, '{}'),
  ('Fundos de Elda', null, 'barrio', true, '{}'),
  ('Clínica Fiorentina', null, 'barrio', true, '{clinica florentina}'),
  ('Torres del Marquez', null, 'barrio', true, '{torres del marques}'),
  ('La Recova', null, 'barrio', true, '{}'),
  ('Gran Boedo', null, 'barrio', true, '{gran bodeo}'),
  ('Olivos del Torreón', null, 'barrio', true, '{olivos torreon}'),
  -- Maipú
  ('Coquimbito', 'Maipú', 'distrito', true, '{}'),
  ('Cruz de Piedra', 'Maipú', 'distrito', true, '{}'),
  ('Fray Luis Beltrán', 'Maipú', 'distrito', true, '{}'),
  ('General Gutiérrez', 'Maipú', 'distrito', true, '{gral gutierrez}'),
  ('General Ortega', 'Maipú', 'distrito', true, '{gral ortega}'),
  ('Barrancas', 'Maipú', 'distrito', true, '{}'),
  ('Lunlunta', 'Maipú', 'distrito', true, '{}'),
  ('Luzuriaga', 'Maipú', 'distrito', true, '{}'),
  ('Rodeo del Medio', 'Maipú', 'distrito', true, '{}'),
  ('Russell', 'Maipú', 'distrito', true, '{}'),
  ('Lumbreras', 'Maipú', 'distrito', true, '{}'),
  ('San Roque', 'Maipú', 'distrito', false, '{}'),
  -- Guaymallén
  ('Villa Nueva', 'Guaymallén', 'distrito', true, '{}'),
  ('Dorrego', 'Guaymallén', 'distrito', true, '{}'),
  ('Bermejo', 'Guaymallén', 'distrito', true, '{el bermejo}'),
  ('Rodeo de la Cruz', 'Guaymallén', 'distrito', true, '{}'),
  ('Las Cañas', 'Guaymallén', 'distrito', true, '{}'),
  ('El Sauce', 'Guaymallén', 'distrito', true, '{}'),
  ('Nueva Ciudad', 'Guaymallén', 'distrito', true, '{}'),
  ('Capilla del Rosario', 'Guaymallén', 'distrito', true, '{}'),
  ('Jesús Nazareno', 'Guaymallén', 'distrito', true, '{}'),
  ('Buena Nueva', 'Guaymallén', 'distrito', true, '{}'),
  ('Colonia Segovia', 'Guaymallén', 'distrito', true, '{}'),
  ('Corralitos', 'Guaymallén', 'distrito', true, '{los corralitos}'),
  ('Kilómetro 8', 'Guaymallén', 'distrito', true, '{km 8}'),
  ('Kilómetro 11', 'Guaymallén', 'distrito', true, '{km 11}'),
  ('Puente de Hierro', 'Guaymallén', 'distrito', true, '{}'),
  ('San José', 'Guaymallén', 'distrito', false, '{}'),
  ('Pedro Molina', 'Guaymallén', 'distrito', false, '{}'),
  ('Belgrano', 'Guaymallén', 'distrito', false, '{}'),
  ('La Primavera', 'Guaymallén', 'distrito', false, '{}'),
  -- Las Heras
  ('El Challao', 'Las Heras', 'distrito', true, '{challao}'),
  ('Panquehua', 'Las Heras', 'distrito', true, '{}'),
  ('El Plumerillo', 'Las Heras', 'distrito', true, '{plumerillo}'),
  ('El Algarrobal', 'Las Heras', 'distrito', true, '{}'),
  ('El Borbollón', 'Las Heras', 'distrito', true, '{}'),
  ('El Resguardo', 'Las Heras', 'distrito', true, '{}'),
  ('El Zapallar', 'Las Heras', 'distrito', true, '{}'),
  ('La Cieneguita', 'Las Heras', 'distrito', true, '{}'),
  ('Uspallata', 'Las Heras', 'distrito', true, '{}'),
  ('La Bastilla', 'Las Heras', 'barrio', true, '{}'),
  ('Mendoza Norte', null, 'barrio', true, '{}'),
  -- Lavalle
  ('Costa de Araujo', 'Lavalle', 'distrito', true, '{}'),
  ('Villa Tulumaya', 'Lavalle', 'distrito', true, '{}'),
  ('Jocolí', 'Lavalle', 'distrito', true, '{}')
on conflict ((public.barrio_key(name))) do update set
  department = coalesce(public.barrios.department, excluded.department),
  kind = excluded.kind,
  match_free = excluded.match_free,
  aliases = array(select distinct unnest(public.barrios.aliases || excluded.aliases));

-- " texto sin tildes ni signos " para comparar palabras completas.
create or replace function public.zona_text(value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select ' ' || trim(regexp_replace(public.barrio_key(value), '[^a-z0-9]+', ' ', 'g')) || ' '
$$;

-- Barrio o distrito de la lista mencionado en el texto (el nombre más largo gana: "Bombal Sur" antes que "Bombal").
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
  order by length(b.name) desc
  limit 1
$$;

create or replace function public.zona_department(p_text text)
returns text
language sql
stable
set search_path = ''
as $$
  with t as (select public.zona_text(p_text) t),
  found as (
    select b.name, max(strpos(t.t, public.zona_text(n))) pos
    from public.barrios b, t, unnest(b.name || b.aliases) n
    where b.active and b.kind = 'departamento' and strpos(t.t, public.zona_text(n)) > 0
    group by b.name
  )
  select coalesce(
    -- Google pone la ciudad al final: ante "Av. Las Heras 500, Capital" gana la última mencionada.
    (select name from found order by pos desc limit 1),
    (select case
       when m in ('00', '02', '03') then 'Capital'
       when m in ('01', '04', '47') then 'Godoy Cruz'
       when m in ('05', '07', '09') then 'Luján de Cuyo'
       when m in ('11', '13', '15', '17') then 'Maipú'
       when m in ('19', '21', '23', '25', '27', '29', '33') then 'Guaymallén'
       when m in ('39', '41', '43') then 'Las Heras'
     end
     from (select substring(public.barrio_key(p_text) from '\mm55([0-9]{2})') m) pc)
  )
$$;

/* "Sáenz Peña 3912 Barrio La Capilla Lote 16" -> "la capilla". */
create or replace function public.zona_written(p_address text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  rest text;
  w text;
  words text[] := '{}';
begin
  rest := substring(public.barrio_key(p_address) from '(?:^|[^a-z])(?:barrio|b°|bº|b\.)\s*([^,]*)');
  if rest is null then return null; end if;
  foreach w in array regexp_split_to_array(trim(rest), '\s+') loop
    exit when w ~ '[0-9]' or w = any (array['casa', 'lote', 'mz', 'manzana', 'mac', 'md', 'dpto', 'depto', 'lujan',
      'godoy', 'capital', 'guaymallen', 'gllen', 'maipu', 'mendoza']);
    words := words || w;
  end loop;
  rest := trim(regexp_replace(array_to_string(words, ' '), '\s*\mlas heras$', ''));
  return case when length(rest) >= 3 then rest end;
end;
$$;

/* Zona más identificable de una dirección: barrio escrito o de la lista, distrito, o el departamento. */
create or replace function public.resolve_zona(p_address text)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  written text;
  found text;
begin
  if coalesce(trim(p_address), '') = '' then return null; end if;

  written := public.zona_written(p_address);

  if written is not null then
    found := public.zona_match(written, true);
    if found is not null then return found; end if;
  end if;

  found := public.zona_match(p_address, false);
  if found is not null then return found; end if;
  if written is not null then return initcap(written); end if;
  return public.zona_department(p_address);
end;
$$;

-- Lo elegido a mano se respeta (con el nombre de la lista); si falta, se completa desde la dirección.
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
  if new.neighborhood is null and new.client_id is not null then
    select a.neighborhood into new.neighborhood
    from public.appointments a
    where a.client_id = new.client_id and a.id is distinct from new.id and coalesce(trim(a.neighborhood), '') <> ''
    order by a.created_at desc
    limit 1;
  end if;
  new.neighborhood_auto := new.neighborhood is not null;
  return new;
end;
$$;

drop trigger if exists appointments_normalize_neighborhood on public.appointments;
create trigger appointments_normalize_neighborhood
  before insert or update of neighborhood, address on public.appointments
  for each row execute function public.normalize_appointment_neighborhood();

-- Turnos existentes: los manuales se pasan al nombre de la lista y los vacíos se completan.
update public.appointments set neighborhood = neighborhood where coalesce(trim(neighborhood), '') <> '';
update public.appointments set neighborhood = null where coalesce(trim(neighborhood), '') = '' or neighborhood_auto;
-- Segunda pasada: lo que no se pudo deducir toma el barrio de otro turno del mismo cliente.
update public.appointments set neighborhood = null where coalesce(trim(neighborhood), '') = '';

commit;
