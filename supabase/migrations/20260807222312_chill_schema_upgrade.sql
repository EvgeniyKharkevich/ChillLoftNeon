/*
# CHILL booking app — major schema upgrade

## Summary
Renames halls to Chill / Loft / Neon, adds price rules (weekly grid),
exchange rates (monthly, locked for past months), booking templates,
client children with birthdays, booking checklists, payment method
(cash/card), and a cleanliness/behavior review on clients after visits.

## New Tables
1. price_rules — per-day-of-week + time-range pricing for each hall
2. exchange_rates — monthly USD→BYN rate, locked once month passes
3. booking_templates — reusable booking presets for regular clients
4. client_children — children linked to a client with name, birthday, phone
5. booking_checklist — per-booking preparation tasks with done flag

## Modified Tables
- halls: updated names to Chill / Loft / Neon with distinct colors
- bookings: added payment_method (cash/card), checklist_enabled, template_source_id
- clients: added instagram, telegram, cleanliness_rating, behavior_rating,
  review_note, last_review_date, cancelled_booking_date, cancelled_booking_note

## Security
All new tables get RLS enabled with anon+authenticated full CRUD (single-tenant no-auth app).
Existing policies unchanged.
*/

-- ── Halls: rename to Chill / Loft / Neon ──
UPDATE halls SET name = 'Chill', color = '#22d3ee', sort_order = 1 WHERE sort_order = 1 OR name = 'Chill';
UPDATE halls SET name = 'Loft',  color = '#f59e0b', sort_order = 2 WHERE sort_order = 2 OR name = 'Loft';
UPDATE halls SET name = 'Neon',  color = '#ec4899', sort_order = 3 WHERE sort_order = 3 OR name = 'Neon';

-- Ensure 3 halls exist
INSERT INTO halls (name, color, sort_order)
SELECT 'Chill', '#22d3ee', 1 WHERE NOT EXISTS (SELECT 1 FROM halls WHERE name = 'Chill');
INSERT INTO halls (name, color, sort_order)
SELECT 'Loft', '#f59e0b', 2 WHERE NOT EXISTS (SELECT 1 FROM halls WHERE name = 'Loft');
INSERT INTO halls (name, color, sort_order)
SELECT 'Neon', '#ec4899', 3 WHERE NOT EXISTS (SELECT 1 FROM halls WHERE name = 'Neon');

-- ── bookings: new columns ──
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS payment_method text DEFAULT 'cash';
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS checklist_enabled boolean DEFAULT true;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS template_source_id uuid;

-- ── clients: new columns ──
ALTER TABLE clients ADD COLUMN IF NOT EXISTS instagram text;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS telegram text;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS cleanliness_rating text;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS behavior_rating text;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS review_note text;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS last_review_date date;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS cancelled_booking_date date;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS cancelled_booking_note text;

-- Migrate existing social_link into instagram/telegram heuristically
UPDATE clients SET instagram = social_link WHERE social_link IS NOT NULL AND instagram IS NULL;

-- ── price_rules table ──
CREATE TABLE IF NOT EXISTS price_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hall_id uuid REFERENCES halls(id) ON DELETE CASCADE,
  day_of_week smallint NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
  start_time time NOT NULL DEFAULT '00:00',
  end_time time NOT NULL DEFAULT '23:59',
  price numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'BYN',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE price_rules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_price_rules" ON price_rules;
CREATE POLICY "anon_select_price_rules" ON price_rules FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_price_rules" ON price_rules;
CREATE POLICY "anon_insert_price_rules" ON price_rules FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_price_rules" ON price_rules;
CREATE POLICY "anon_update_price_rules" ON price_rules FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_price_rules" ON price_rules;
CREATE POLICY "anon_delete_price_rules" ON price_rules FOR DELETE TO anon, authenticated USING (true);

-- ── exchange_rates table ──
CREATE TABLE IF NOT EXISTS exchange_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  year_month text NOT NULL UNIQUE,
  rate numeric NOT NULL DEFAULT 3.2,
  locked boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE exchange_rates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_exchange_rates" ON exchange_rates;
