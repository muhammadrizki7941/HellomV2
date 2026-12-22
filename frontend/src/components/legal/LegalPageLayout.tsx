import { type ReactNode, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';

const LEGAL_NAV = [
  { to: '/faq', label: 'FAQ' },
  { to: '/refund-policy', label: 'Kebijakan Refund' },
  { to: '/terms', label: 'Syarat & Ketentuan' },
  { to: '/kontak', label: 'Kontak' },
];

interface LegalPageLayoutProps {
  title: string;
  description?: string;
  lastUpdated?: string;
  children: ReactNode;
}

export default function LegalPageLayout({ title, description, lastUpdated, children }: LegalPageLayoutProps) {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <div className="space-legal px-5 pb-16 pt-32">
      <div className="mx-auto max-w-4xl">
        <nav className="mb-8 flex flex-wrap gap-2">
          {LEGAL_NAV.map((item) => {
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition ${
                  active
                    ? 'border-yellow-400 bg-yellow-400 text-zinc-900'
                    : 'border-white/10 text-zinc-300 hover:bg-white/5'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <h1 className="text-3xl font-bold tracking-tight text-white">
          {title}
        </h1>
        {description ? <p className="mt-3 text-base leading-relaxed text-zinc-400">{description}</p> : null}
        {lastUpdated ? <p className="mt-2 text-xs uppercase tracking-wide text-zinc-500">Terakhir diperbarui: {lastUpdated}</p> : null}

        <div className="legal-content mt-8 space-y-8 text-sm leading-relaxed text-zinc-300">
          {children}
        </div>
      </div>
    </div>
  );
}

interface LegalSectionProps {
  heading: string;
  children: ReactNode;
}

export function LegalSection({ heading, children }: LegalSectionProps) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold text-white" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
        {heading}
      </h2>
      <div className="space-y-3 text-zinc-300">{children}</div>
    </section>
  );
}
