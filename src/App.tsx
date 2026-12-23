import { useState } from 'react';
import { CalendarDays, Wallet, Users, LayoutDashboard, Building2, Sparkles } from 'lucide-react';
import { useHalls, useExtras } from '@/lib/hooks';
import { CalendarView } from '@/components/CalendarView';
import { ExpensesView } from '@/components/ExpensesView';
import { DashboardView } from '@/components/DashboardView';
import { ClientsView } from '@/components/ClientsView';
import { ExtrasView } from '@/components/ExtrasView';

type Tab = 'calendar' | 'extras' | 'expenses' | 'dashboard' | 'clients';

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: 'calendar', label: 'Календарь', icon: <CalendarDays size={18} /> },
  { id: 'dashboard', label: 'Финансы', icon: <LayoutDashboard size={18} /> },
  { id: 'expenses', label: 'Расходы', icon: <Wallet size={18} /> },
  { id: 'extras', label: 'Услуги', icon: <Sparkles size={18} /> },
  { id: 'clients', label: 'Клиенты', icon: <Users size={18} /> },
];

function App() {
  const [tab, setTab] = useState<Tab>('calendar');
  const { halls, loading } = useHalls();
  const extras = useExtras();

  return (
    <div className="min-h-screen bg-ink-50">
      {/* Top bar */}
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-ink-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="grid place-items-center h-9 w-9 rounded-xl bg-brand-600 text-white">
              <Building2 size={18} />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-semibold text-ink-900">ХоллБукер</div>
              <div className="text-[11px] text-ink-400 hidden sm:block">Управление бронированием залов</div>
            </div>
          </div>
          <nav className="hidden sm:flex items-center gap-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition ${
                  tab === t.id ? 'bg-ink-900 text-white' : 'text-ink-500 hover:bg-ink-100'
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* Mobile tabs */}
      <nav className="sm:hidden sticky top-14 z-20 bg-white border-b border-ink-100 px-2 py-1.5 flex gap-1 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition ${
              tab === t.id ? 'bg-ink-900 text-white' : 'text-ink-500 bg-ink-100'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </nav>

      {/* Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-24 sm:pb-10">
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <div className="text-sm text-ink-400">Загрузка залов…</div>
          </div>
        ) : tab === 'calendar' ? (
          <CalendarView halls={halls} extras={extras} />
        ) : tab === 'dashboard' ? (
          <DashboardView halls={halls} />
        ) : tab === 'expenses' ? (
          <ExpensesView halls={halls} />
        ) : tab === 'extras' ? (
          <ExtrasView />
        ) : (
          <ClientsView />
        )}
      </main>
    </div>
  );
}

export default App;
