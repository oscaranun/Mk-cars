-- Garantía Lluvia: repaso vinculado al lavado original, con reglas antiabuso en la base.
begin;

alter table public.appointments
  add column if not exists warranty_of uuid references public.appointments (id) on delete restrict,
  add column if not exists warranty_mode text check (warranty_mode is null or warranty_mode in ('local', 'domicilio'));

alter table public.appointments drop constraint if exists appointments_warranty_pair_check;
alter table public.appointments add constraint appointments_warranty_pair_check
  check ((warranty_of is null) = (warranty_mode is null) and (warranty_of is null or warranty_of <> id));

-- Un solo repaso activo por lavado (si se cancela, se puede volver a pedir dentro del plazo).
create unique index if not exists appointments_one_warranty_per_wash
  on public.appointments (warranty_of)
  where warranty_of is not null and status <> 'cancelado';

create index if not exists appointments_warranty_of_idx on public.appointments (warranty_of) where warranty_of is not null;

create or replace function public.rain_warranty_deadline(p_id uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(a.confirmed_start, a.requested_start) + make_interval(mins => a.duration_minutes) + interval '24 hours'
  from public.appointments a
  where a.id = p_id
$$;

create or replace function public.admin_claim_rain_warranty(
  p_source uuid,
  p_mode text,
  p_start timestamptz,
  p_rain_confirmed boolean,
  p_exception text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  src public.appointments%rowtype;
  v_deadline timestamptz;
  v_wash_end timestamptz;
  v_price numeric(12, 2);
  v_balance numeric(12, 2);
  v_exception text := nullif(left(trim(coalesce(p_exception, '')), 300), '');
  v_new uuid;
begin
  if not public.is_admin() then raise exception 'No autorizado' using errcode = '42501'; end if;
  if p_mode not in ('local', 'domicilio') then raise exception 'Elegí dónde se hace el repaso.' using errcode = '22023'; end if;
  if not coalesce(p_rain_confirmed, false) then
    raise exception 'Confirmá que llovió en la zona del cliente.' using errcode = '22023';
  end if;
  if p_start is null then raise exception 'Indicá fecha y hora del repaso.' using errcode = '22023'; end if;

  select * into src from public.appointments where id = p_source for update;
  if not found then raise exception 'Turno inexistente' using errcode = 'P0001'; end if;
  if src.warranty_of is not null then
    raise exception 'Un repaso de garantía no genera otra garantía.' using errcode = 'P0001';
  end if;
  if src.status <> 'realizado' then
    raise exception 'La garantía solo aplica a lavados realizados.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.appointments where warranty_of = p_source and status <> 'cancelado') then
    raise exception 'Este lavado ya usó su Garantía Lluvia.' using errcode = 'P0001';
  end if;

  v_balance := public.appointment_final_price(p_source) - coalesce((
    select sum(amount) from public.payments where appointment_id = p_source and voided_at is null and kind = 'servicio'
  ), 0);
  if v_balance > 0 then
    raise exception 'El lavado original tiene saldo pendiente ($%). La garantía aplica a lavados pagos.', v_balance using errcode = 'P0001';
  end if;

  v_wash_end := coalesce(src.confirmed_start, src.requested_start) + make_interval(mins => src.duration_minutes);
  v_deadline := v_wash_end + interval '24 hours';
  if now() > v_deadline and (v_exception is null or length(v_exception) < 5) then
    raise exception 'La garantía venció. Si igual querés otorgarla, indicá el motivo de la excepción.' using errcode = 'P0001';
  end if;
  if p_start < v_wash_end then
    raise exception 'El repaso no puede ser antes del lavado original.' using errcode = '22023';
  end if;
  if p_start > greatest(now(), v_deadline) + interval '3 days' then
    raise exception 'Agendá el repaso dentro de los 3 días siguientes al reclamo.' using errcode = '22023';
  end if;

  v_price := case p_mode when 'domicilio' then 10000 else 0 end;

  insert into public.appointments (
    client_id, vehicle_id, service, address, neighborhood, contact_name, requested_start, confirmed_start, confirmed_at,
    duration_minutes, status, agreed_price, adjusted_price, discount, operator, water_supply, created_by,
    warranty_of, warranty_mode
  ) values (
    src.client_id, src.vehicle_id,
    case p_mode when 'domicilio' then 'Repaso Garantía Lluvia (domicilio)' else 'Repaso Garantía Lluvia (en el local)' end,
    case p_mode when 'domicilio' then src.address else 'En nuestro punto MK Cars' end,
    case p_mode when 'domicilio' then src.neighborhood else null end,
    src.contact_name, p_start, p_start, now(),
    20, 'confirmado', v_price, v_price, 0, src.operator, src.water_supply, auth.uid(),
    p_source, p_mode
  ) returning id into v_new;

  insert into public.appointment_vehicles (appointment_id, vehicle_id, position, category, price_applied, classification, needs_review)
  select v_new, vehicle_id, position, category, 0, classification, false
  from public.appointment_vehicles where appointment_id = p_source;

  insert into public.appointment_notes (appointment_id, body, author_email)
  values (
    v_new,
    concat_ws(E'\n',
      'Garantía Lluvia del lavado del ' || to_char(coalesce(src.confirmed_start, src.requested_start) at time zone 'America/Argentina/Buenos_Aires', 'DD/MM HH24:MI') || '.',
      'Lluvia confirmada por ' || coalesce(auth.jwt() ->> 'email', 'admin') || '.',
      case when v_exception is not null and now() > v_deadline then 'Excepción fuera de plazo: ' || v_exception end
    ),
    auth.jwt() ->> 'email'
  );

  return v_new;
end $$;

revoke all on function public.admin_claim_rain_warranty(uuid, text, timestamptz, boolean, text) from public, anon;
grant execute on function public.admin_claim_rain_warranty(uuid, text, timestamptz, boolean, text) to authenticated;
revoke all on function public.rain_warranty_deadline(uuid) from public, anon;
grant execute on function public.rain_warranty_deadline(uuid) to authenticated;

commit;
