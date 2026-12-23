import { useEffect, useMemo, useState } from 'react';
import { useAllBookings } from '@/lib/hooks';
import { useExpensesInRange } from '@/lib/hooks';
import { supabase } from '@/lib/supabase';
import type { Hall, RentSetting } from '@/lib/supabase';
import { toBYN, bynToUSD } from '@/lib/supabase';
import {
  addDays,
  endOfMonth,
  endOfWeek,
  endOfYear,
  formatBYN,
  formatUSD,
  formatDateShort,
  startOfMonth,
  startOfWeek,
  startOfYear,
  toISODate,
} from '@/lib/date';
import { TrendingUp, TrendingDown, Wallet, Calendar, Users, Sparkles, ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';

type Range = 'day' | 'week' | 'month' | 'year';

export function DashboardView({ halls }: { halls: Hall[] }) {
  const [range, setRange] = useState<Range>('month');
  const today = new Date();

  const { start, end, label } = useMemo(() => {
    if (range === 'day') return { start: toISODate(today), end: toISODate(today), label: 'Сегодня' };
    if (range === 'week') return { start: toISODate(startOfWeek(today)), end: toISODate(endOfWeek(today)), label: 'Эта неделя' };
    if (range === 'year') return { start: toISODate(startOfYear(today)), end: toISODate(endOfYear(today)), label: 'Этот год' };
    return { start: toISODate(startOfMonth(today)), end: toISODate(endOfMonth(today)), label: 'Этот месяц' };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range]);

  const { bookings } = useAllBookings();
  const { expenses } = useExpensesInRange(start, end);

  // Fetch rent settings for the current range months
  const [rents, setRents] = useState<RentSetting[]>([]);
  const startRef = start;
  const endRef = end;
  useEffect(() => {
    const months: string[] = [];
    const d = new Date(startRef);
    while (d <= new Date(endRef)) {
      months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
      d.setMonth(d.getMonth() + 1);
    }
    if (months.length === 0) return;
    supabase.from('rent_settings').select('*').in('year_month', months).then(({ data }) => setRents(data ?? []));
  }, [startRef, endRef]);

  const inRange = useMemo(
    () => bookings.filter((b) => b.booking_date >= start && b.booking_date <= end),
    [bookings, start, end]
  );

  const incomeRub = inRange
    .filter((b) => b.status !== 'cancelled')
    .reduce((s, b) => s + toBYN(Number(b.total_price), b.currency ?? 'BYN'), 0);
  const expensesRub = expenses.reduce((s, e) => s + toBYN(Number(e.amount), e.currency ?? 'BYN'), 0);
  const rentRub = rents.reduce((s, r) => s + toBYN(Number(r.amount), r.currency ?? 'BYN'), 0);
  const expensesTotalRub = expensesRub + rentRub;
  const profitRub = incomeRub - expensesTotalRub;
  const bookingCount = inRange.filter((b) => b.status !== 'cancelled').length;
  const cancelledCount = inRange.filter((b) => b.status === 'cancelled').length;
  const avgCheck = bookingCount > 0 ? incomeRub / bookingCount : 0;

  // Past period comparison (same range, previous year)
  const prevYearStart = useMemo(() => {
    const d = new Date(start);
    d.setFullYear(d.getFullYear() - 1);
    return toISODate(d);
  }, [start]);
  const prevYearEnd = useMemo(() => {
    const d = new Date(end);
    d.setFullYear(d.getFullYear() - 1);
    return toISODate(d);
  }, [end]);

  const prevYearBookings = useMemo(
    () => bookings.filter((b) => b.booking_date >= prevYearStart && b.booking_date <= prevYearEnd),
    [bookings, prevYearStart, prevYearEnd]
  );
  const prevIncomeRub = prevYearBookings
    .filter((b) => b.status !== 'cancelled')
    .reduce((s, b) => s + toBYN(Number(b.total_price), b.currency ?? 'BYN'), 0);
  const prevBookingCount = prevYearBookings.filter((b) => b.status !== 'cancelled').length;

  const incomeDelta = prevIncomeRub > 0 ? ((incomeRub - prevIncomeRub) / prevIncomeRub) * 100 : incomeRub > 0 ? 100 : 0;
  const bookingDelta = prevBookingCount > 0 ? ((bookingCount - prevBookingCount) / prevBookingCount) * 100 : bookingCount > 0 ? 100 : 0;

  const byHall = useMemo(() => {
    const m: Record<string, { count: number; income: number }> = {};
    for (const h of halls) m[h.id] = { count: 0, income: 0 };
    for (const b of inRange) {
      if (b.status === 'cancelled') continue;
      if (!m[b.hall_id]) m[b.hall_id] = { count: 0, income: 0 };
      m[b.hall_id].count += 1;
      m[b.hall_id].income += toBYN(Number(b.total_price), b.currency ?? 'BYN');
    }
    return m;
  }, [inRange, halls]);

  const byDay = useMemo(() => {
    const m: Record<string, number> = {};
    for (const b of inRange) {
      if (b.status === 'cancelled') continue;
      m[b.booking_date] = (m[b.booking_date] ?? 0) + toBYN(Number(b.total_price), b.currency ?? 'BYN');
    }
    return m;
  }, [inRange]);

  const maxDay = Math.max(1, ...Object.values(byDay));
  const sortedDays = Object.entries(byDay).sort((a, b) => a[0].localeCompare(b[0]));

  const topExtras = useMemo(() => {
    const m: Record<string, { count: number; revenue: number }> = {};
    for (const b of inRange) {
      if (b.status === 'cancelled') continue;
      for (const ex of b.extras ?? []) {
        m[ex.name] ??= { count: 0, revenue: 0 };
        m[ex.name].count += 1;
        m[ex.name].revenue += toBYN(Number(ex.price), ex.currency ?? 'BYN');
      }
    }
    return Object.entries(m).sort((a, b) => b[1].revenue - a[1].revenue).slice(0, 5);
  }, [inRange]);

  function DeltaBadge({ delta }: { delta: number }) {
    if (delta === 0)
      return (
        <span className="inline-flex items-center gap-1 text-xs text-ink-400">
          <Minus size={12} /> нет изменений
        </span>
      );
    const up = delta > 0;
    return (
      <span className={`inline-flex items-center gap-1 text-xs font-medium ${up ? 'text-emerald-600' : 'text-rose-500'}`}>
        {up ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
        {up ? '+' : ''}{delta.toFixed(0)}% к прошлому году
      </span>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-xl font-semibold text-ink-900">Финансы</h2>
          <p className="text-sm text-ink-500">{label}</p>
        </div>
        <div className="inline-flex rounded-xl bg-ink-100 p-1 flex-wrap">
          {(['day', 'week', 'month', 'year'] as Range[]).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`px-3.5 py-1.5 text-sm font-medium rounded-lg transition ${
                range === r ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500 hover:text-ink-700'
              }`}
            >
              {r === 'day' ? 'День' : r === 'week' ? 'Неделя' : r === 'month' ? 'Месяц' : 'Год'}
            </button>
          ))}
        </div>
      </div>

      {/* Top cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          icon={<TrendingUp size={18} />}
          label="Доход"
          value={formatBYN(incomeRub)}
          subtitle={`≈ ${formatUSD(bynToUSD(incomeRub))}`}
          footer={<DeltaBadge delta={incomeDelta} />}
          accent="from-emerald-500 to-emerald-600"
        />
        <StatCard
          icon={<TrendingDown size={18} />}
          label="Расходы"
          value={formatBYN(expensesTotalRub)}
          subtitle={`≈ ${formatUSD(bynToUSD(expensesTotalRub))}${rentRub > 0 ? ` · аренда ${formatBYN(rentRub)}` : ''}`}
          accent="from-rose-500 to-rose-600"
        />
        <StatCard
          icon={<Wallet size={18} />}
          label="Прибыль"
          value={formatBYN(profitRub)}
          subtitle={`≈ ${formatUSD(bynToUSD(profitRub))}`}
          accent={profitRub >= 0 ? 'from-brand-600 to-brand-700' : 'from-amber-500 to-amber-600'}
        />
        <StatCard
          icon={<Calendar size={18} />}
          label="Броней"
          value={`${bookingCount}`}
          footer={<DeltaBadge delta={bookingDelta} />}
          subtitle={cancelledCount > 0 ? `${cancelledCount} отмен` : undefined}
          accent="from-ink-700 to-ink-900"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        {/* By hall */}
        <div className="rounded-2xl border border-ink-100 bg-white p-5">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles size={16} className="text-ink-400" />
            <h3 className="text-sm font-semibold text-ink-800">Доход по залам</h3>
          </div>
          <div className="space-y-3.5">
            {halls.map((h) => {
              const d = byHall[h.id] ?? { count: 0, income: 0 };
              const pct = incomeRub > 0 ? (d.income / incomeRub) * 100 : 0;
              return (
                <div key={h.id}>
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: h.color }} />
                      <span className="text-ink-700">{h.name}</span>
                      <span className="text-xs text-ink-400">{d.count} броней</span>
                    </div>
                    <span className="font-medium text-ink-900">{formatBYN(d.income)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-ink-100 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, background: h.color }}
                    />
                  </div>
                </div>
              );
            })}
            {incomeRub === 0 && <p className="text-sm text-ink-400">Нет данных за период.</p>}
          </div>
        </div>

        {/* Daily chart */}
        <div className="rounded-2xl border border-ink-100 bg-white p-5">
          <div className="flex items-center gap-2 mb-4">
            <Calendar size={16} className="text-ink-400" />
            <h3 className="text-sm font-semibold text-ink-800">Доход по дням</h3>
          </div>
          {sortedDays.length === 0 ? (
            <p className="text-sm text-ink-400">Нет данных за период.</p>
          ) : (
            <div className="flex items-end gap-1 h-40 overflow-x-auto">
              {sortedDays.map(([day, val]) => {
                const h = Math.max(4, (val / maxDay) * 100);
                return (
                  <div key={day} className="min-w-[18px] flex-1 flex flex-col items-center gap-1 group">
                    <div className="text-[9px] text-ink-400 opacity-0 group-hover:opacity-100 transition whitespace-nowrap">
                      {formatBYN(val).replace(' Br', '')}
                    </div>
                    <div
                      className="w-full rounded-t-md bg-brand-400 hover:bg-brand-500 transition-all"
                      style={{ height: `${h}%` }}
                    />
                    <div className="text-[9px] text-ink-400">{formatDateShort(day).split(' ')[0]}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-ink-100 bg-white p-5">
          <div className="flex items-center gap-2 mb-4">
            <Users size={16} className="text-ink-400" />
            <h3 className="text-sm font-semibold text-ink-800">Средний чек</h3>
          </div>
          <div className="text-3xl font-semibold text-ink-900">{formatBYN(avgCheck)}</div>
          <p className="text-sm text-ink-500 mt-1">На {bookingCount} броней</p>
        </div>

        <div className="rounded-2xl border border-ink-100 bg-white p-5">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles size={16} className="text-ink-400" />
            <h3 className="text-sm font-semibold text-ink-800">Топ доп. услуг</h3>
          </div>
          {topExtras.length === 0 ? (
            <p className="text-sm text-ink-400">Нет данных.</p>
          ) : (
            <div className="space-y-2">
              {topExtras.map(([name, d]) => (
                <div key={name} className="flex items-center justify-between text-sm">
                  <span className="text-ink-700">{name}</span>
                  <span className="text-ink-500">
                    {d.count}× · <span className="font-medium text-ink-900">{formatBYN(d.revenue)}</span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  subtitle,
  footer,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  subtitle?: string;
  footer?: React.ReactNode;
  accent: string;
}) {
  return (
    <div className={`rounded-2xl bg-gradient-to-br ${accent} text-white p-5 shadow-[var(--shadow-soft)]`}>
      <div className="flex items-center gap-2 opacity-80">
        {icon}
        <span className="text-sm">{label}</span>
      </div>
      <div className="text-3xl font-semibold mt-2">{value}</div>
      {subtitle && <div className="text-xs opacity-70 mt-1">{subtitle}</div>}
      {footer && <div className="mt-2">{footer}</div>}
    </div>
  );
}
