import '@/components/site/space-commerce.css';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import SpaceLogo from '@/components/site/SpaceLogo';

export default function BuyerLayout() {
  const { pathname } = useLocation();
  return (
    <div className="space-sky space-buyer">
      {pathname !== '/checkout-pos' && (
        <header>
          <Link to="/" aria-label="Hellomspace — beranda"><SpaceLogo /></Link>
          <Link to="/"><ArrowLeft size={16} /> Beranda</Link>
        </header>
      )}
      <Outlet />
    </div>
  );
}
