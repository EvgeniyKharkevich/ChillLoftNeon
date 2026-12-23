/*
# Hall Booking App — extend schema (payments, currency, rent, client history)

Adds payment tracking, multi-currency extras, monthly rent settings, and
per-client booking history for past-year/month reminders.

1. Modified Tables
- `bookings`
  - `payment_type` text DEFAULT 'full' — 'full' | 'deposit' | 'unpaid'
  - `amount_paid` numeric DEFAULT 0 — money collected at booking (deposit or full)
  - `currency` text DEFAULT 'RUB' — currency for base_price/extras/total
- `extras_catalog`
  - `currency` text DEFAULT 'RUB' — currency of the extra's price
- `clients`
  - `note` already exists; no structural change needed beyond enabling edit.
- `expenses`
  - `currency` text DEFAULT 'RUB' — currency of the expense amount

2. New Tables
- `rent_settings` — monthly rent per hall, edited manually each month.
  - id (uuid, pk), hall_id (fk), year_month (text 'YYYY-MM'), amount (numeric),
    currency (text), created_at, updated_at
  - UNIQUE(hall_id, year_month)

3. Security
- RLS enabled on `rent_settings`, anon + authenticated full CRUD.
- Existing tables: no policy changes (columns added, policies already open).

4. Notes
- `bookings.currency` lets each booking record its own currency; the dashboard
  converts to RUB using a fixed rate table in the app for aggregation.
- `rent_settings` stores one row per hall per month so the owner can adjust rent
  each month; the Expenses view pulls these into the monthly expense total.
- No data is lost: all new columns have defaults.
*/

ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS payment_type text NOT NULL DEFAULT 'full',
  ADD COLUMN IF NOT EXISTS amount_paid numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'RUB';

ALTER TABLE extras_catalog
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'RUB';

ALTER TABLE expenses
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'RUB';

CREATE TABLE IF NOT EXISTS rent_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hall_id uuid NOT NULL REFERENCES halls(id) ON DELETE CASCADE,
  year_month text NOT NULL,
  amount numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'RUB',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE rent_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_select_rent" ON rent_settings;
CREATE POLICY "anon_select_rent" ON rent_settings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_rent" ON rent_settings;
CREATE POLICY "anon_insert_rent" ON rent_settings FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_rent" ON rent_settings;
CREATE POLICY "anon_update_rent" ON rent_settings FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_rent" ON rent_settings;
CREATE POLICY "anon_delete_rent" ON rent_settings FOR DELETE TO anon, authenticated USING (true);

CREATE UNIQUE INDEX IF NOT EXISTS idx_rent_hall_month ON rent_settings(hall_id, year_month);

-- Backfill existing extras with RUB currency
UPDATE extras_catalog SET currency = 'RUB' WHERE currency IS NULL OR currency = '';
UPDATE bookings SET currency = 'RUB' WHERE currency IS NULL OR currency = '';
UPDATE expenses SET currency = 'RUB' WHERE currency IS NULL OR currency = '';
