import { useEffect } from 'react';
import { X } from 'lucide-react';

type Props = {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
  fullscreen?: boolean;
};

export function Modal({ open, onClose, title, subtitle, children, maxWidth = 'max-w-lg', fullscreen = false }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  if (fullscreen) {
    return (
      <div className="fixed inset-0 z-50 bg-ink-50 animate-fade-in flex flex-col">
        <div className="flex items-start justify-between gap-4 px-5 sm:px-8 py-4 border-b border-ink-200 bg-ink-100/80 backdrop-blur-md shrink-0">
          <div className="min-w-0">
            {title && <h2 className="text-lg font-semibold text-ink-900 leading-tight">{title}</h2>}
            {subtitle && <p className="text-sm text-ink-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="shrink-0 grid place-items-center h-10 w-10 rounded-xl text-ink-400 hover:text-ink-700 hover:bg-ink-200 transition"
            aria-label="Закрыть"
          >
            <X size={20} />
          </button>
        </div>
        <div className="overflow-y-auto flex-1 px-5 sm:px-8 py-6">{children}</div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
      />
      <div
        className={`relative w-full ${maxWidth} bg-ink-100 rounded-t-2xl sm:rounded-2xl border border-ink-200 shadow-[var(--shadow-lift)] animate-scale-in max-h-[92vh] flex flex-col`}
      >
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 pt-5 pb-4 border-b border-ink-200">
          <div className="min-w-0">
            {title && <h2 className="text-lg font-semibold text-ink-900 leading-tight">{title}</h2>}
            {subtitle && <p className="text-sm text-ink-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="shrink-0 -mr-1 grid place-items-center h-9 w-9 rounded-lg text-ink-400 hover:text-ink-700 hover:bg-ink-200 transition"
            aria-label="Закрыть"
          >
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 sm:px-6 py-5">{children}</div>
      </div>
    </div>
  );
}
