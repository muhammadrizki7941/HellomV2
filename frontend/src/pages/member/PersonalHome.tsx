import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  Heart,
  LifeBuoy,
  Package,
  ShoppingBag,
  UserRound,
  WalletCards,
} from 'lucide-react';
import { getSessionUser } from '@/services/api/client';
import { api, desk, type Order } from '@/invitations/api';
import { ServiceArtwork } from '@/components/site/ServiceArtwork';
import { BookingList, StampCard, useRentalMember } from './RentalMemberPage';
import { usePermissions } from '@/hooks/usePermissions';
import './member.css';

const baseLinks = [
  { to: '/dashboard/products', title: 'Produk digital', icon: ShoppingBag },
  { to: '/dashboard/my-purchases', title: 'Pembelian saya', icon: Package },
  { to: '/dashboard/support', title: 'Pusat bantuan', icon: LifeBuoy },
];
function PersonalHome() {
  const { data, error, refresh } = useRentalMember();
  const [orders, setOrders] = useState<Order[]>();
  const [failed, setFailed] = useState(false);
  const { isOrganizationAdmin } = usePermissions();
  useEffect(() => {
    let live = true;
    api<Order[]>(false, 'orders')
      .then((r) => {
        if (live) setOrders(r);
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, []);
  const recent = orders?.find((o) => ['active', 'pending', 'reported'].includes(o.state));
  const loading = !orders && !failed;
  const shortcuts = [
    ...baseLinks,
    ...(isOrganizationAdmin
      ? [{ to: '/dashboard/payments', title: 'Pembayaran', icon: WalletCards }]
      : [{ to: '/dashboard/profile', title: 'Profil saya', icon: UserRound }]),
  ];
  return (
    <>
      {error && (
        <p role="alert">
          Data rental belum tersedia. <button onClick={() => void refresh()}>Coba lagi</button>
        </p>
      )}
      <div className="mb-feature">
        <StampCard data={data} error={error} compact />
        <section className="mb-invite">
          <ServiceArtwork service="invitation" />
          <div className="mb-kicker">
            <Heart size={16} /> Undangan digital
          </div>
          <h2>{recent?.theme.name || (loading ? 'Undangan saya' : 'Hari istimewa')}</h2>
          <p>
            {recent
              ? recent.state === 'active'
                ? 'Undangan aktif. Lanjutkan mengatur detail acara.'
                : recent.state === 'reported'
                  ? 'Pembayaran sedang diperiksa.'
                  : 'Pesanan menunggu pembayaran.'
              : loading
                ? 'Memeriksa pesanan undangan…'
                : failed
                  ? 'Buka daftar pesanan untuk melihat undanganmu.'
                  : 'Coba tema dengan nama kalian dan bagikan momen bahagia.'}
          </p>
          <div className="mb-pass-actions">
            <Link
              className="mb-button"
              to={recent ? desk() + '/' + recent.id : failed || loading ? desk() : '/undangan'}
            >
              {recent
                ? recent.state === 'active'
                  ? 'Buka editor'
                  : 'Lihat pesanan'
                : failed || loading
                  ? 'Lihat pesanan'
                  : 'Pilih tema'}{' '}
              <ArrowRight size={16} />
            </Link>
            <Link to={recent ? desk() : '/layanan/wcc'}>
              {recent ? 'Semua pesanan' : 'Galeri WCC'} <ArrowUpRight size={15} />
            </Link>
          </div>
        </section>
      </div>
      <div className="mb-shortcuts">
        {shortcuts.map((l) => (
          <Link to={l.to} key={l.to}>
            <span>
              <l.icon size={20} />
            </span>
            {l.title}
            <ArrowUpRight size={16} />
          </Link>
        ))}
      </div>
      <BookingList data={data} error={error} compact />
      <div className="mb-explore">
        <Link to="/layanan/wcc">
          <ServiceArtwork service="wcc" />
          <strong>Wedding Content Creator</strong>
          <p>Lihat portofolio video pernikahan</p>
          <ArrowUpRight size={19} />
        </Link>
        <Link to="/dashboard/my-purchases">
          <ServiceArtwork service="business" />
          <strong>Aplikasi saya</strong>
          <p>Kelola akses dan langganan</p>
          <ArrowUpRight size={19} />
        </Link>
      </div>
    </>
  );
}
export function HomeSwitcher({ children }: { children: React.ReactNode }) {
  const user = getSessionUser<{ id: number; name?: string }>();
  const preference = 'hellom-home-' + user?.id;
  const [business, select] = useState(() => localStorage.getItem(preference) === 'business');
  const switchTo = (show: boolean) => {
    select(show);
    localStorage.setItem(preference, show ? 'business' : 'personal');
  };
  return (
    <div className="mb-space">
      <header className="mb-line">
        <div>
          <h1>Halo, {user?.name?.split(' ')[0] || 'selamat datang'}!</h1>
          <p>
            {business
              ? 'Pantau aplikasi, saldo, dan tagihan usahamu.'
              : 'Kelola pesanan, voucher, dan layanan favoritmu.'}
          </p>
        </div>
        <div className="mb-modes" role="group" aria-label="Tampilan beranda">
          <button aria-pressed={!business} onClick={() => switchTo(false)}>
            <UserRound size={16} /> Pribadi
          </button>
          <button aria-pressed={business} onClick={() => switchTo(true)}>
            <BriefcaseBusiness size={16} /> Usaha
          </button>
        </div>
      </header>
      {business ? children : <PersonalHome />}
    </div>
  );
}
