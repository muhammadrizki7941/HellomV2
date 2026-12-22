import { useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
export { default as LightAuthLayout } from '@/components/site/AccountFrame';

const inputClass = 'h-12 w-full rounded-xl border border-white/15 bg-black/30 px-4 text-base text-white placeholder:text-zinc-400 transition focus:border-[#ffc626] focus:bg-black/40 focus:outline-none focus:ring-4 focus:ring-[#ffc626]/15 aria-[invalid=true]:border-rose-400 disabled:opacity-60';
type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode; error?: string | null; id: string };

export function LightAuthField({ label, hint, error, id, ...props }: FieldProps) {
  return <div><label htmlFor={id} className="mb-2 block text-sm font-medium text-slate-200">{label}</label>
    <input {...props} id={id} aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${id}-help` : undefined} className={inputClass} />
    {(error || hint) && <p id={`${id}-help`} className={`mt-1.5 text-xs leading-5 ${error ? 'text-rose-300' : 'text-slate-400'}`}>{error || hint}</p>}
  </div>;
}

export function LightPasswordField({ label, id, error, hint, ...props }: FieldProps) {
  const [show, setShow] = useState(false);
  return <div><label htmlFor={id} className="mb-2 block text-sm font-medium text-slate-200">{label}</label>
    <div className="relative"><input {...props} id={id} type={show ? 'text' : 'password'} aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${id}-help` : undefined} className={`${inputClass} pr-12`} />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} aria-pressed={show} className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:text-white focus-visible:outline-2 focus-visible:outline-[#ffc626]">{show ? <EyeOff size={19} /> : <Eye size={19} />}</button>
    </div>{(error || hint) && <p id={`${id}-help`} className={`mt-1.5 text-xs leading-5 ${error ? 'text-rose-300' : 'text-slate-400'}`}>{error || hint}</p>}
  </div>;
}

export function LightAuthAlert({ children }: { children: ReactNode }) {
  return <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{children}</p>;
}

export const lightAuthButton = 'flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#ffc626] px-4 py-3 text-sm font-bold text-black shadow-sm transition hover:bg-[#ffda70] active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffc626] disabled:cursor-not-allowed disabled:opacity-60';
