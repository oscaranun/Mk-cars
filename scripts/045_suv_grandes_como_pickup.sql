-- SUVs y utilitarios grandes se cobran por tamaño (largo aproximado):
--   Pick-up XL: 4,95 m o más, y furgonetas de pasajeros grandes.
--   Pick-up:    entre ~4,60 m y 4,95 m, o 7 plazas.
-- Las SUV compactas (< 4,60 m) y los utilitarios chicos siguen como SUV.

update vehicle_catalog set category = 'pickup_xl'
where (brand, model) in (
  ('Audi', 'Q7'), ('Audi', 'Q8'), ('BMW', 'X6'), ('Volvo', 'XC90'),
  ('Toyota', 'Land Cruiser'), ('Honda', 'Pilot'), ('Nissan', 'Pathfinder'),
  ('Kia', 'Carnival'), ('Hyundai', 'H-1'), ('Toyota', 'Hiace'),
  ('Volkswagen', 'Transporter'), ('Mercedes-Benz', 'Vito'),
  ('Citroën', 'Jumpy'), ('Peugeot', 'Expert')
);

update vehicle_catalog set category = 'pickup'
where category = 'suv' and (brand, model) in (
  ('Audi', 'Q5'), ('BMW', 'X3'), ('BMW', 'X5'),
  ('BYD', 'Song Plus'), ('BYD', 'Song Pro'), ('Chery', 'Tiggo 8'),
  ('Chevrolet', 'Captiva'), ('Chevrolet', 'Equinox'), ('Chevrolet', 'Trailblazer'),
  ('Dodge', 'Journey'), ('Ford', 'Bronco'), ('Ford', 'Kuga'), ('Haval', 'H6'),
  ('Honda', 'CR-V'), ('Hyundai', 'Santa Fe'), ('Hyundai', 'Tucson'),
  ('Jeep', 'Cherokee'), ('Jeep', 'Commander'), ('Jeep', 'Grand Cherokee'),
  ('Kia', 'Sorento'), ('Kia', 'Sportage'),
  ('Mercedes-Benz', 'GLB'), ('Mercedes-Benz', 'GLC'), ('Mercedes-Benz', 'GLE'),
  ('Mitsubishi', 'Montero'), ('Mitsubishi', 'Outlander'),
  ('Nissan', 'Murano'), ('Nissan', 'X-Trail'), ('Peugeot', '5008'),
  ('Renault', 'Koleos'), ('Toyota', 'RAV4'), ('Volkswagen', 'Tiguan'),
  ('Volkswagen', 'Touareg'), ('Volvo', 'XC60')
);

-- Vehículos ya cargados de clientes: misma regla, por marca + prefijo de modelo.
-- Los turnos ya registrados conservan el precio aplicado.
update vehicles v set category = c.category
from vehicle_catalog c
where v.category in ('auto', 'suv', 'pickup')
  and c.category in ('pickup', 'pickup_xl')
  and lower(v.brand) = lower(c.brand)
  and lower(v.model) like lower(c.model) || '%'
  and (c.category = 'pickup_xl' or v.category <> 'pickup')
  and (c.brand, c.model) in (
    ('Audi', 'Q7'), ('Audi', 'Q8'), ('BMW', 'X6'), ('Volvo', 'XC90'),
    ('Toyota', 'Land Cruiser'), ('Honda', 'Pilot'), ('Nissan', 'Pathfinder'),
    ('Kia', 'Carnival'), ('Hyundai', 'H-1'), ('Toyota', 'Hiace'),
    ('Volkswagen', 'Transporter'), ('Mercedes-Benz', 'Vito'),
    ('Citroën', 'Jumpy'), ('Peugeot', 'Expert'),
    ('Audi', 'Q5'), ('BMW', 'X3'), ('BMW', 'X5'),
    ('BYD', 'Song Plus'), ('BYD', 'Song Pro'), ('Chery', 'Tiggo 8'),
    ('Chevrolet', 'Captiva'), ('Chevrolet', 'Equinox'), ('Chevrolet', 'Trailblazer'),
    ('Dodge', 'Journey'), ('Ford', 'Bronco'), ('Ford', 'Kuga'), ('Haval', 'H6'),
    ('Honda', 'CR-V'), ('Hyundai', 'Santa Fe'), ('Hyundai', 'Tucson'),
    ('Jeep', 'Cherokee'), ('Jeep', 'Commander'), ('Jeep', 'Grand Cherokee'),
    ('Kia', 'Sorento'), ('Kia', 'Sportage'),
    ('Mercedes-Benz', 'GLB'), ('Mercedes-Benz', 'GLC'), ('Mercedes-Benz', 'GLE'),
    ('Mitsubishi', 'Montero'), ('Mitsubishi', 'Outlander'),
    ('Nissan', 'Murano'), ('Nissan', 'X-Trail'), ('Peugeot', '5008'),
    ('Renault', 'Koleos'), ('Toyota', 'RAV4'), ('Volkswagen', 'Tiguan'),
    ('Volkswagen', 'Touareg'), ('Volvo', 'XC60')
  );
