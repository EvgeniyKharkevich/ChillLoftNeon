-- Change all currency defaults from RUB to BYN
ALTER TABLE bookings ALTER COLUMN currency SET DEFAULT 'BYN';
ALTER TABLE extras_catalog ALTER COLUMN currency SET DEFAULT 'BYN';
ALTER TABLE expenses ALTER COLUMN currency SET DEFAULT 'BYN';
ALTER TABLE rent_settings ALTER COLUMN currency SET DEFAULT 'BYN';

-- Backfill any existing RUB values to BYN
UPDATE bookings SET currency = 'BYN' WHERE currency = 'RUB';
UPDATE extras_catalog SET currency = 'BYN' WHERE currency = 'RUB';
UPDATE expenses SET currency = 'BYN' WHERE currency = 'RUB';
UPDATE rent_settings SET currency = 'BYN' WHERE currency = 'RUB';
