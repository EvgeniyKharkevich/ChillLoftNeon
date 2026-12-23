import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Currency, Extra } from '@/lib/supabase';
import { CURRENCIES } from '@/lib/supabase';
import { Button, Input, Select } from '@/components/ui';
import { Modal } from '@/components/Modal';
import { formatMoney } from '@/lib/date';
import { Plus, Pencil, Trash2, Sparkles, Power } from 'lucide-react';

export function ExtrasView() {
  const [extras, setExtras] = useState<Extra[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Extra | null>(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState<number>(0);
  const [currency, setCurrency] = useState<Currency>('BYN');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = () => {
    supabase
      .from('extras_catalog')
      .select('*')
      .order('name')
      .then(({ data }) => {
        setExtras(data ?? []);
        setLoading(false);
      });
  };

  useEffect(() => {
    reload();
    const channel = supabase
      .channel('extras-catalog')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'extras_catalog' }, reload)
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  function openNew() {
    setEditing(null);
    setName('');
    setPrice(0);
    setCurrency('BYN');
    setError(null);
    setOpen(true);
  }

  function openEdit(e: Extra) {
    setEditing(e);
    setName(e.name);
    setPrice(Number(e.price));
    setCurrency(e.currency ?? 'BYN');
    setError(null);
    setOpen(true);
  }

  async function handleSave() {
    if (!name.trim()) return setError('Введите название услуги');
    setSaving(true);
    setError(null);
    const payload = {
      name: name.trim(),
      price: Number(price) || 0,
      currency,
      active: true,
    };
    if (editing) {
      const { error: e } = await supabase.from('extras_catalog').update(payload).eq('id', editing.id);
      if (e) {
        setError(e.message);
        setSaving(false);
        return;
      }
    } else {
      const { error: e } = await supabase.from('extras_catalog').insert(payload);
      if (e) {
        setError(e.message);
        setSaving(false);
        return;
      }
    }
    setSaving(false);
    setOpen(false);
  }

  async function toggleActive(e: Extra) {
    await supabase.from('extras_catalog').update({ active: !e.active }).eq('id', e.id);
  }

  async function handleDelete(id: string) {
    if (!confirm('Удалить эту услугу из каталога?')) return;
    await supabase.from('extras_catalog').delete().eq('id', id);
  }

  const active = extras.filter((e) => e.active);
  const inactive = extras.filter((e) => !e.active);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-xl font-semibold text-ink-900">Дополнительные услуги</h2>
          <p className="text-sm text-ink-500">{active.length} активных · {inactive.length} скрытых</p>
        </div>
        <Button onClick={openNew}>
          <Plus size={16} /> Добавить
        </Button>
      </div>

      {loading ? (
        <div className="text-center text-sm text-ink-400 py-10">Загрузка…</div>
      ) : extras.length === 0 ? (
        <div className="rounded-2xl border border-ink-100 bg-white p-10 text-center">
          <Sparkles size={28} className="mx-auto mb-2 text-ink-200" />
          <p className="text-sm text-ink-400">Пока нет услуг. Добавьте VR-очки, посуду и т.д.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {active.length > 0 && (
            <div className="rounded-2xl border border-ink-100 bg-white overflow-hidden">
              <div className="px-5 py-3 border-b border-ink-50 text-sm font-medium text-ink-700">Активные</div>
              <div className="divide-y divide-ink-50">
                {active.map((e) => (
                  <ExtraRow key={e.id} e={e} onEdit={openEdit} onDelete={handleDelete} onToggle={toggleActive} />
                ))}
              </div>
            </div>
          )}
          {inactive.length > 0 && (
            <div className="rounded-2xl border border-ink-100 bg-white overflow-hidden">
              <div className="px-5 py-3 border-b border-ink-50 text-sm font-medium text-ink-400">Скрытые</div>
              <div className="divide-y divide-ink-50">
                {inactive.map((e) => (
                  <ExtraRow key={e.id} e={e} onEdit={openEdit} onDelete={handleDelete} onToggle={toggleActive} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Редактировать услугу' : 'Новая услуга'}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          {error && <div className="rounded-xl bg-rose-soft text-rose-600 text-sm px-3.5 py-2.5">{error}</div>}
          <Input label="Название" value={name} onChange={(e) => setName(e.target.value)} placeholder="VR-очки" />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Стоимость"
              type="number"
              min={0}
              value={price || ''}
              onChange={(e) => setPrice(Number(e.target.value))}
            />
            <Select label="Валюта" value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol})
                </option>
              ))}
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={saving}>
              Отмена
            </Button>
            <Button onClick={handleSave} disabled={saving || !name.trim()}>
              {saving ? 'Сохранение…' : editing ? 'Сохранить' : 'Добавить'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function ExtraRow({
  e,
  onEdit,
  onDelete,
  onToggle,
}: {
  e: Extra;
  onEdit: (e: Extra) => void;
  onDelete: (id: string) => void;
  onToggle: (e: Extra) => void;
}) {
  return (
    <div className="flex items-center gap-3 px-5 py-3.5 hover:bg-ink-50/60 transition group">
      <div className="flex-1 min-w-0">
        <div className={`text-sm font-medium ${e.active ? 'text-ink-900' : 'text-ink-400'}`}>{e.name}</div>
      </div>
      <div className="text-sm font-medium text-ink-600 shrink-0">{formatMoney(Number(e.price), e.currency)}</div>
      <button
        onClick={() => onToggle(e)}
        className="text-ink-300 hover:text-brand-600 opacity-0 group-hover:opacity-100 transition"
        title={e.active ? 'Скрыть' : 'Показать'}
      >
        <Power size={16} />
      </button>
      <button
        onClick={() => onEdit(e)}
        className="text-ink-300 hover:text-brand-600 opacity-0 group-hover:opacity-100 transition"
        title="Редактировать"
      >
        <Pencil size={16} />
      </button>
      <button
        onClick={() => onDelete(e.id)}
        className="text-ink-300 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition"
        title="Удалить"
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
}
