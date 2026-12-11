-- Adds "lemon" (Lemon wallet) as a payment method alongside efectivo / transferencia (Galicia).

alter table public.payments drop constraint if exists payments_method_check;
alter table public.payments add constraint payments_method_check
  check (method in ('lemon', 'efectivo', 'transferencia', 'mercadopago', 'otro'));

alter table public.expenses drop constraint if exists expenses_method_check;
alter table public.expenses add constraint expenses_method_check
  check (method in ('lemon', 'efectivo', 'transferencia', 'mercadopago', 'otro'));

alter table public.other_incomes drop constraint if exists other_incomes_method_check;
alter table public.other_incomes add constraint other_incomes_method_check
  check (method in ('lemon', 'efectivo', 'transferencia', 'mercadopago', 'otro'));

-- Every RPC that validates the method uses this exact list; widen it in place so the rest of each function is untouched.
do $$
declare
  fn record;
begin
  for fn in
    select p.oid
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prokind = 'f'
      and pg_get_functiondef(p.oid) like '%(''efectivo'', ''transferencia'', ''mercadopago'', ''otro'')%'
  loop
    execute replace(
      pg_get_functiondef(fn.oid),
      '(''efectivo'', ''transferencia'', ''mercadopago'', ''otro'')',
      '(''lemon'', ''efectivo'', ''transferencia'', ''mercadopago'', ''otro'')'
    );
  end loop;
end $$;
