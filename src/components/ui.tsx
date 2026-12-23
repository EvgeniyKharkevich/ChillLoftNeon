import { forwardRef } from 'react';

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: string };
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, className, ...props },
  ref
) {
  return (
    <label className="block">
      {label && <span className="block text-sm font-medium text-ink-700 mb-1.5">{label}</span>}
      <input
        ref={ref}
        className={`w-full rounded-xl border border-ink-200 bg-ink-100 px-3.5 py-2.5 text-sm text-ink-900 placeholder:text-ink-500 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 ${className ?? ''}`}
        {...props}
      />
      {hint && <span className="block text-xs text-ink-500 mt-1">{hint}</span>}
    </label>
  );
});

type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string };
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, className, ...props },
  ref
) {
  return (
    <label className="block">
      {label && <span className="block text-sm font-medium text-ink-700 mb-1.5">{label}</span>}
      <textarea
        ref={ref}
        className={`w-full rounded-xl border border-ink-200 bg-ink-100 px-3.5 py-2.5 text-sm text-ink-900 placeholder:text-ink-500 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 resize-none ${className ?? ''}`}
        {...props}
      />
    </label>
  );
});

type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string };
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, className, children, ...props },
  ref
) {
  return (
    <label className="block">
      {label && <span className="block text-sm font-medium text-ink-700 mb-1.5">{label}</span>}
      <select
        ref={ref}
        className={`w-full rounded-xl border border-ink-200 bg-ink-100 px-3.5 py-2.5 text-sm text-ink-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 ${className ?? ''}`}
        {...props}
      >
        {children}
      </select>
    </label>
  );
});

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'lg';
};
export function Button({ variant = 'primary', size = 'md', className, children, ...props }: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-xl transition active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none';
  const sizes = { sm: 'px-3 py-1.5 text-sm', md: 'px-4 py-2.5 text-sm', lg: 'px-5 py-3 text-base' };
  const variants = {
    primary: 'bg-brand-500 text-ink-950 hover:bg-brand-400 shadow-sm',
    secondary: 'bg-ink-200 text-ink-800 hover:bg-ink-300',
    ghost: 'text-ink-600 hover:bg-ink-100',
    danger: 'bg-rose-soft text-rose-400 hover:bg-rose-500/20 border border-rose-500/30',
    outline: 'border border-ink-300 text-ink-700 hover:bg-ink-100',
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className ?? ''}`} {...props}>
      {children}
    </button>
  );
}
