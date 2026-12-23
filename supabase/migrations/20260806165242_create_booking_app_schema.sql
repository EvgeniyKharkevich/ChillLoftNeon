/*
# Hall Booking App — initial schema

Single-tenant app (no sign-in). All tables are intentionally shared, so policies
use `TO anon, authenticated` with `USING (true)` / `WITH CHECK (true)`.

1. New Tables
- `halls` — the three bookable halls (seeded).
  - id (uuid, pk), name (text), color (text for UI accent), sort_order (int)
- `extras_catalog` — optional add-on services (VR glasses, dishes, etc.).
  - id (uuid, pk), name (text), price (numeric), active (bool)
- `bookings` — a reservation for a hall on a date + time slot.
  - id (uuid, pk), hall_id (fk), booking_date (date), start_time (time), end_time (time),
    client_name (text), phone (text), social_link (text), base_price (numeric),
    extras (jsonb array of {name, price}), total_price (numeric), note (text),
    status (text: confirmed/completed/cancelled), created_at (timestamptz)
- `expenses` — operational spending (cleaning, purchases).
  - id (uuid, pk), expense_date (date), category (text), description (text),
    amount (numeric), created_at (timestamptz)
- `clients` — derived/managed client directory for reminders.
  - id (uuid, pk), name (text), phone (text), social_link (text),
    last_booked_at (timestamptz), total_visits (int), created_at (timestamptz)

2. Security
- RLS enabled on every table.
- Anon + authenticated full CRUD (shared data, no ownership boundaries).

3. Notes
- `bookings.extras` is a jsonb array so each booking records the add-ons chosen at
  booking time (price snapshot), independent of later catalog edits.
- `clients` is maintained app-side: on booking create, upsert by (name, phone).
*/

CREATE TABLE IF NOT EXISTS halls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  color text NOT NULL DEFAULT '#2563eb',
  sort_order int NOT NULL DEFAULT 0
);

ALTER TABLE halls ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_select_halls" ON halls;
CREATE POLICY "anon_select_halls" ON halls FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_halls" ON halls;
CREATE POLICY "anon_insert_halls" ON halls FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_halls" ON halls;
CREATE POLICY "anon_update_halls" ON halls FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_halls" ON halls;
CREATE POLICY "anon_delete_halls" ON halls FOR DELETE TO anon, authenticated USING (true);

CREATE TABLE IF NOT EXISTS extras_catalog (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  price numeric NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE extras_catalog ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_select_extras" ON extras_catalog;
CREATE POLICY "anon_select_extras" ON extras_catalog FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_extras" ON extras_catalog;
CREATE POLICY "anon_insert_extras" ON extras_catalog FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_extras" ON extras_catalog;
CREATE POLICY "anon_update_extras" ON extras_catalog FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_extras" ON extras_catalog;
CREATE POLICY "anon_delete_extras" ON extras_catalog FOR DELETE TO anon, authenticated USING (true);

CREATE TABLE IF NOT EXISTS bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hall_id uuid NOT NULL REFERENCES halls(id) ON DELETE CASCADE,
  booking_date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  client_name text NOT NULL,
  phone text,
  social_link text,
  base_price numeric NOT NULL DEFAULT 0,
  extras jsonb NOT NULL DEFAULT '[]'::jsonb,
  total_price numeric NOT NULL DEFAULT 0,
  note text,
  status text NOT NULL DEFAULT 'confirmed',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_select_bookings" ON bookings;
CREATE POLICY "anon_select_bookings" ON bookings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_bookings" ON bookings;
CREATE POLICY "anon_insert_bookings" ON bookings FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_bookings" ON bookings;
CREATE POLICY "anon_update_bookings" ON bookings FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_bookings" ON bookings;
CREATE POLICY "anon_delete_bookings" ON bookings FOR DELETE TO anon, authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_bookings_date ON bookings(booking_date);
CREATE INDEX IF NOT EXISTS idx_bookings_hall_date ON bookings(hall_id, booking_date);

CREATE TABLE IF NOT EXISTS expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_date date NOT NULL,
  category text NOT NULL,
  description text,
  amount numeric NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_select_expenses" ON expenses;
CREATE POLICY "anon_select_expenses" ON expenses FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_expenses" ON expenses;
CREATE POLICY "anon_insert_expenses" ON expenses FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_expenses" ON expenses;
CREATE POLICY "anon_update_expenses" ON expenses FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_expenses" ON expenses;
CREATE POLICY "anon_delete_expenses" ON expenses FOR DELETE TO anon, authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(expense_date);

CREATE TABLE IF NOT EXISTS clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text,
  social_link text,
  last_booked_at timestamptz,
  total_visits int NOT NULL DEFAULT 0,
  note text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_select_clients" ON clients;
CREATE POLICY "anon_select_clients" ON clients FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_clients" ON clients;
CREATE POLICY "anon_insert_clients" ON clients FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_clients" ON clients;
CREATE POLICY "anon_update_clients" ON clients FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_clients" ON clients;
CREATE POLICY "anon_delete_clients" ON clients FOR DELETE TO anon, authenticated USING (true);

CREATE UNIQUE INDEX IF NOT EXISTS idx_clients_name_phone ON clients (name, phone);

-- Seed the three halls
INSERT INTO halls (name, color, sort_order) VALUES
  ('Зал «Лофт»',   '#2563eb', 1),
  ('Зал «Студия»', '#16a34a', 2),
  ('Зал «Терраса»','#d97706', 3)
ON CONFLICT DO NOTHING;

-- Seed a few common extras
INSERT INTO extras_catalog (name, price) VALUES
  ('VR-очки', 1500),
  ('Посуда (комплект)', 800),
  ('Колонка JBL', 1000),
  ('Проектор', 2000),
  ('Декор / шары', 2500)
ON CONFLICT DO NOTHING;
