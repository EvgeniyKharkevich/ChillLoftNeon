import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type {
  Booking, BookingExtra, ChecklistItem, ClientChild, Currency, Extra, Hall, PaymentMethod, PaymentType,
} from '@/lib/supabase';
import { CURRENCIES, toBYN } from '@/lib/supabase';
import { fetchClientHistory, useChecklist, useChildren, useTemplates } from '@/lib/hooks';
import { Button, Input, Select, Textarea } from '@/components/ui';
import { useToast } from '@/components/Toast';
import { formatMoney, formatDateLong, formatTime, timeToMinutes } from '@/lib/date';
import {
  Check, Phone, Plus, Trash2, Link as LinkIcon, Bell, History, Banknote,
  CreditCard, Copy, CheckSquare, Square, AlertTriangle, Clock, X,
} from 'lucide-react';

type Props = {
  open: boolean;
  onClose: () => void;
  halls: Hall[];
  extras: Extra[];
  date: Date | null;
  hallId: string | null;
  prefillSlot?: { start: string; end: string } | null;
  editing?: Booking | null;
  existingBookings?: Booking[];
  defaultHourlyPrice?: number;
  cleaningMinutes?: number;
};

const DEFAULT_CHECKLIST = [
  'Проверить чистоту зала',
  'Настроить VR',
  'Подготовить посуду',
  'Проверить звук',
];

const PAYMENT_OPTIONS: { value: PaymentType; label: string }[] = [
  { value: 'full', label: 'Оплачено полностью' },
  { value: 'deposit', label: 'Залог' },
  { value: 'unpaid', label: 'Отмена брони' },
];

