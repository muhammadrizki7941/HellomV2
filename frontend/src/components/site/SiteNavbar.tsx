import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, X } from 'lucide-react';
import useBrand from '@/hooks/useBrand';
import { getSessionEventName, getSessionUser, getToken } from '@/lib/hellomApi';
import { SITE_PAGES } from '@/data/siteNav';
import { spaceServices } from './spaceServices';
import SpaceLogo from './SpaceLogo';
import './site-navbar.css';

const shortcuts = [
  { path: '/cek-pesanan', label: 'Cek Pesanan' },
  ...SITE_PAGES.filter(
    (page) => page.path !== '/' && !spaceServices.some((service) => service.path === page.path),
  ),
];

function watchSession(update: () => void) {
  const event = getSessionEventName();
  window.addEventListener(event, update);
  window.addEventListener('storage', update);
  return () => {
    window.removeEventListener(event, update);
    window.removeEventListener('storage', update);
  };
}

function hasSession() {
  return Boolean(getToken() && getSessionUser());
}

function AccountLinks() {
  const signedIn = useSyncExternalStore(watchSession, hasSession);
  if (signedIn)
    return (
      <Link className="site-navbar-primary" to="/dashboard">
        Dashboard
      </Link>
    );
  return (
    <>
      <Link to="/login">Masuk</Link>
      <Link className="site-navbar-primary" to="/register">
        Daftar
      </Link>
    </>
  );
}

export function BrandMark({ className = 'h-8' }: { className?: string }) {
  const { brand, logoSrc } = useBrand();
  const name = brand.app_name || brand.business_name || 'Hellom';
  return (
    <span className="inline-flex max-w-[220px] flex-col items-start gap-1">
      {logoSrc ? (
        <img
          src={logoSrc}
          alt={name}
          className={`${className} max-w-full w-auto object-contain object-left`}
        />
      ) : (
        <span className="text-2xl font-black text-[#F5F5F2]">{name}</span>
      )}
      <span className="text-[10px] font-medium leading-tight tracking-wide text-[#A1A1A6]">
        Your Creative Bussiness Partner
      </span>
    </span>
  );
}

export default function SiteNavbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const menu = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const isHome = location.pathname === '/';
  const isService = spaceServices.some(
    ({ path }) => location.pathname === path || location.pathname.startsWith(path + '/'),
  );
  const backLabel = (
    <>
      <ArrowLeft size={20} aria-hidden /> Kembali
    </>
  );

  useEffect(() => {
    menu.current?.close();
  }, [location.key]);

  function showMenu() {
    menu.current?.showModal();
    setOpen(true);
  }

  function closeMenu() {
    menu.current?.close();
  }

  return (
    <>
      <header className="site-navbar-shell">
        <nav className="site-navbar-bar" aria-label="Navigasi utama">
          {isService ? (
            location.state?.fromSpace ? (
              <button type="button" className="site-navbar-back" onClick={() => navigate(-1)}>
                {backLabel}
              </button>
            ) : (
              <Link className="site-navbar-back" to="/#layanan">
                {backLabel}
              </Link>
            )
          ) : (
            <Link className="site-navbar-brand" to="/" aria-label="Hellom Space — Beranda">
              <SpaceLogo />
            </Link>
          )}
          {isHome ? (
            <a className="site-navbar-jump" href="#layanan">
              Layanan
            </a>
          ) : (
            !isService && (
              <Link className="site-navbar-jump" to="/#layanan">
                Layanan
              </Link>
            )
          )}
          <AccountLinks />
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls="site-navigation"
            aria-label="Buka menu"
            className="site-navbar-toggle"
            onClick={showMenu}
          >
            <svg
              aria-hidden
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            >
              <path d="M2 6H18M2 13H18" />
            </svg>
          </button>
        </nav>
      </header>

      <dialog
        ref={menu}
        id="site-navigation"
        aria-labelledby="site-navigation-heading"
        className="site-navbar-menu"
        data-lenis-prevent=""
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget || (event.target as Element).closest('a')) closeMenu();
        }}
      >
        <div className="site-navbar-bar">
          <button type="button" className="site-navbar-back" onClick={closeMenu}>
            {backLabel}
          </button>
          <AccountLinks />
          <button type="button" className="site-navbar-toggle" aria-label="Tutup menu" onClick={closeMenu}>
            <X size={20} aria-hidden />
          </button>
        </div>
        <nav className="site-navbar-directory" aria-labelledby="site-navigation-heading">
          <div className="site-navbar-eyebrow">Hellom Space</div>
          <h2 id="site-navigation-heading">Semua layanan</h2>
          {spaceServices.map(({ path, title }) => (
            <NavLink
              className="site-navbar-service"
              key={path}
              to={path}
              state={isHome ? { fromSpace: true } : undefined}
            >
              {title} <ArrowUpRight size={18} aria-hidden />
            </NavLink>
          ))}
          <div className="site-navbar-shortcuts">
            {!isHome && <Link to="/">Beranda</Link>}
            {shortcuts.map(({ path, label }) => (
              <NavLink key={path} end to={path}>
                {label}
              </NavLink>
            ))}
          </div>
        </nav>
      </dialog>
    </>
  );
}
