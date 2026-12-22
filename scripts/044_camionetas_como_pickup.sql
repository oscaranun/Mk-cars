-- Camionetas que se cobran como Pick-up (no como SUV): Ford Everest, Toyota SW4,
-- BAIC, Jeep Compass, Jeep Wrangler y Ford Territory.

update vehicle_catalog set category = 'pickup'
where category is distinct from 'pickup_xl' and (
  (brand = 'Ford' and model in ('Everest', 'Territory'))
  or (brand = 'Toyota' and model = 'SW4')
  or (brand = 'Jeep' and model in ('Compass', 'Wrangler'))
  or lower(brand) = 'baic'
);

insert into vehicle_catalog (brand, model, category, aliases)
select v.brand, v.model, 'pickup', v.aliases
from (values
  ('BAIC', 'BJ40', array['bj 40']),
  ('BAIC', 'BJ30', array['bj 30']),
  ('BAIC', 'BJ60', array['bj 60']),
  ('BAIC', 'X35', array[]::text[]),
  ('BAIC', 'X55', array[]::text[])
) as v(brand, model, aliases)
where not exists (
  select 1 from vehicle_catalog c where lower(c.brand) = lower(v.brand) and lower(c.model) = lower(v.model)
);

-- Vehículos ya cargados de clientes: pasan a Pick-up para los próximos turnos.
-- Los turnos ya registrados conservan el precio aplicado.
update vehicles set category = 'pickup'
where category in ('auto', 'suv') and (
  (lower(brand) = 'ford' and lower(model) in ('everest', 'territory'))
  or (lower(brand) = 'toyota' and lower(model) = 'sw4')
  or (lower(brand) = 'jeep' and (lower(model) like 'compass%' or lower(model) like 'wrangler%'))
  or lower(brand) = 'baic'
);
