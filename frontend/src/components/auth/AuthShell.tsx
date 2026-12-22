import { useState } from 'react';
import type { InputHTMLAttributes, ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';
export { default as AuthShell } from '@/components/site/AccountFrame';

export const authInputClass =
  'h-12 w-full rounded-xl border border-white/[0.12] bg-white/[0.03] px-4 text-base text-white placeholder:text-white/55 transition focus:border-[#ffc626] focus:outline-none focus:ring-4 focus:ring-[#ffc626]/20 read-only:cursor-default read-only:text-white/70 aria-[invalid=true]:border-rose-400/60';

export function AuthField({ label, hint, error, id, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode; error?: string | null; id: string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-white/80">{label}</label>
      <input id={id} aria-invalid={error ? true : undefined} className={authInputClass} {...props} />
      {error ? <p className="mt-1.5 text-xs text-rose-300">{error}</p> : hint ? <p className="mt-1.5 text-xs text-white/65">{hint}</p> : null}
    </div>
  );
}

export function PasswordField({ label, id, error, hint, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; id: string; error?: string | null; hint?: ReactNode }) {
  const [show, setShow] = useState(false);

  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-white/80">{label}</label>
      <div className="relative">
        <input id={id} type={show ? 'text' : 'password'} aria-invalid={error ? true : undefined} className={`${authInputClass} pr-12`} {...props} />
        <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
          className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-white/50 hover:text-white">
          {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        </button>
      </div>
      {error ? <p className="mt-1.5 text-xs text-rose-300">{error}</p> : hint ? <p className="mt-1.5 text-xs text-white/65">{hint}</p> : null}
    </div>
  );
}

export function AuthAlert({ tone = 'error', children }: { tone?: 'error' | 'success' | 'info'; children: ReactNode }) {
  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={cn('rounded-xl border px-4 py-3 text-sm',
      tone === 'error' && 'border-rose-400/30 bg-rose-500/10 text-rose-200',
      tone === 'success' && 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200',
      tone === 'info' && 'border-[#ffc626]/25 bg-[#ffc626]/[0.07] text-[#f7f8fc]')}>
      {children}
    </p>
  );
}

export const authPrimaryButton =
  'flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#ffc626] text-base font-bold text-[#050505] transition-colors hover:bg-[#ffda70] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#ffc626]/40 disabled:cursor-not-allowed disabled:opacity-60';
