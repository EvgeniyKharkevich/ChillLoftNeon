import { useMemo, useState } from 'react';
import { useClients } from '@/lib/hooks';
import { supabase } from '@/lib/supabase';
import type { Client } from '@/lib/supabase';
import { Button, Input, Textarea } from '@/components/ui';
import { Modal } from '@/components/Modal';
import { Phone, Link as LinkIcon, Bell, Trash2, Plus, Search, Users, Calendar, Pencil, ArrowUpDown, Clock } from 'lucide-react';

type SortKey = 'last_booked' | 'name' | 'visits' | 'phone' | 'social' | 'created';

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'last_booked', label: 'По дате бронирования' },
  { key: 'name', label: 'По имени' },
  { key: 'visits', label: 'По числу визитов' },
  { key: 'phone', label: 'По телефону' },
  { key: 'social', label: 'По соцсети' },
  { key: 'created', label: 'По дате добавления' },
];

export function ClientsView() {
  const { clients, loading } = useClients();
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('last_booked');
  const [sortAsc, setSortAsc] = useState(false);
  const [open, setOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [social, setSocial] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const now = useMemo(() => new Date(), []);
  const oneYearAgo = useMemo(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 1);
    return d;
  }, []);

  const yearReminders = useMemo(
    () =>
      clients.filter((c) => {
        if (!c.last_booked_at) return false;
        const last = new Date(c.last_booked_at);
        const monthsSince = (now.getTime() - last.getTime()) / (1000 * 60 * 60 * 24 * 30);
        return monthsSince >= 10 && monthsSince <= 14;
      }),
    [clients, now]
  );

  const monthReminders = useMemo(
    () =>
      clients.filter((c) => {
        if (!c.last_booked_at) return false;
        const last = new Date(c.last_booked_at);
        const monthsSince = (now.getTime() - last.getTime()) / (1000 * 60 * 60 * 24 * 30);
        return monthsSince >= 0.8 && monthsSince <= 1.5;
      }),
    [clients, now]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = clients;
    if (q) {
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.phone ?? '').includes(q) ||
          (c.social_link ?? '').toLowerCase().includes(q) ||
          (c.note ?? '').toLowerCase().includes(q)
      );
    }
    const sorted = [...list].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'last_booked':
          cmp = (new Date(a.last_booked_at ?? 0).getTime()) - (new Date(b.last_booked_at ?? 0).getTime());
          break;
        case 'name':
          cmp = a.name.localeCompare(b.name);
          break;
        case 'visits':
          cmp = a.total_visits - b.total_visits;
          break;
        case 'phone':
          cmp = (a.phone ?? '').localeCompare(b.phone ?? '');
          break;
        case 'social':
          cmp = (a.social_link ?? '').localeCompare(b.social_link ?? '');
          break;
        case 'created':
          cmp = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          break;
      }
      return sortAsc ? cmp : -cmp;
    });
    return sorted;
  }, [clients, query, sortKey, sortAsc]);

  function openNew() {
    setEditingClient(null);
    setName('');
    setPhone('');
    setSocial('');
    setNote('');
    setOpen(true);
  }

  function openEdit(c: Client) {
    setEditingClient(c);
    setName(c.name);
    setPhone(c.phone ?? '');
    setSocial(c.social_link ?? '');
    setNote(c.note ?? '');
    setOpen(true);
  }

  async function handleSave() {
    if (!name.trim()) return;
    setSaving(true);
    if (editingClient) {
      const { error } = await supabase
        .from('clients')
        .update({
          name: name.trim(),
          phone: phone.trim() || null,
          social_link: social.trim() || null,
          note: note.trim() || null,
        })
        .eq('id', editingClient.id);
      if (error) {
        setSaving(false);
        return alert(error.message);
      }
    } else {
      const { error } = await supabase.from('clients').insert({
        name: name.trim(),
        phone: phone.trim() || null,
        social_link: social.trim() || null,
        note: note.trim() || null,
      });
      if (error) {
        setSaving(false);
        return alert(error.message);
      }
    }
    setSaving(false);
    setOpen(false);
  }

  async function handleDelete(id: string) {
    if (!confirm('Удалить клиента из базы?')) return;
    await supabase.from('clients').delete().eq('id', id);
  }

  async function dismissReminder(id: string) {
    await supabase.from('clients').update({ last_booked_at: new Date().toISOString() }).eq('id', id);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-xl font-semibold text-ink-900">База клиентов</h2>
          <p className="text-sm text-ink-500">{clients.length} клиентов</p>
        </div>
        <Button onClick={openNew}>
          <Plus size={16} /> Добавить
        </Button>
      </div>

      {/* Year reminders */}
      {yearReminders.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-soft p-4 mb-4">
          <div className="flex items-center gap-2 mb-3">
            <Bell size={18} className="text-amber-600" />
            <h3 className="text-sm font-semibold text-amber-800">
              Бронировали около года назад ({yearReminders.length})
            </h3>
          </div>
          <div className="space-y-2">
            {yearReminders.map((c) => (
              <ReminderRow key={c.id} c={c} onDismiss={dismissReminder} />
            ))}
          </div>
        </div>
      )}

      {/* Month reminders */}
      {monthReminders.length > 0 && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50 p-4 mb-4">
          <div className="flex items-center gap-2 mb-3">
            <Clock size={18} className="text-brand-600" />
            <h3 className="text-sm font-semibold text-brand-800">
              Бронировали около месяца назад ({monthReminders.length})
            </h3>
          </div>
          <div className="space-y-2">
            {monthReminders.map((c) => (
              <ReminderRow key={c.id} c={c} onDismiss={dismissReminder} variant="brand" />
            ))}
          </div>
        </div>
      )}

      {/* Search + sort */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-300" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по имени, телефону, соцсети, заметке…"
            className="w-full rounded-xl border border-ink-200 bg-white pl-10 pr-3.5 py-2.5 text-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value as SortKey)}
            className="rounded-xl border border-ink-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-400"
          >
            {SORT_OPTIONS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
          <button
            onClick={() => setSortAsc((v) => !v)}
            className="grid place-items-center h-[42px] w-[42px] rounded-xl border border-ink-200 bg-white text-ink-500 hover:bg-ink-100 transition"
            title={sortAsc ? 'По возрастанию' : 'По убыванию'}
          >
            <ArrowUpDown size={16} />
          </button>
        </div>
      </div>

      {/* List */}
      <div className="rounded-2xl border border-ink-100 bg-white overflow-hidden">
        {loading ? (
          <div className="px-5 py-10 text-center text-sm text-ink-400">Загрузка…</div>
        ) : filtered.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-ink-400">
            <Users size={28} className="mx-auto mb-2 text-ink-200" />
            {query ? 'Ничего не найдено' : 'Пока нет клиентов. Добавьте первого.'}
          </div>
        ) : (
          <div className="divide-y divide-ink-50">
            {filtered.map((c) => {
              const lastDate = c.last_booked_at ? new Date(c.last_booked_at) : null;
              const isOld = lastDate && lastDate < oneYearAgo;
              return (
                <div key={c.id} className="flex items-center gap-3 px-5 py-3.5 hover:bg-ink-50/60 transition group">
                  <div className="grid place-items-center h-10 w-10 rounded-full bg-ink-100 text-ink-600 font-medium shrink-0">
                    {c.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-ink-900 truncate">{c.name}</span>
                      {isOld && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-700 bg-amber-soft px-1.5 py-0.5 rounded-full">
                          <Bell size={10} /> давно не был
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-ink-400 mt-0.5">
                      {c.phone && <span className="flex items-center gap-1"><Phone size={11} />{c.phone}</span>}
                      {c.social_link && <span className="flex items-center gap-1 truncate"><LinkIcon size={11} />{c.social_link}</span>}
                    </div>
                    {c.note && <div className="text-xs text-ink-400 mt-0.5 truncate">📝 {c.note}</div>}
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs text-ink-400 flex items-center gap-1 justify-end">
                      <Calendar size={11} /> {lastDate ? lastDate.toLocaleDateString('ru-RU') : '—'}
                    </div>
                    <div className="text-xs text-ink-500">{c.total_visits} визитов</div>
                  </div>
                  <button
                    onClick={() => openEdit(c)}
                    className="text-ink-300 hover:text-brand-600 opacity-0 group-hover:opacity-100 transition"
                    title="Редактировать"
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    onClick={() => handleDelete(c.id)}
                    className="text-ink-300 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition"
                    title="Удалить"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editingClient ? 'Редактировать клиента' : 'Новый клиент'}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <Input label="Имя" value={name} onChange={(e) => setName(e.target.value)} placeholder="Иван" />
          <Input label="Телефон" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+7..." />
          <Input label="Instagram / Telegram" value={social} onChange={(e) => setSocial(e.target.value)} placeholder="@username" />
          <Textarea label="Заметка" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={saving}>
              Отмена
            </Button>
            <Button onClick={handleSave} disabled={saving || !name.trim()}>
              {saving ? 'Сохранение…' : editingClient ? 'Сохранить' : 'Добавить'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function ReminderRow({ c, onDismiss, variant = 'amber' }: { c: Client; onDismiss: (id: string) => void; variant?: 'amber' | 'brand' }) {
  const borderClass = variant === 'amber' ? 'border-amber-200 bg-white/70' : 'border-brand-200 bg-white/70';
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border ${borderClass} px-3.5 py-2.5`}>
      <div className="flex items-center gap-3">
        <div className="grid place-items-center h-9 w-9 rounded-full bg-ink-100 text-ink-600 font-medium text-sm">
          {c.name.charAt(0).toUpperCase()}
        </div>
        <div>
          <div className="text-sm font-medium text-ink-900">{c.name}</div>
          <div className="text-xs text-ink-500">
            Последний визит: {new Date(c.last_booked_at!).toLocaleDateString('ru-RU')} · {c.total_visits} визитов
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {c.phone && (
          <a href={`tel:${c.phone}`} className="text-ink-400 hover:text-brand-600">
            <Phone size={16} />
          </a>
        )}
        {c.social_link && (
          <a href={socialToUrl(c.social_link)} target="_blank" rel="noreferrer" className="text-ink-400 hover:text-brand-600">
            <LinkIcon size={16} />
          </a>
        )}
        <Button size="sm" variant="secondary" onClick={() => onDismiss(c.id)}>
          Отметить
        </Button>
      </div>
    </div>
  );
}

function socialToUrl(link: string): string {
  if (link.startsWith('http')) return link;
  if (link.startsWith('@')) return `https://instagram.com/${link.slice(1)}`;
  return `https://t.me/${link}`;
}
