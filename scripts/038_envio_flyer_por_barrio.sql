-- Envío de flyers por barrio: registro de envíos por cliente y baja de avisos por WhatsApp.
-- Aditiva: no modifica datos existentes.
begin;

alter table public.clients add column if not exists whatsapp_opt_out_at timestamptz;

create table if not exists public.event_whatsapp_sends (
  event_id uuid not null references public.events(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  sent_at timestamptz not null default now(),
  sent_by_email text,
  primary key (event_id, client_id)
);

alter table public.event_whatsapp_sends enable row level security;
drop policy if exists event_whatsapp_sends_admin_all on public.event_whatsapp_sends;
create policy event_whatsapp_sends_admin_all on public.event_whatsapp_sends
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

commit;
