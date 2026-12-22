import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import useBrand from '@/hooks/useBrand';
import SpaceLogo from './SpaceLogo';
import SpaceEmblem from './SpaceEmblem';

const frames = {
  login: ['Masuk akun', 'Satu akun.', 'Semua ruangmu.'],
  register: ['Pendaftaran akun', 'Buka ruang', 'untuk usahamu.'],
  staff: ['Kasir dan staf', 'Satu tim.', 'Satu ruang kerja.'],
  recovery: ['Pemulihan akun', 'Kembali ke', 'ruangmu.'],
  account: ['Akun Hellomspace', 'Terhubung di', 'Hellomspace.'],
};

export default function AccountFrame({ variant = 'account', children, aside, wide }: {
  variant?: keyof typeof frames; children: ReactNode; aside?: ReactNode; wide?: boolean;
}) {
  const { brand } = useBrand();
  const [label, title, highlight] = frames[variant];
  return (
    <div className="space-sky space-account">
      <header>
        <Link to="/" aria-label="Hellomspace — beranda"><SpaceLogo /></Link>
        <nav>
          <Link to="/"><ArrowLeft size={16} /> Beranda</Link>
          {aside}
        </nav>
      </header>
      <main>
        <aside aria-hidden>
          <SpaceEmblem name={variant} />
          <p>{title}<br /><span>{highlight}</span></p>
        </aside>
        <section className={'space-panel account-card' + (wide ? ' account-wide' : '')} aria-label={label}>
          <div className="account-label">{label}</div>
          {children}
        </section>
      </main>
      <footer>
        <span>{brand.footer_text || '© ' + new Date().getFullYear() + ' Hellomspace'}</span>
        <Link to="/terms">Syarat & ketentuan <ArrowUpRight size={14} /></Link>
      </footer>
    </div>
  );
}