export function BookingForm({
  open, onClose, halls, extras, date, hallId, prefillSlot, editing,
  existingBookings = [], defaultHourlyPrice = 30, cleaningMinutes = 30,
}: Props) {
  const toast = useToast();
  const templates = useTemplates();

  const [step, setStep] = useState(1);
  const [hall, setHall] = useState('');
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('12:00');
  const [clientName, setClientName] = useState('');
  const [phone, setPhone] = useState('');
  const [instagram, setInstagram] = useState('');
  const [telegram, setTelegram] = useState('');
  const [basePrice, setBasePrice] = useState(0);
  const [currency, setCurrency] = useState<Currency>('BYN');
  const [selectedExtras, setSelectedExtras] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState('');
  const [status, setStatus] = useState('confirmed');
  const [paymentType, setPaymentType] = useState<PaymentType>('full');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [amountPaid, setAmountPaid] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customExtraName, setCustomExtraName] = useState('');
  const [customExtraPrice, setCustomExtraPrice] = useState(0);
  const [customExtras, setCustomExtras] = useState<BookingExtra[]>([]);
  const [clientHistory, setClientHistory] = useState<Booking[] | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [childName, setChildName] = useState('');
  const [childBirthday, setChildBirthday] = useState('');
  const [childPhone, setChildPhone] = useState('');
  const [children, setChildren] = useState<ClientChild[]>([]);
  const [matchedClientId, setMatchedClientId] = useState<string | null>(null);
  const [checklistItems, setChecklistItems] = useState<string[]>(DEFAULT_CHECKLIST);
  const [savedBookingId, setSavedBookingId] = useState<string | null>(null);

  const existingChecklist = useChecklist(savedBookingId ?? editing?.id ?? null);
  const existingChildren = useChildren(matchedClientId);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setClientHistory(null);
    setStep(1);
    setSavedBookingId(null);
    if (editing) {
      setHall(editing.hall_id);
      setStartTime(editing.start_time.slice(0, 5));
      setEndTime(editing.end_time.slice(0, 5));
      setClientName(editing.client_name);
      setPhone(editing.phone ?? '');
      setInstagram('');
      setTelegram(editing.social_link ?? '');
      setBasePrice(Number(editing.base_price));
      setCurrency(editing.currency ?? 'BYN');
      setNote(editing.note ?? '');
      setStatus(editing.status);
      setPaymentType(editing.payment_type ?? 'full');
      setPaymentMethod(editing.payment_method ?? 'cash');
      setAmountPaid(Number(editing.amount_paid ?? 0));
      const map: Record<string, boolean> = {};
      (editing.extras ?? []).forEach((e) => {
        if (extras.some((ex) => ex.id === e.id)) map[e.id] = true;
      });
      setSelectedExtras(map);
      const catalogIds = new Set(extras.map((e) => e.id));
      setCustomExtras((editing.extras ?? []).filter((e) => !catalogIds.has(e.id)));
    } else {
      setHall(hallId ?? halls[0]?.id ?? '');
      setStartTime(prefillSlot?.start ?? '10:00');
      setEndTime(prefillSlot?.end ?? '12:00');
      setClientName('');
      setPhone('');
      setInstagram('');
      setTelegram('');
      setBasePrice(0);
      setCurrency('BYN');
      setSelectedExtras({});
      setNote('');
      setStatus('confirmed');
      setPaymentType('full');
      setPaymentMethod('cash');
      setAmountPaid(0);
      setCustomExtras([]);
      setChildren([]);
      setMatchedClientId(null);
      setChecklistItems(DEFAULT_CHECKLIST);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing, hallId, halls, prefillSlot]);

  useEffect(() => {
    if (paymentType === 'full') setAmountPaid(total);
    else if (paymentType === 'unpaid') setAmountPaid(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentType]);

  useEffect(() => {
    if (!open || !clientName.trim() || clientName.trim().length < 2) {
      setClientHistory(null);
      setMatchedClientId(null);
      return;
    }
    let cancelled = false;
    setHistoryLoading(true);
    const timer = setTimeout(async () => {
      const history = await fetchClientHistory(clientName.trim(), phone.trim());
      if (!cancelled) {
        setClientHistory(history);
        setHistoryLoading(false);
      }
      const { data: client } = await supabase
        .from('clients')
        .select('id')
        .eq('name', clientName.trim())
        .maybeSingle();
      if (!cancelled) setMatchedClientId((client as { id: string } | null)?.id ?? null);
    }, 400);
    return () => { cancelled = true; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientName, phone, open]);

  useEffect(() => {
    if (existingChildren.length > 0) setChildren(existingChildren);
  }, [existingChildren]);

  useEffect(() => {
    if (existingChecklist.length > 0) {
      setChecklistItems(existingChecklist.map((c: ChecklistItem) => c.label));
    }
  }, [existingChecklist]);

  const overlap = useMemo(() => {
    if (!hall || !date) return null;
    const sMin = timeToMinutes(startTime);
    const eMin = timeToMinutes(endTime);
    if (eMin <= sMin) return { type: 'time', msg: 'Время окончания должно быть позже начала' };
    const cleanMin = cleaningMinutes;
    for (const b of existingBookings) {
      if (b.hall_id !== hall || b.status === 'cancelled') continue;
      if (editing && b.id === editing.id) continue;
      const bs = timeToMinutes(b.start_time.slice(0, 5));
      const be = timeToMinutes(b.end_time.slice(0, 5)) + cleanMin;
      if (sMin < be && eMin + cleanMin > bs) {
        return { type: 'overlap', msg: `Пересечение с бронью ${b.client_name} (${formatTime(b.start_time)}–${formatTime(b.end_time)})` };
      }
    }
    return null;
  }, [hall, date, startTime, endTime, existingBookings, editing, cleaningMinutes]);

  const extrasTotal = useMemo(() => {
    const fromCatalog = extras.filter((e) => selectedExtras[e.id]).reduce((s, e) => s + Number(e.price), 0);
    const fromCustom = customExtras.reduce((s, e) => s + Number(e.price), 0);
    return fromCatalog + fromCustom;
  }, [extras, selectedExtras, customExtras]);

  const total = Number(basePrice) + extrasTotal;

  function addCustomExtra() {
    if (!customExtraName.trim()) return;
    setCustomExtras((prev) => [
      ...prev,
      { id: crypto.randomUUID(), name: customExtraName.trim(), price: Number(customExtraPrice) || 0, currency: 'BYN' as Currency },
    ]);
    setCustomExtraName('');
    setCustomExtraPrice(0);
  }

  function addChild() {
    if (!childName.trim()) return;
    setChildren((prev) => [
      ...prev,
      { id: crypto.randomUUID(), client_id: '', name: childName.trim(), birthday: childBirthday || null, phone: childPhone || null, created_at: '' },
    ]);
    setChildName('');
    setChildBirthday('');
    setChildPhone('');
  }

  function applyTemplate(tplId: string) {
    const tpl = templates.find((t) => t.id === tplId);
    if (!tpl) return;
    if (tpl.hall_id) setHall(tpl.hall_id);
    if (tpl.start_time) setStartTime(tpl.start_time.slice(0, 5));
    if (tpl.end_time) setEndTime(tpl.end_time.slice(0, 5));
    if (tpl.base_price) setBasePrice(Number(tpl.base_price));
    if (tpl.currency) setCurrency(tpl.currency);
    if (tpl.note) setNote(tpl.note);
    if (tpl.extras?.length) {
      setCustomExtras(tpl.extras);
      const map: Record<string, boolean> = {};
      tpl.extras.forEach((e) => {
        if (extras.some((ex) => ex.id === e.id)) map[e.id] = true;
      });
      setSelectedExtras(map);
    }
    toast('Шаблон применён');
  }

  async function handleSave() {
    setError(null);
    if (!hall) return setError('Выберите зал');
    if (!clientName.trim()) return setError('Укажите имя клиента');
    if (!date) return setError('Дата не выбрана');
    if (startTime >= endTime) return setError('Время окончания должно быть позже начала');

    const chosenExtras: BookingExtra[] = [
      ...extras.filter((e) => selectedExtras[e.id]).map((e) => ({ id: e.id, name: e.name, price: Number(e.price), currency: e.currency })),
      ...customExtras,
    ];

    const paid = paymentType === 'full' ? total : paymentType === 'unpaid' ? 0 : Number(amountPaid);
    const finalStatus = paymentType === 'unpaid' ? 'cancelled' : status;

    const payload = {
      hall_id: hall,
      booking_date: date.toISOString().slice(0, 10),
      start_time: startTime,
      end_time: endTime,
      client_name: clientName.trim(),
      phone: phone.trim() || null,
      social_link: instagram.trim() || telegram.trim() || null,
      base_price: Number(basePrice),
      extras: chosenExtras,
      total_price: total,
      payment_type: paymentType,
      payment_method: paymentMethod,
      amount_paid: paid,
      currency,
      note: note.trim() || null,
      status: finalStatus,
      checklist_enabled: true,
    };

    setSaving(true);
    try {
      let bookingId = editing?.id ?? null;
      if (editing) {
        const { error: e } = await supabase.from('bookings').update(payload).eq('id', editing.id);
        if (e) throw e;
        await supabase.from('booking_checklist').delete().eq('booking_id', editing.id);
      } else {
        const { data, error: e } = await supabase.from('bookings').insert(payload).select('id').single();
        if (e) throw e;
        bookingId = (data as { id: string }).id;
      }

      if (bookingId && checklistItems.length > 0) {
        const checklistRows = checklistItems.map((label, i) => ({
          booking_id: bookingId,
          label,
          done: false,
          sort_order: i,
        }));
        await supabase.from('booking_checklist').insert(checklistRows);
      }

      if (clientName.trim()) {
        const { data: existing } = await supabase
          .from('clients')
          .select('id, total_visits')
          .eq('name', clientName.trim())
          .maybeSingle();
        const clientData = {
          name: clientName.trim(),
          phone: phone.trim() || null,
          instagram: instagram.trim() || null,
          telegram: telegram.trim() || null,
          social_link: instagram.trim() || telegram.trim() || null,
          last_booked_at: new Date().toISOString(),
          cancelled_booking_date: paymentType === 'unpaid' ? date.toISOString().slice(0, 10) : null,
          cancelled_booking_note: paymentType === 'unpaid' ? note.trim() || null : null,
        };
        if (existing) {
          await supabase
            .from('clients')
            .update({
              ...clientData,
              total_visits: (existing.total_visits ?? 0) + (editing ? 0 : paymentType === 'unpaid' ? 0 : 1),
            })
            .eq('id', (existing as { id: string }).id);
          const cid = (existing as { id: string }).id;
          for (const c of children) {
            if (c.id.includes('-')) {
              await supabase.from('client_children').insert({ client_id: cid, name: c.name, birthday: c.birthday, phone: c.phone });
            }
          }
        } else if (!editing && paymentType !== 'unpaid') {
          const { data: newClient } = await supabase
            .from('clients')
            .insert({ ...clientData, total_visits: 1 })
            .select('id')
            .single();
          const cid = (newClient as { id: string } | null)?.id;
          if (cid) {
            for (const c of children) {
              await supabase.from('client_children').insert({ client_id: cid, name: c.name, birthday: c.birthday, phone: c.phone });
            }
          }
        } else if (paymentType === 'unpaid') {
          await supabase.from('clients').insert({
            ...clientData,
            total_visits: 0,
            cancelled_booking_date: date.toISOString().slice(0, 10),
            cancelled_booking_note: note.trim() || null,
          });
        }
      }

      toast(editing ? 'Бронь обновлена' : 'Бронь создана');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!editing) return;
    if (!confirm('Удалить эту бронь?')) return;
    setSaving(true);
    const { error: e } = await supabase.from('bookings').delete().eq('id', editing.id);
    setSaving(false);
    if (e) return setError(e.message);
    toast('Бронь удалена');
    onClose();
  }

  async function saveAsTemplate() {
    if (!clientName.trim()) return toast('Введите имя для шаблона', 'error');
    const tpl = {
      name: clientName.trim(),
      hall_id: hall,
      start_time: startTime,
      end_time: endTime,
      extras: [
        ...extras.filter((e) => selectedExtras[e.id]).map((e) => ({ id: e.id, name: e.name, price: Number(e.price), currency: e.currency })),
        ...customExtras,
      ],
      base_price: Number(basePrice),
      currency,
      note: note.trim() || null,
    };
    const { error } = await supabase.from('booking_templates').insert(tpl);
    if (error) return toast(error.message, 'error');
    toast('Шаблон сохранён');
  }

  const steps = ['Зал и время', 'Клиент', 'Услуги', 'Оплата'];

  return (
    <div className={open ? '' : 'hidden'}>
      {open && (
        <div className="fixed inset-0 z-50 bg-ink-50 animate-fade-in flex flex-col">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 px-5 sm:px-8 py-4 border-b border-ink-200 bg-ink-100/80 backdrop-blur-md shrink-0">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-ink-900 leading-tight">
                {editing ? 'Редактировать бронь' : 'Новая бронь'}
              </h2>
              <p className="text-sm text-ink-500 mt-0.5">
                {date ? formatDateLong(date) : ''} · Цена за час: {formatMoney(defaultHourlyPrice, 'BYN')}
              </p>
            </div>
            <button
              onClick={onClose}
              className="shrink-0 grid place-items-center h-10 w-10 rounded-xl text-ink-400 hover:text-ink-700 hover:bg-ink-200 transition"
            >
              <X size={20} />
            </button>
          </div>

          {/* Stepper */}
          <div className="flex items-center gap-1 px-5 sm:px-8 py-3 border-b border-ink-200 bg-ink-100/50 shrink-0 overflow-x-auto">
            {steps.map((s, i) => (
              <button
                key={s}
                onClick={() => setStep(i + 1)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition ${
                  step === i + 1 ? 'bg-brand-500 text-ink-950' : 'text-ink-500 hover:bg-ink-200'
                }`}
              >
                <span className={`grid place-items-center h-5 w-5 rounded-full text-xs ${
                  step === i + 1 ? 'bg-ink-950 text-brand-400' : 'bg-ink-300 text-ink-700'
                }`}>{i + 1}</span>
                {s}
              </button>
            ))}
          </div>

          {/* Body */}
          <div className="overflow-y-auto flex-1 px-5 sm:px-8 py-6 max-w-3xl w-full mx-auto">
            {error && (
              <div className="mb-4 rounded-xl bg-rose-soft text-rose-400 text-sm px-4 py-3 flex items-center gap-2 border border-rose-500/30">
                <AlertTriangle size={16} /> {error}
              </div>
            )}

            {/* Step 1: Hall + Time */}
            {step === 1 && (
              <div className="space-y-5 animate-fade-in">
                {/* Existing bookings on this day */}
                {existingBookings.filter((b) => b.status !== 'cancelled').length > 0 && (
                  <div className="rounded-xl border border-ink-200 bg-ink-100 p-4">
                    <h3 className="text-sm font-semibold text-ink-800 mb-2">Брони на этот день</h3>
                    <div className="space-y-1.5">
                      {existingBookings.filter((b) => b.status !== 'cancelled').map((b) => {
                        const h = halls.find((h) => h.id === b.hall_id);
                        return (
                          <div key={b.id} className="flex items-center gap-2 text-xs text-ink-600">
                            <span className="h-2 w-2 rounded-full" style={{ background: h?.color }} />
                            <span className="font-medium">{h?.name}</span>
                            <span className="text-ink-400">·</span>
                            <span>{formatTime(b.start_time)}–{formatTime(b.end_time)}</span>
                            <span className="text-ink-400">·</span>
                            <span>{b.client_name}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Templates */}
                {templates.length > 0 && !editing && (
                  <div>
                    <span className="block text-sm font-medium text-ink-700 mb-1.5">Шаблоны</span>
                    <div className="flex flex-wrap gap-2">
                      {templates.map((t) => (
                        <button
                          key={t.id}
                          onClick={() => applyTemplate(t.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-ink-300 bg-ink-100 px-3 py-1.5 text-xs text-ink-600 hover:border-brand-500 hover:text-brand-400 transition"
                        >
                          <Copy size={12} /> {t.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <span className="block text-sm font-medium text-ink-700 mb-2">Зал</span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {halls.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => setHall(h.id)}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-3 text-sm transition ${
                          hall === h.id
                            ? 'border-brand-500 bg-brand-500/10 text-brand-400 ring-2 ring-brand-500/20'
                            : 'border-ink-200 bg-ink-100 text-ink-700 hover:border-ink-300'
                        }`}
                      >
                        <span className="h-3 w-3 rounded-full" style={{ background: h.color }} />
                        <span className="truncate font-medium">{h.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Input label="Начало" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
                  <Input label="Конец" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
                </div>

                {overlap && (
                  <div className={`rounded-xl p-3 text-sm flex items-center gap-2 border ${
                    overlap.type === 'time'
                      ? 'bg-rose-soft border-rose-500/30 text-rose-400'
                      : 'bg-amber-soft border-amber-500/30 text-amber-400'
                  }`}>
                    <AlertTriangle size={16} />
                    {overlap.msg}
                    {overlap.type === 'overlap' && (
                      <span className="text-xs opacity-70 ml-1">(+{cleaningMinutes} мин уборка)</span>
                    )}
                  </div>
                )}

                {/* Free slots preview */}
                <div>
                  <span className="block text-sm font-medium text-ink-700 mb-2">Свободные слоты</span>
                  <div className="flex flex-wrap gap-1.5">
                    {Array.from({ length: 13 }, (_, i) => `${String(i + 10).padStart(2, '0')}:00`).map((t) => {
                      const tMin = timeToMinutes(t);
                      const isFree = !existingBookings.some((b) => {
                        if (b.hall_id !== hall || b.status === 'cancelled') return false;
                        if (editing && b.id === editing.id) return false;
                        const bs = timeToMinutes(b.start_time.slice(0, 5));
                        const be = timeToMinutes(b.end_time.slice(0, 5)) + cleaningMinutes;
                        return tMin >= bs && tMin < be;
                      });
                      return (
                        <span
                          key={t}
                          className={`text-xs px-2.5 py-1.5 rounded-lg font-medium ${
                            isFree ? 'bg-emerald-soft text-emerald-400' : 'bg-ink-200 text-ink-500 line-through'
                          }`}
                        >
                          {t}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Стоимость зала"
                    type="number"
                    min={0}
                    value={basePrice || ''}
                    onChange={(e) => setBasePrice(Number(e.target.value))}
                  />
                  <Select label="Валюта" value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>{c.code} ({c.symbol})</option>
                    ))}
                  </Select>
                </div>
              </div>
            )}

            {/* Step 2: Client */}
            {step === 2 && (
              <div className="space-y-5 animate-fade-in">
                {/* Client history reminder */}
                {clientHistory && clientHistory.length > 0 && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-soft p-4 animate-fade-in">
                    <div className="flex items-center gap-2 mb-2">
                      <Bell size={15} className="text-amber-400" />
                      <span className="text-sm font-semibold text-amber-400">
                        Этот клиент уже бронировал у нас {clientHistory.length} раз
                      </span>
                    </div>
                    <div className="space-y-1 max-h-32 overflow-y-auto">
                      {clientHistory.slice(0, 5).map((b) => {
                        const h = halls.find((h) => h.id === b.hall_id);
                        return (
                          <div key={b.id} className="flex items-center gap-2 text-xs text-amber-400/80">
                            <History size={11} />
                            <span>{b.booking_date}</span>
                            <span className="opacity-50">·</span>
                            <span>{h?.name ?? 'Зал'}</span>
                            <span className="opacity-50">·</span>
                            <span>{formatMoney(Number(b.total_price), b.currency)}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                {historyLoading && (
                  <div className="text-xs text-ink-500 flex items-center gap-1.5">
                    <Clock size={12} className="animate-spin" /> Проверяем историю…
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input label="Имя клиента" value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Иван" />
                  <Input label="Телефон" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+375..." />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input label="Instagram" value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder="@username" />
                  <Input label="Telegram" value={telegram} onChange={(e) => setTelegram(e.target.value)} placeholder="@username" />
                </div>

                {/* Children */}
                <div>
                  <span className="block text-sm font-medium text-ink-700 mb-2">Дети и дни рождения</span>
                  {children.length > 0 && (
                    <div className="space-y-1.5 mb-2">
                      {children.map((c, i) => (
                        <div key={i} className="flex items-center gap-2 rounded-lg border border-ink-200 bg-ink-100 px-3 py-2">
                          <span className="text-sm text-ink-800 flex-1">{c.name}</span>
                          {c.birthday && <span className="text-xs text-ink-500">{c.birthday}</span>}
                          {c.phone && <span className="text-xs text-ink-500">{c.phone}</span>}
                          <button onClick={() => setChildren((p) => p.filter((_, j) => j !== i))} className="text-ink-500 hover:text-rose-400">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap items-end gap-2">
                    <Input placeholder="Имя ребёнка" value={childName} onChange={(e) => setChildName(e.target.value)} className="flex-1 min-w-[120px]" />
                    <Input type="date" value={childBirthday} onChange={(e) => setChildBirthday(e.target.value)} className="w-auto" />
                    <Input placeholder="Тел." value={childPhone} onChange={(e) => setChildPhone(e.target.value)} className="w-28" />
                    <Button type="button" variant="secondary" size="md" onClick={addChild}>
                      <Plus size={16} />
                    </Button>
                  </div>
                </div>

                <Textarea label="Заметка для клиента" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
              </div>
            )}

            {/* Step 3: Extras */}
            {step === 3 && (
              <div className="space-y-5 animate-fade-in">
                <div>
                  <span className="block text-sm font-medium text-ink-700 mb-2">Дополнительные услуги</span>
                  <div className="space-y-1.5">
                    {extras.map((ex) => (
                      <label
                        key={ex.id}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-3 cursor-pointer transition ${
                          selectedExtras[ex.id] ? 'border-brand-500/50 bg-brand-500/10' : 'border-ink-200 bg-ink-100 hover:border-ink-300'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className={`grid place-items-center h-5 w-5 rounded-md border transition ${
                            selectedExtras[ex.id] ? 'bg-brand-500 border-brand-500 text-ink-950' : 'border-ink-400'
                          }`}>
                            {selectedExtras[ex.id] && <Check size={12} strokeWidth={3} />}
                          </span>
                          <span className="text-sm text-ink-800">{ex.name}</span>
                        </div>
                        <span className="text-sm font-medium text-ink-600">{formatMoney(Number(ex.price), ex.currency)}</span>
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={!!selectedExtras[ex.id]}
                          onChange={(e) => setSelectedExtras((p) => ({ ...p, [ex.id]: e.target.checked }))}
                        />
                      </label>
                    ))}
                  </div>

                  {customExtras.length > 0 && (
                    <div className="space-y-1.5 mt-2">
                      {customExtras.map((ce) => (
                        <div key={ce.id} className="flex items-center justify-between gap-3 rounded-xl border border-ink-200 bg-ink-50 px-3 py-2.5">
                          <span className="text-sm text-ink-800">{ce.name}</span>
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-medium text-ink-600">{formatMoney(Number(ce.price), ce.currency)}</span>
                            <button onClick={() => setCustomExtras((p) => p.filter((x) => x.id !== ce.id))} className="text-ink-500 hover:text-rose-400">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-end gap-2 mt-3">
                    <Input placeholder="Своя услуга" value={customExtraName} onChange={(e) => setCustomExtraName(e.target.value)} className="flex-1" />
                    <Input type="number" min={0} placeholder="Br" value={customExtraPrice || ''} onChange={(e) => setCustomExtraPrice(Number(e.target.value))} className="w-24" />
                    <Button type="button" variant="secondary" onClick={addCustomExtra}>
                      <Plus size={16} />
                    </Button>
                  </div>
                </div>

                {/* Checklist */}
                <div>
                  <span className="block text-sm font-medium text-ink-700 mb-2">Чек-лист подготовки зала</span>
                  <div className="space-y-1.5">
                    {checklistItems.map((item, i) => (
                      <div key={i} className="flex items-center gap-2 rounded-lg border border-ink-200 bg-ink-100 px-3 py-2">
                        <CheckSquare size={15} className="text-ink-500" />
                        <input
                          value={item}
                          onChange={(e) => setChecklistItems((p) => p.map((x, j) => j === i ? e.target.value : x))}
                          className="flex-1 bg-transparent text-sm text-ink-800 outline-none"
                        />
                        <button onClick={() => setChecklistItems((p) => p.filter((_, j) => j !== i))} className="text-ink-500 hover:text-rose-400">
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                    <button
                      onClick={() => setChecklistItems((p) => [...p, 'Новая задача'])}
                      className="inline-flex items-center gap-1.5 text-xs text-brand-400 hover:text-brand-300 transition mt-1"
                    >
                      <Plus size={12} /> Добавить пункт
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Step 4: Payment */}
            {step === 4 && (
              <div className="space-y-5 animate-fade-in">
                <div>
                  <span className="block text-sm font-medium text-ink-700 mb-2">Оплата и залог</span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3">
                    {PAYMENT_OPTIONS.map((p) => (
                      <button
                        key={p.value}
                        type="button"
                        onClick={() => setPaymentType(p.value)}
                        className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                          paymentType === p.value
                            ? 'border-brand-500 bg-brand-500/10 text-brand-400'
                            : 'border-ink-200 bg-ink-100 text-ink-600 hover:border-ink-300'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  {paymentType === 'deposit' && (
                    <Input
                      label="Сумма залога (от 50 Br)"
                      type="number"
                      min={50}
                      value={amountPaid || ''}
                      onChange={(e) => setAmountPaid(Number(e.target.value))}
                      hint={`Из ${formatMoney(total, currency)}`}
                    />
                  )}
                  {paymentType === 'full' && (
                    <div className="text-sm text-emerald-400 bg-emerald-soft rounded-lg px-3 py-2 border border-emerald-500/20">
                      Оплачено полностью: {formatMoney(total, currency)}
                    </div>
                  )}
                  {paymentType === 'unpaid' && (
                    <div className="text-sm text-rose-400 bg-rose-soft rounded-lg px-3 py-2 border border-rose-500/20">
                      Бронь будет отменена. Клиент сохранится с напоминанием о желаемой дате.
                    </div>
                  )}
                </div>

                {paymentType !== 'unpaid' && (
                  <div>
                    <span className="block text-sm font-medium text-ink-700 mb-2">Способ расчёта</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('cash')}
                        className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition ${
                          paymentMethod === 'cash' ? 'border-brand-500 bg-brand-500/10 text-brand-400' : 'border-ink-200 bg-ink-100 text-ink-600'
                        }`}
                      >
                        <Banknote size={16} /> Наличные
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('card')}
                        className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition ${
                          paymentMethod === 'card' ? 'border-brand-500 bg-brand-500/10 text-brand-400' : 'border-ink-200 bg-ink-100 text-ink-600'
                        }`}
                      >
                        <CreditCard size={16} /> Безналичный
                      </button>
                    </div>
                  </div>
                )}

                {/* Summary */}
                <div className="rounded-xl bg-ink-100 border border-ink-200 px-4 py-4">
                  <div className="space-y-1.5 text-sm text-ink-600">
                    <div className="flex justify-between"><span>Зал ({formatTime(startTime)}–{formatTime(endTime)})</span><span>{formatMoney(Number(basePrice), currency)}</span></div>
                    <div className="flex justify-between"><span>Услуги</span><span>{formatMoney(extrasTotal, currency)}</span></div>
                    {paymentType === 'deposit' && (
                      <div className="flex justify-between text-amber-400"><span>Залог внесён</span><span>{formatMoney(Number(amountPaid), currency)}</span></div>
                    )}
                  </div>
                  <div className="border-t border-ink-200 mt-3 pt-3 flex items-center justify-between">
                    <span className="text-sm text-ink-500 uppercase tracking-wide">Итого</span>
                    <span className="text-2xl font-semibold text-ink-900">{formatMoney(total, currency)}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between gap-3 px-5 sm:px-8 py-4 border-t border-ink-200 bg-ink-100/80 backdrop-blur-md shrink-0">
            <div className="flex gap-2">
              {editing && (
                <Button variant="danger" onClick={handleDelete} disabled={saving}>
                  <Trash2 size={16} /> Удалить
                </Button>
              )}
              {!editing && step === 1 && (
                <Button variant="outline" onClick={saveAsTemplate} disabled={saving}>
                  <Copy size={16} /> В шаблон
                </Button>
              )}
            </div>
            <div className="flex gap-2">
              {step > 1 && (
                <Button variant="ghost" onClick={() => setStep(step - 1)} disabled={saving}>
                  Назад
                </Button>
              )}
              {step < 4 ? (
                <Button onClick={() => setStep(step + 1)}>Далее</Button>
              ) : (
                <Button onClick={handleSave} disabled={saving}>
                  {saving ? 'Сохранение…' : editing ? 'Сохранить' : 'Создать бронь'}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
