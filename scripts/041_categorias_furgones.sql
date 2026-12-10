-- Asigna categoría a los modelos del catálogo que no tenían, para que la web
-- marque el tipo de vehículo automáticamente al elegirlos.
-- Furgones y utilitarios se clasifican por tamaño.

update vehicle_catalog set category = 'auto'
where category is null and (brand, model) in (
  ('Peugeot', '408'), ('Kia', 'Soul'), ('Volkswagen', 'CrossFox')
);

-- Furgonetas, utilitarios y monovolúmenes se cobran como SUV
update vehicle_catalog set category = 'suv'
where (category is null or category = 'pickup') and (brand, model) in (
  ('Renault', 'Kangoo'), ('Peugeot', 'Partner'), ('Citroën', 'Berlingo'),
  ('Fiat', 'Fiorino'), ('Fiat', 'Doblò'), ('Chevrolet', 'Spin'),
  ('Chevrolet', 'Zafira'), ('Citroën', 'C4 Picasso'),
  ('Mercedes-Benz', 'Vito'), ('Citroën', 'Jumpy'), ('Peugeot', 'Expert'),
  ('Volkswagen', 'Transporter'), ('Hyundai', 'H-1'), ('Kia', 'Carnival'),
  ('Toyota', 'Hiace')
);

-- Furgones grandes
update vehicle_catalog set category = 'pickup_xl'
where category is null and (brand, model) in (
  ('Mercedes-Benz', 'Sprinter'), ('Renault', 'Master'), ('Fiat', 'Ducato'),
  ('Peugeot', 'Boxer'), ('Ford', 'Transit'), ('Iveco', 'Daily')
);
