import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Currency, Expense, Hall, RentSetting } from '@/lib/supabase';
import { CURRENCIES, toBYN, bynToUSD } from '@/lib/supabase';
import { useExpensesInRange, useRentSettings } from '@/lib/hooks';
import { addDays, endOfMonth, formatMoney, formatBYN, formatUSD, formatDateShort, startOfMonth, toISODate, yearMonth, monthLabel } from '@/lib/date';
import { Button, Input, Select } from '@/components/ui';
import { Modal } from '@/components/Modal';
import { Trash2, Plus, Receipt, Building2, Save } from 'lucide-react';

const CATEGORIES = ['Уборка', 'Покупки', 'Ремонт', 'Коммунальные', 'Реклама', 'Прочее'];

export function ExpensesView({ halls }: { halls: Hall[] }) {
  const today = new Date();
  const [cursor, setCursor] = useState(today);
  const ym = yearMonth(cursor);
  const start = toISODate(startOfMonth(cursor));
  const end = toISODate(endOfMonth(cursor));
  const { expenses, loading } = useExpensesInRange(start, end);
  const { rents, reload: reloadRents } = useRentSettings(ym);

  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(toISODate(today));
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [amount, setAmount] = useState<number>(0);
  const [expenseCurrency, setExpenseCurrency] = useState<Currency>('BYN');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  // Rent editing state
  const [rentDrafts, setRentDrafts] = useState<Record<string, { amount: number; currency: Currency }>>({});
  const [rentSaving, setRentSaving] = useState(false);

  useEffect(() => {
    const drafts: Record<string, { amount: number; currency: Currency }> = {};
    for (const h of halls) {
      const existing = rents.find((r) => r.hall_id === h.id);
      drafts[h.id] = {
        amount: existing ? Number(existing.amount) : 0,
        currency: existing?.currency ?? 'BYN',
      };
    }
    setRentDrafts(drafts);
  }, [rents, halls]);

  const expensesByn = useMemo(() => expenses.map((e) => toBYN(Number(e.amount), e.currency ?? 'BYN')), [expenses]);
  const totalByn = expensesByn.reduce((s, a) => s + a, 0);
  const rentTotalByn = useMemo(
    () => rents.reduce((s, r) => s + toBYN(Number(r.amount), r.currency ?? 'BYN'), 0),
    [rents]
  );
  const grandTotalByn = totalByn + rentTotalByn;

  const byCategory = useMemo(() => {
    const m: Record<string, number> = {};
    for (let i = 0; i < expenses.length; i++) {
      const cat = expenses[i].category;
      m[cat] = (m[cat] ?? 0) + expensesByn[i];
    }
    return m;
  }, [expenses, expensesByn]);

  function resetForm() {
    setDate(toISODate(new Date()));
    setCategory(CATEGORIES[0]);
    setAmount(0);
    setExpenseCurrency('BYN');
    setDescription('');
  }

  async function handleAdd() {
    if (!amount || amount <= 0) return;
    setSaving(true);
    const { error } = await supabase.from('expenses').insert({
      expense_date: date,
      category,
      description: description.trim() || null,
      amount: Number(amount),
      currency: expenseCurrency,
    });
    setSaving(false);
    if (error) return alert(error.message);
    resetForm();
    setOpen(false);
  }

  async function handleDelete(id: string) {
    if (!confirm('Удалить запись о расходе?')) return;
    await supabase.from('expenses').delete().eq('id', id);
  }

  async function saveRent(hallId: string) {
    const draft = rentDrafts[hallId];
    if (!draft) return;
    setRentSaving(true);
    const existing = rents.find((r) => r.hall_id === hallId);
    if (existing) {
      const { error } = await supabase
        .from('rent_settings')
        .update({ amount: draft.amount, currency: draft.currency, updated_at: new Date().toISOString() })
        .eq('id', existing.id);
      if (error) alert(error.message);
    } else {
      const { error } = await supabase.from('rent_settings').insert({
        hall_id: hallId,
        year_month: ym,
        amount: draft.amount,
        currency: draft.currency,
      });
      if (error) alert(error.message);
    }
    setRentSaving(false);
    reloadRents();
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCursor(addDays(startOfMonth(cursor), -1))}
            className="grid place-items-center h-9 w-9 rounded-lg border border-ink-200 bg-white text-ink-600 hover:bg-ink-100 transition"
          >
            <span className="text-lg">‹</span>
          </button>
          <button
            onClick={() => setCursor(addDays(startOfMonth(cursor), 1))}
            className="grid place-items-center h-9 w-9 rounded-lg border border-ink-200 bg-white text-ink-600 hover:bg-ink-100 transition"
          >
            <span className="text-lg">›</span>
          </button>
          <h2 className="text-xl font-semibold text-ink-900 ml-1">
            Расходы · {monthLabel(ym)}
          </h2>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus size={16} /> Добавить расход
        </Button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="rounded-2xl bg-gradient-to-br from-rose-500 to-rose-600 text-white p-5 shadow-[var(--shadow-soft)]">
          <div className="text-sm opacity-80">Операционные расходы</div>
          <div className="text-2xl font-semibold mt-1">{formatBYN(totalByn)}</div>
          <div className="text-sm opacity-80 mt-1">≈ {formatUSD(bynToUSD(totalByn))} · {expenses.length} записей</div>
        </div>
        <div className="rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 text-white p-5 shadow-[var(--shadow-soft)]">
          <div className="text-sm opacity-80">Аренда залов</div>
          <div className="text-2xl font-semibold mt-1">{formatBYN(rentTotalByn)}</div>
          <div className="text-sm opacity-80 mt-1">≈ {formatUSD(bynToUSD(rentTotalByn))} · {rents.length} залов</div>
        </div>
        <div className="rounded-2xl bg-gradient-to-br from-ink-700 to-ink-900 text-white p-5 shadow-[var(--shadow-soft)]">
          <div className="text-sm opacity-80">Итого расходов</div>
          <div className="text-2xl font-semibold mt-1">{formatBYN(grandTotalByn)}</div>
          <div className="text-sm opacity-80 mt-1">≈ {formatUSD(bynToUSD(grandTotalByn))}</div>
        </div>
      </div>

      {/* Rent management */}
      <div className="rounded-2xl border border-ink-100 bg-white p-5 mb-6">
        <div className="flex items-center gap-2 mb-4">
          <Building2 size={18} className="text-ink-400" />
          <h3 className="text-sm font-semibold text-ink-800">Аренда залов · {monthLabel(ym)}</h3>
        </div>
        <div className="space-y-3">
          {halls.map((h) => {
            const draft = rentDrafts[h.id];
            return (
              <div key={h.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-ink-100 px-3.5 py-3">
                <div className="flex items-center gap-2 min-w-[140px]">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: h.color }} />
                  <span className="text-sm font-medium text-ink-800">{h.name}</span>
                </div>
                <input
                  type="number"
                  min={0}
                  value={draft?.amount || ''}
                  onChange={(e) =>
                    setRentDrafts((p) => ({ ...p, [h.id]: { ...p[h.id], amount: Number(e.target.value) } }))
                  }
                  className="w-32 rounded-xl border border-ink-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
                  placeholder="Сумма"
                />
                <select
                  value={draft?.currency ?? 'BYN'}
                  onChange={(e) =>
                    setRentDrafts((p) => ({ ...p, [h.id]: { ...p[h.id], currency: e.target.value as Currency } }))
                  }
                  className="rounded-xl border border-ink-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-400"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
                <Button size="sm" variant="secondary" onClick={() => saveRent(h.id)} disabled={rentSaving}>
                  <Save size={14} /> Сохранить
                </Button>
                <span className="text-sm text-ink-400 ml-auto">
                  ≈ {formatBYN(toBYN(draft?.amount ?? 0, draft?.currency ?? 'BYN'))}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* By category */}
      <div className="rounded-2xl border border-ink-100 bg-white p-5 mb-6">
        <div className="text-sm font-medium text-ink-700 mb-3">По категориям</div>
        <div className="space-y-2.5">
          {Object.entries(byCategory).length === 0 && (
            <p className="text-sm text-ink-400">Нет данных за этот месяц.</p>
          )}
          {Object.entries(byCategory)
            .sort((a, b) => b[1] - a[1])
            .map(([cat, amt]) => {
              const pct = totalByn > 0 ? (amt / totalByn) * 100 : 0;
              return (
                <div key={cat}>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="text-ink-700">{cat}</span>
                    <span className="font-medium text-ink-900">{formatBYN(amt)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-ink-100 overflow-hidden">
                    <div className="h-full rounded-full bg-rose-400 transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
        </div>
      </div>

      {/* Records */}
      <div className="rounded-2xl border border-ink-100 bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-ink-100 flex items-center gap-2">
          <Receipt size={18} className="text-ink-400" />
          <h3 className="text-sm font-semibold text-ink-800">Записи</h3>
        </div>
        {loading ? (
          <div className="px-5 py-8 text-center text-sm text-ink-400">Загрузка…</div>
        ) : expenses.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-ink-400">
            Нет расходов в этом месяце. Нажмите «Добавить расход».
          </div>
        ) : (
          <div className="divide-y divide-ink-50">
            {expenses.map((e) => (
              <div key={e.id} className="flex items-center gap-3 px-5 py-3 hover:bg-ink-50/60 transition group">
                <div className="grid place-items-center h-9 w-9 rounded-lg bg-rose-soft text-rose-500 shrink-0">
                  <Receipt size={16} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-ink-900">{e.category}</div>
                  <div className="text-xs text-ink-400 truncate">
                    {formatDateShort(e.expense_date)}
                    {e.description ? ` · ${e.description}` : ''}
                  </div>
                </div>
                <div className="text-sm font-semibold text-ink-900">{formatMoney(Number(e.amount), e.currency ?? 'BYN')}</div>
                <button
                  onClick={() => handleDelete(e.id)}
                  className="text-ink-300 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Новый расход" maxWidth="max-w-md">
        <div className="space-y-4">
          <Input label="Дата" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <Select label="Категория" value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Сумма"
              type="number"
              min={0}
              value={amount || ''}
              onChange={(e) => setAmount(Number(e.target.value))}
            />
            <Select label="Валюта" value={expenseCurrency} onChange={(e) => setExpenseCurrency(e.target.value as Currency)}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol})
                </option>
              ))}
            </Select>
          </div>
          <Input label="Описание" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Опционально" />
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={saving}>
              Отмена
            </Button>
            <Button onClick={handleAdd} disabled={saving || !amount}>
              {saving ? 'Сохранение…' : 'Добавить'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
