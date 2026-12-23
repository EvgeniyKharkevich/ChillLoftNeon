import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Booking, Currency, Extra, Hall } from '@/lib/supabase';
import { toBYN } from '@/lib/supabase';
import { useBookingsInRange, useBookingsForDateAcrossYears } from '@/lib/hooks';
import {
  MONTH_NAMES,
  WEEKDAYS,
  addDays,
  endOfMonth,
  formatMoney,
  formatTime,
  getMonthGrid,
  isToday,
  startOfMonth,
  toISODate,
  formatDateLong,
  formatDateShort,
} from '@/lib/date';
import { ChevronLeft, ChevronRight, Plus, Clock, Bell, History, CheckCircle2, Banknote } from 'lucide-react';
import { BookingForm } from '@/components/BookingForm';

type Props = { halls: Hall[]; extras: Extra[] };

const SLOTS = [
  { start: '10:00', end: '12:00' },
  { start: '12:00', end: '14:00' },
  { start: '14:00', end: '16:00' },
  { start: '16:00', end: '18:00' },
  { start: '18:00', end: '20:00' },
  { start: '20:00', end: '22:00' },
];

export function CalendarView({ halls, extras }: Props) {
  const [cursor, setCursor] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formHall, setFormHall] = useState<string | null>(null);
  const [formSlot, setFormSlot] = useState<{ start: string; end: string } | null>(null);
  const [editing, setEditing] = useState<Booking | null>(null);

  const monthStart = toISODate(startOfMonth(cursor));
  const monthEnd = toISODate(endOfMonth(cursor));
  const { bookings, loading } = useBookingsInRange(monthStart, monthEnd);

  const grid = useMemo(() => getMonthGrid(cursor), [cursor]);

  const byDate = useMemo(() => {
    const map: Record<string, Booking[]> = {};
    for (const b of bookings) {
      (map[b.booking_date] ??= []).push(b);
    }
    return map;
  }, [bookings]);

  // Today availability
  const todayBookings = byDate[toISODate(new Date())] ?? [];

  function openNew(d: Date, hallId?: string, slot?: { start: string; end: string }) {
    setSelectedDate(d);
    setFormHall(hallId ?? null);
    setFormSlot(slot ?? null);
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(b: Booking) {
    setSelectedDate(new Date(b.booking_date + 'T00:00:00'));
    setFormHall(b.hall_id);
    setFormSlot(null);
    setEditing(b);
    setFormOpen(true);
  }

  async function changeStatus(b: Booking, status: string) {
    await supabase.from('bookings').update({ status }).eq('id', b.id);
  }

  const monthIncomeRub = bookings
    .filter((b) => b.status !== 'cancelled')
    .reduce((s, b) => s + toBYN(Number(b.total_price), b.currency ?? 'BYN'), 0);

  return (
    <div>
      {/* Today availability panel */}
      <TodayAvailability halls={halls} todayBookings={todayBookings} onBook={() => openNew(new Date())} />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5 mt-5">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCursor(addDays(startOfMonth(cursor), -1))}
            className="grid place-items-center h-9 w-9 rounded-lg border border-ink-200 bg-white text-ink-600 hover:bg-ink-100 transition"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            onClick={() => setCursor(addDays(startOfMonth(cursor), 1))}
            className="grid place-items-center h-9 w-9 rounded-lg border border-ink-200 bg-white text-ink-600 hover:bg-ink-100 transition"
          >
            <ChevronRight size={18} />
          </button>
          <h2 className="text-xl font-semibold text-ink-900 ml-1">
            {MONTH_NAMES[cursor.getMonth()]} {cursor.getFullYear()}
          </h2>
          <button
            onClick={() => setCursor(new Date())}
            className="ml-1 text-sm text-brand-600 hover:text-brand-700 font-medium px-2 py-1 rounded-lg hover:bg-brand-50 transition"
          >
            Сегодня
          </button>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-sm text-ink-500">
            Доход за месяц: <span className="font-semibold text-ink-900">{formatMoney(monthIncomeRub, 'BYN')}</span>
          </div>
          <button
            onClick={() => openNew(new Date())}
            className="inline-flex items-center gap-2 bg-brand-600 text-white text-sm font-medium px-3.5 py-2 rounded-xl hover:bg-brand-700 transition shadow-sm"
          >
            <Plus size={16} /> Бронь
          </button>
        </div>
      </div>

      {/* Weekday header */}
      <div className="grid grid-cols-7 gap-1.5 mb-1.5">
        {WEEKDAYS.map((w) => (
          <div key={w} className="text-center text-xs font-medium text-ink-400 py-1">
            {w}
          </div>
        ))}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-7 gap-1.5">
        {grid.map((d) => {
          const iso = toISODate(d);
          const inMonth = d.getMonth() === cursor.getMonth();
          const dayBookings = byDate[iso] ?? [];
          const dayIncomeRub = dayBookings
            .filter((b) => b.status !== 'cancelled')
            .reduce((s, b) => s + toBYN(Number(b.total_price), b.currency ?? 'BYN'), 0);
          return (
            <div
              key={iso}
              onClick={() => inMonth && setSelectedDate(d)}
              className={`min-h-[104px] rounded-xl border p-2 transition group cursor-pointer ${
                inMonth ? 'bg-white border-ink-100 hover:border-brand-200' : 'bg-ink-50/60 border-transparent'
              } ${isToday(d) ? 'ring-2 ring-brand-300' : ''} ${selectedDate && toISODate(selectedDate) === iso ? 'border-brand-400 ring-2 ring-brand-200' : ''}`}
            >
              <div className="flex items-center justify-between mb-1">
                <span
                  className={`text-xs font-medium ${
                    isToday(d)
                      ? 'grid place-items-center h-6 w-6 rounded-full bg-brand-600 text-white'
                      : inMonth
                      ? 'text-ink-600'
                      : 'text-ink-300'
                  }`}
                >
                  {d.getDate()}
                </span>
                {inMonth && dayBookings.length === 0 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      openNew(d);
                    }}
                    className="opacity-0 group-hover:opacity-100 text-ink-300 hover:text-brand-600 transition"
                    aria-label="Добавить бронь"
                  >
                    <Plus size={14} />
                  </button>
                )}
              </div>
              <div className="space-y-1">
                {dayBookings.slice(0, 3).map((b) => {
                  const hall = halls.find((h) => h.id === b.hall_id);
                  const cancelled = b.status === 'cancelled';
                  return (
                    <button
                      key={b.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        openEdit(b);
                      }}
                      className={`w-full text-left rounded-md px-1.5 py-1 text-[11px] leading-tight transition hover:brightness-95 ${
                        cancelled ? 'opacity-50 line-through' : ''
                      }`}
                      style={{
                        background: hall ? `${hall.color}1a` : '#eee',
                        color: hall ? hall.color : '#444',
                        borderLeft: `2px solid ${hall?.color ?? '#ccc'}`,
                      }}
                    >
                      <div className="font-medium truncate flex items-center gap-1">
                        {formatTime(b.start_time)} {b.client_name}
                        {b.payment_type === 'deposit' && <Banknote size={9} className="opacity-70" />}
                        {b.payment_type === 'full' && <CheckCircle2 size={9} className="opacity-70" />}
                      </div>
                      <div className="opacity-80">{formatMoney(Number(b.total_price), b.currency ?? 'BYN')}</div>
                    </button>
                  );
                })}
                {dayBookings.length > 3 && (
                  <div className="text-[11px] text-ink-400 px-1.5">+{dayBookings.length - 3} ещё</div>
                )}
                {dayBookings.length > 0 && (
                  <div className="text-[10px] text-ink-400 px-1.5 pt-0.5">Σ {formatMoney(dayIncomeRub, 'BYN')}</div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Day detail */}
      {selectedDate && !formOpen && (
        <DayDetail
          date={selectedDate}
          halls={halls}
          bookings={byDate[toISODate(selectedDate)] ?? []}
          onNew={(hallId, slot) => openNew(selectedDate, hallId, slot)}
          onEdit={openEdit}
          onStatus={changeStatus}
          loading={loading}
        />
      )}

      <BookingForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        halls={halls}
        extras={extras}
        date={selectedDate}
        hallId={formHall}
        prefillSlot={formSlot}
        editing={editing}
      />
    </div>
  );
}

function TodayAvailability({
  halls,
  todayBookings,
  onBook,
}: {
  halls: Hall[];
  todayBookings: Booking[];
  onBook: () => void;
}) {
  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-[var(--shadow-soft)]">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Clock size={18} className="text-brand-600" />
          <h3 className="text-sm font-semibold text-ink-900">Свободное время сегодня</h3>
        </div>
        <button
          onClick={onBook}
          className="text-sm text-brand-600 hover:text-brand-700 font-medium"
        >
          + Бронь
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {halls.map((h) => {
          const taken = new Set(
            todayBookings
              .filter((b) => b.hall_id === h.id && b.status !== 'cancelled')
              .map((b) => b.start_time.slice(0, 5))
          );
          const free = SLOTS.filter((s) => !taken.has(s.start));
          return (
            <div key={h.id} className="rounded-xl border border-ink-100 p-3">
              <div className="flex items-center gap-2 mb-2.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: h.color }} />
                <span className="text-sm font-medium text-ink-800">{h.name}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SLOTS.map((s) => {
                  const isTaken = taken.has(s.start);
                  return (
                    <span
                      key={s.start}
                      className={`text-[11px] px-2 py-1 rounded-md font-medium ${
                        isTaken
                          ? 'bg-ink-100 text-ink-300 line-through'
                          : 'bg-emerald-soft text-emerald-700'
                      }`}
                    >
                      {s.start}
                    </span>
                  );
                })}
              </div>
              {free.length === 0 && (
                <p className="text-xs text-ink-400 mt-2">Все слоты заняты</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DayDetail({
  date,
  halls,
  bookings,
  onNew,
  onEdit,
  onStatus,
  loading,
}: {
  date: Date;
  halls: Hall[];
  bookings: Booking[];
  onNew: (hallId: string, slot?: { start: string; end: string }) => void;
  onEdit: (b: Booking) => void;
  onStatus: (b: Booking, status: string) => void;
  loading: boolean;
}) {
  const [activeHall, setActiveHall] = useState<string>(halls[0]?.id ?? '');
  const monthDay = `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const pastBookings = useBookingsForDateAcrossYears(monthDay);

  const currentYear = date.getFullYear();
  const lastYearBookings = pastBookings.filter((b) => {
    const by = new Date(b.booking_date + 'T00:00:00').getFullYear();
    return by < currentYear;
  });

  const taken = new Set(
    bookings.filter((b) => b.hall_id === activeHall && b.status !== 'cancelled').map((b) => b.start_time.slice(0, 5))
  );

  return (
    <div className="mt-6 rounded-2xl border border-ink-100 bg-white p-5 shadow-[var(--shadow-soft)] animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-semibold text-ink-900">{formatDateLong(date)}</h3>
          <p className="text-sm text-ink-500">{bookings.length} броней в этом году</p>
        </div>
        <div className="flex gap-1.5">
          {halls.map((h) => (
            <button
              key={h.id}
              onClick={() => setActiveHall(h.id)}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition ${
                activeHall === h.id ? 'bg-ink-900 text-white' : 'bg-ink-100 text-ink-600 hover:bg-ink-200'
              }`}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: h.color }} />
              {h.name}
            </button>
          ))}
        </div>
      </div>

      {/* Slots */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {SLOTS.map((s) => {
          const isTaken = taken.has(s.start);
          return (
            <button
              key={s.start}
              disabled={isTaken}
              onClick={() => onNew(activeHall, s)}
              className={`rounded-xl border px-3 py-2.5 text-center text-sm transition ${
                isTaken
                  ? 'border-ink-100 bg-ink-50 text-ink-300 cursor-not-allowed'
                  : 'border-ink-200 bg-white text-ink-700 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700'
              }`}
            >
              <div className="font-medium">{s.start}</div>
              <div className="text-xs opacity-70">{s.end}</div>
              {isTaken && <div className="text-[10px] mt-0.5">занято</div>}
            </button>
          );
        })}
      </div>

      {/* Past year bookings */}
      {lastYearBookings.length > 0 && (
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-soft p-4">
          <div className="flex items-center gap-2 mb-2">
            <History size={16} className="text-amber-600" />
            <h4 className="text-sm font-semibold text-amber-800">Брони в этот день в прошлые годы</h4>
          </div>
          <div className="space-y-1.5">
            {lastYearBookings.map((b) => {
              const hall = halls.find((h) => h.id === b.hall_id);
              return (
                <div key={b.id} className="flex items-center gap-2 text-xs text-amber-700">
                  <span className="font-medium">{new Date(b.booking_date + 'T00:00:00').getFullYear()}</span>
                  <span className="text-amber-400">·</span>
                  <span>{formatTime(b.start_time)}–{formatTime(b.end_time)}</span>
                  <span className="text-amber-400">·</span>
                  <span>{hall?.name ?? 'Зал'}</span>
                  <span className="text-amber-400">·</span>
                  <span>{b.client_name}</span>
                  <span className="text-amber-400">·</span>
                  <span>{formatMoney(Number(b.total_price), b.currency ?? 'BYN')}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Current year bookings */}
      <div className="mt-5 space-y-2">
        {loading && <p className="text-sm text-ink-400">Загрузка…</p>}
        {bookings.filter((b) => b.hall_id === activeHall).map((b) => {
          const hall = halls.find((h) => h.id === b.hall_id);
          const cancelled = b.status === 'cancelled';
          const paid = b.payment_type === 'full' ? 'Оплачено' : b.payment_type === 'deposit' ? `Залог ${formatMoney(Number(b.amount_paid), b.currency ?? 'BYN')}` : 'Не оплачено';
          return (
            <div
              key={b.id}
              className={`flex items-center gap-3 rounded-xl border border-ink-100 px-3.5 py-3 ${
                cancelled ? 'opacity-60' : ''
              }`}
            >
              <span className="h-9 w-1 rounded-full" style={{ background: hall?.color }} />
              <button onClick={() => onEdit(b)} className="flex-1 text-left">
                <div className="text-sm font-medium text-ink-900">
                  {formatTime(b.start_time)}–{formatTime(b.end_time)} · {b.client_name}
                </div>
                <div className="text-xs text-ink-500 flex items-center gap-2 flex-wrap">
                  <span>{formatMoney(Number(b.total_price), b.currency ?? 'BYN')}</span>
                  <span className="text-ink-300">·</span>
                  <span className={b.payment_type === 'unpaid' ? 'text-amber-600' : 'text-emerald-600'}>
                    {paid}
                  </span>
                  <span className="text-ink-300">·</span>
                  <span>{b.extras?.length ?? 0} доп. услуг</span>
                </div>
              </button>
              <select
                value={b.status}
                onChange={(e) => onStatus(b, e.target.value)}
                className="text-xs rounded-lg border border-ink-200 bg-white px-2 py-1 text-ink-600 outline-none"
              >
                <option value="confirmed">Подтверждена</option>
                <option value="completed">Завершена</option>
                <option value="cancelled">Отменена</option>
              </select>
            </div>
          );
        })}
        {bookings.filter((b) => b.hall_id === activeHall).length === 0 && !loading && (
          <p className="text-sm text-ink-400 py-2">Нет броней в этом зале. Выберите свободный слот выше.</p>
        )}
      </div>
    </div>
  );
}
