import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import type {
  Booking, Client, ClientChild, Expense, Extra, Hall, RentSetting,
  PriceRule, ExchangeRate, BookingTemplate, ChecklistItem, AppSettings,
} from '@/lib/supabase';

function useTable<T>(
  table: string,
  select: string = '*',
  orderBy?: string
) {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    let q = supabase.from(table).select(select);
    if (orderBy) q = q.order(orderBy);
    const { data } = await q;
    setRows((data as T[]) ?? []);
    setLoading(false);
  }, [table, select, orderBy]);

  useEffect(() => {
    fetch();
    const channel = supabase
      .channel(`rtm-${table}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, fetch)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [fetch, table]);

  return { rows, loading, reload: fetch };
}

export function useHalls() {
  const { rows, loading } = useTable<Hall>('halls', '*', 'sort_order');
  return { halls: rows, loading };
}

export function useExtras() {
  const { rows } = useTable<Extra>('extras_catalog', '*', 'name');
  return rows;
}

export function useClients() {
  const { rows, loading } = useTable<Client>('clients', '*', 'created_at');
  return { clients: rows, loading };
}

export function useAllBookings() {
  const { rows, loading } = useTable<Booking>('bookings', '*', 'created_at');
  return { bookings: rows, loading };
}

export function useBookingsInRange(start: string, end: string) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('bookings')
      .select('*')
      .gte('booking_date', start)
      .lte('booking_date', end)
      .order('start_time')
      .then(({ data }) => {
        setBookings(data ?? []);
        setLoading(false);
      });
    const channel = supabase
      .channel(`bookings-${start}-${end}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => {
        supabase
          .from('bookings')
          .select('*')
          .gte('booking_date', start)
          .lte('booking_date', end)
          .order('start_time')
          .then(({ data }) => setBookings(data ?? []));
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [start, end]);

  return { bookings, loading };
}

export function useExpensesInRange(start: string, end: string) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('expenses')
      .select('*')
      .gte('expense_date', start)
      .lte('expense_date', end)
      .order('expense_date')
      .then(({ data }) => {
        setExpenses(data ?? []);
        setLoading(false);
      });
    const channel = supabase
      .channel(`expenses-${start}-${end}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses' }, () => {
        supabase
          .from('expenses')
          .select('*')
          .gte('expense_date', start)
          .lte('expense_date', end)
          .order('expense_date')
          .then(({ data }) => setExpenses(data ?? []));
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [start, end]);

  return { expenses, loading };
}

export function useRentSettings(ym: string) {
  const [rents, setRents] = useState<RentSetting[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const { data } = await supabase.from('rent_settings').select('*').eq('year_month', ym);
    setRents(data ?? []);
    setLoading(false);
  }, [ym]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { rents, loading, reload };
}

export function usePriceRules() {
  const { rows, loading } = useTable<PriceRule>('price_rules', '*', 'day_of_week');
  return { priceRules: rows, loading };
}

export function useExchangeRates() {
  const { rows } = useTable<ExchangeRate>('exchange_rates', '*', 'year_month');
  return rows;
}

export function useTemplates() {
  const { rows } = useTable<BookingTemplate>('booking_templates', '*', 'name');
  return rows;
}

export function useChildren(clientId: string | null) {
  const [children, setChildren] = useState<ClientChild[]>([]);

  useEffect(() => {
    if (!clientId) { setChildren([]); return; }
    supabase
      .from('client_children')
      .select('*')
      .eq('client_id', clientId)
      .order('created_at')
      .then(({ data }) => setChildren(data ?? []));
    const channel = supabase
      .channel(`children-${clientId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'client_children' }, () => {
        supabase
          .from('client_children')
          .select('*')
          .eq('client_id', clientId)
          .order('created_at')
          .then(({ data }) => setChildren(data ?? []));
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [clientId]);

  return children;
}

export function useChecklist(bookingId: string | null) {
  const [items, setItems] = useState<ChecklistItem[]>([]);

  useEffect(() => {
    if (!bookingId) { setItems([]); return; }
    supabase
      .from('booking_checklist')
      .select('*')
      .eq('booking_id', bookingId)
      .order('sort_order')
      .then(({ data }) => setItems(data ?? []));
    const channel = supabase
      .channel(`checklist-${bookingId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'booking_checklist' }, () => {
        supabase
          .from('booking_checklist')
          .select('*')
          .eq('booking_id', bookingId)
          .order('sort_order')
          .then(({ data }) => setItems(data ?? []));
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [bookingId]);

  return items;
}

export function useAppSettings() {
  const [settings, setSettings] = useState<AppSettings | null>(null);

  useEffect(() => {
    supabase.from('app_settings').select('*').eq('id', 1).maybeSingle().then(({ data }) => {
      setSettings(data as AppSettings | null);
    });
    const channel = supabase
      .channel('app-settings')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'app_settings' }, () => {
        supabase.from('app_settings').select('*').eq('id', 1).maybeSingle().then(({ data }) => {
          setSettings(data as AppSettings | null);
        });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  return settings;
}

export async function fetchClientHistory(name: string, phone: string): Promise<Booking[]> {
  if (!name.trim()) return [];
  let q = supabase.from('bookings').select('*').ilike('client_name', name.trim());
  if (phone.trim()) q = q.or(`phone.eq.${phone.trim()}`);
  const { data } = await q.order('booking_date', { ascending: false }).limit(10);
  return data ?? [];
}

export async function fetchBookingsForMonthDay(monthDay: string): Promise<Booking[]> {
  const { data } = await supabase
    .from('bookings')
    .select('*')
    .filter('booking_date', 'like', `%-${monthDay}`)
    .order('booking_date', { ascending: false });
  return data ?? [];
}

export function useBookingsForDateAcrossYears(monthDay: string) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchBookingsForMonthDay(monthDay).then((data) => {
      setBookings(data);
      setLoading(false);
    });
  }, [monthDay]);

  return { bookings, loading };
}
