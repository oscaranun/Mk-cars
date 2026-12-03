-- Lista de barrios para elegir en la reserva y en el panel.
create table if not exists public.barrios (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 120),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function public.barrio_key(value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(regexp_replace(translate(trim(coalesce(value, '')), 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun'), '\s+', ' ', 'g'))
$$;

create unique index if not exists barrios_name_key on public.barrios (public.barrio_key(name));

alter table public.barrios enable row level security;

drop policy if exists "barrios activos visibles" on public.barrios;
create policy "barrios activos visibles" on public.barrios for select using (active);

insert into public.barrios (name) values
  ('Las Jarillas'), ('Palmares'), ('Bombal'), ('Las Acacias'), ('5ta Sección'),
  ('Palmares Valley'), ('Huerto del Sol'), ('Clínica Fiorentina'), ('Chacras de Farrel'),
  ('Rincón Viamonte'), ('El Huerto'), ('Dalvian'), ('Gran Boedo'), ('Maipú'),
  ('Fundos de Elda'), ('Mendoza Norte')
on conflict do nothing;

-- Si el barrio escrito coincide con uno de la lista (sin importar mayúsculas ni tildes), se guarda con el nombre de la lista.
create or replace function public.normalize_appointment_neighborhood()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  canonical text;
begin
  if new.neighborhood is null or trim(new.neighborhood) = '' then
    new.neighborhood := nullif(trim(new.neighborhood), '');
    return new;
  end if;
  select b.name into canonical
  from public.barrios b
  where public.barrio_key(b.name) = public.barrio_key(new.neighborhood)
  limit 1;
  new.neighborhood := coalesce(canonical, regexp_replace(trim(new.neighborhood), '\s+', ' ', 'g'));
  return new;
end;
$$;

drop trigger if exists appointments_normalize_neighborhood on public.appointments;
create trigger appointments_normalize_neighborhood
  before insert or update of neighborhood on public.appointments
  for each row execute function public.normalize_appointment_neighborhood();

update public.appointments set neighborhood = neighborhood where neighborhood is not null;