CREATE POLICY "anon_select_exchange_rates" ON exchange_rates FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_exchange_rates" ON exchange_rates;
CREATE POLICY "anon_insert_exchange_rates" ON exchange_rates FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_exchange_rates" ON exchange_rates;
CREATE POLICY "anon_update_exchange_rates" ON exchange_rates FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_exchange_rates" ON exchange_rates;
CREATE POLICY "anon_delete_exchange_rates" ON exchange_rates FOR DELETE TO anon, authenticated USING (true);

-- Lock exchange rates for all past months
UPDATE exchange_rates SET locked = true
  WHERE year_month < to_char(now(), 'YYYY-MM');

-- ── booking_templates table ──
CREATE TABLE IF NOT EXISTS booking_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  hall_id uuid REFERENCES halls(id) ON DELETE CASCADE,
  start_time time,
  end_time time,
  duration_hours numeric,
  extras jsonb DEFAULT '[]'::jsonb,
  base_price numeric DEFAULT 0,
  currency text DEFAULT 'BYN',
  note text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE booking_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_templates" ON booking_templates;
CREATE POLICY "anon_select_templates" ON booking_templates FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_templates" ON booking_templates;
CREATE POLICY "anon_insert_templates" ON booking_templates FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_templates" ON booking_templates;
CREATE POLICY "anon_update_templates" ON booking_templates FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_templates" ON booking_templates;
CREATE POLICY "anon_delete_templates" ON booking_templates FOR DELETE TO anon, authenticated USING (true);

-- ── client_children table ──
CREATE TABLE IF NOT EXISTS client_children (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name text NOT NULL,
  birthday date,
  phone text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE client_children ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_children" ON client_children;
CREATE POLICY "anon_select_children" ON client_children FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_children" ON client_children;
CREATE POLICY "anon_insert_children" ON client_children FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_children" ON client_children;
CREATE POLICY "anon_update_children" ON client_children FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_children" ON client_children;
CREATE POLICY "anon_delete_children" ON client_children FOR DELETE TO anon, authenticated USING (true);

-- ── booking_checklist table ──
CREATE TABLE IF NOT EXISTS booking_checklist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  label text NOT NULL,
  done boolean NOT NULL DEFAULT false,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE booking_checklist ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_checklist" ON booking_checklist;
CREATE POLICY "anon_select_checklist" ON booking_checklist FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_checklist" ON booking_checklist;
CREATE POLICY "anon_insert_checklist" ON booking_checklist FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_checklist" ON booking_checklist;
CREATE POLICY "anon_update_checklist" ON booking_checklist FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_checklist" ON booking_checklist;
CREATE POLICY "anon_delete_checklist" ON booking_checklist FOR DELETE TO anon, authenticated USING (true);

-- ── Settings: cleaning time ──
CREATE TABLE IF NOT EXISTS app_settings (
  id int PRIMARY KEY DEFAULT 1,
  cleaning_minutes int NOT NULL DEFAULT 30,
  default_hourly_price numeric NOT NULL DEFAULT 30,
  updated_at timestamptz DEFAULT now()
);

INSERT INTO app_settings (id, cleaning_minutes, default_hourly_price)
VALUES (1, 30, 30)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_settings" ON app_settings;
CREATE POLICY "anon_select_settings" ON app_settings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_update_settings" ON app_settings;
CREATE POLICY "anon_update_settings" ON app_settings FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_insert_settings" ON app_settings;
CREATE POLICY "anon_insert_settings" ON app_settings FOR INSERT TO anon, authenticated WITH CHECK (true);

-- ── Seed default price rules for each hall (Mon-Thu 30, Fri-Sun 50) ──
INSERT INTO price_rules (hall_id, day_of_week, start_time, end_time, price, currency)
SELECT h.id, d.dow, '00:00', '23:59', CASE WHEN d.dow < 4 THEN 30 ELSE 50 END, 'BYN'
FROM halls h
CROSS JOIN (VALUES (0),(1),(2),(3),(4),(5),(6)) AS d(dow)
WHERE NOT EXISTS (
  SELECT 1 FROM price_rules pr WHERE pr.hall_id = h.id AND pr.day_of_week = d.dow
);

-- ── Seed exchange rate for current month if missing ──
INSERT INTO exchange_rates (year_month, rate, locked)
VALUES (to_char(now(), 'YYYY-MM'), 3.2, false)
ON CONFLICT (year_month) DO NOTHING;
