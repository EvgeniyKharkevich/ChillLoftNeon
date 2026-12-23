import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(url, anonKey, {
  auth: { persistSession: false },
  realtime: { params: { eventsPerSeconds: 5 } },
});

export type Currency = 'BYN' | 'USD';

export const CURRENCIES: { code: Currency; label: string; symbol: string }[] = [
  { code: 'BYN', label: 'Белорусский рубль', symbol: 'Br' },
  { code: 'USD', label: 'Доллар', symbol: '$' },
];

export const CURRENCY_SYMBOL: Record<Currency, string> = {
  BYN: 'Br',
  USD: '$',
};

export type Hall = {
  id: string;
  name: string;
  color: string;
  sort_order: number;
};

export type Extra = {
  id: string;
  name: string;
  price: number;
  currency: Currency;
  active: boolean;
  created_at: string;
};

export type BookingExtra = {
  id: string;
  name: string;
  price: number;
  currency: Currency;
};

export type PaymentType = 'full' | 'deposit' | 'unpaid';
export type PaymentMethod = 'cash' | 'card';

export type Booking = {
  id: string;
  hall_id: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  client_name: string;
  phone: string | null;
  social_link: string | null;
  base_price: number;
  extras: BookingExtra[];
  total_price: number;
  payment_type: PaymentType;
  amount_paid: number;
  currency: Currency;
  note: string | null;
  status: string;
  created_at: string;
  payment_method: PaymentMethod | null;
  checklist_enabled: boolean;
  template_source_id: string | null;
};

export type Expense = {
  id: string;
  expense_date: string;
  category: string;
  description: string | null;
  amount: number;
  currency: Currency;
  created_at: string;
};

export type RentSetting = {
  id: string;
  hall_id: string;
  year_month: string;
  amount: number;
  currency: Currency;
  created_at: string;
  updated_at: string;
};

export type ClientChild = {
  id: string;
  client_id: string;
  name: string;
  birthday: string | null;
  phone: string | null;
  created_at: string;
};

export type Client = {
  id: string;
  name: string;
  phone: string | null;
  social_link: string | null;
  instagram: string | null;
  telegram: string | null;
  last_booked_at: string | null;
  total_visits: number;
  note: string | null;
  created_at: string;
  cleanliness_rating: string | null;
  behavior_rating: string | null;
  review_note: string | null;
  last_review_date: string | null;
  cancelled_booking_date: string | null;
  cancelled_booking_note: string | null;
};

export type PriceRule = {
  id: string;
  hall_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  price: number;
  currency: Currency;
  created_at: string;
};

export type ExchangeRate = {
  id: string;
  year_month: string;
  rate: number;
  locked: boolean;
  created_at: string;
  updated_at: string;
};

export type BookingTemplate = {
  id: string;
  name: string;
  hall_id: string | null;
  start_time: string | null;
  end_time: string | null;
  duration_hours: number | null;
  extras: BookingExtra[];
  base_price: number;
  currency: Currency;
  note: string | null;
  created_at: string;
};

export type ChecklistItem = {
  id: string;
  booking_id: string;
  label: string;
  done: boolean;
  sort_order: number;
  created_at: string;
};

export type AppSettings = {
  id: number;
  cleaning_minutes: number;
  default_hourly_price: number;
  updated_at: string;
};

const DEFAULT_RATE = 3.2;

export function getRateForMonth(rates: ExchangeRate[], ym: string): number {
  return rates.find((r) => r.year_month === ym)?.rate ?? DEFAULT_RATE;
}

export function toBYN(amount: number, currency: Currency, rate: number = DEFAULT_RATE): number {
  return currency === 'USD' ? amount * rate : amount;
}

export function bynToUSD(amount: number, rate: number = DEFAULT_RATE): number {
  return amount / rate;
}

export function formatDual(amountByn: number, rate: number = DEFAULT_RATE): { byn: string; usd: string } {
  return {
    byn: new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(amountByn) + ' Br',
    usd: '$' + new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(amountByn / rate),
  };
}
