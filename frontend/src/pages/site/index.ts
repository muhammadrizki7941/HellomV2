// React.lazy and link prefetching share the same page chunks.
import { lazy } from 'react';

const loaders = {
  beranda: () => import('./BerandaPage'),
  tentang: () => import('./TentangPage'),
  layanan: () => import('./LayananPage'),
  aplikasi: () => import('./AplikasiPage'),
  aplikasiDetail: () => import('./AplikasiDetailPage'),
  produk: () => import('./ProdukPage'),
  portofolio: () => import('./PortofolioPage'),
  wawasan: () => import('./WawasanPage'),
  wawasanDetail: () => import('./WawasanDetailPage'),
  kontak: () => import('./KontakPage'),
  wcc: () => import('./WccPage'),
  rental: () => import('./RentalPage'),
  undangan: () => import('@/invitations/Catalog'),
};

export const BerandaPage = lazy(loaders.beranda);
export const TentangPage = lazy(loaders.tentang);
export const LayananPage = lazy(loaders.layanan);
export const AplikasiPage = lazy(loaders.aplikasi);
export const AplikasiDetailPage = lazy(loaders.aplikasiDetail);
export const ProdukPage = lazy(loaders.produk);
export const PortofolioPage = lazy(loaders.portofolio);
export const WawasanPage = lazy(loaders.wawasan);
export const WawasanDetailPage = lazy(loaders.wawasanDetail);
export const KontakPage = lazy(loaders.kontak);
export const WccPage = lazy(loaders.wcc);
export const RentalPage = lazy(loaders.rental);
export const InviteCatalog = lazy(loaders.undangan);

const routes = new Map<string, () => Promise<unknown>>([
  ['/', loaders.beranda],
  ['/tentang', loaders.tentang],
  ['/layanan', loaders.layanan],
  ['/layanan/wcc', loaders.wcc],
  ['/layanan/rental-ps', loaders.rental],
  ['/undangan', loaders.undangan],
  ['/aplikasi', loaders.aplikasi],
  ['/produk', loaders.produk],
  ['/portofolio', loaders.portofolio],
  ['/wawasan', loaders.wawasan],
  ['/kontak', loaders.kontak],
]);
const prefetched = new Set<() => Promise<unknown>>();

/** Warm up just the page the user points at, touches or focuses with the keyboard. */
export function prefetchSitePage(path: string) {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData || path === window.location.pathname) return;
  const load = path.startsWith('/aplikasi/')
    ? loaders.aplikasiDetail
    : path.startsWith('/wawasan/')
      ? loaders.wawasanDetail
      : routes.get(path);
  if (!load || prefetched.has(load)) return;
  prefetched.add(load);
  void load().catch(() => prefetched.delete(load));
}
