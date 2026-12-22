import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ShoppingCart } from 'lucide-react';
import { getImageUrl, getSessionUser, getToken } from '@/lib/hellomApi';
import { savePendingCheckoutIntent } from '@/lib/checkoutIntent';
import { usePageMeta } from '@/components/site/PageHero';
import ServiceHeading from '@/components/site/ServiceHeading';
import { Reveal } from '@/components/site/Reveal';
import useSiteData, { formatProductPrice, type SiteProduct } from '@/components/site/useSiteData';
import ShareButtons from '@/components/site/ShareButtons';

export default function ProdukPage() {
  const { products, content, loaded } = useSiteData();
  const [category, setCategory] = useState('');
  // Shared links point at /produk?produk={slug}: scroll to that product and highlight it.
  const [searchParams] = useSearchParams();
  const sharedSlug = searchParams.get('produk');
  const isAuthenticated = Boolean(getToken() && getSessionUser());
  const section = content.products || {};
  usePageMeta(
    'Produk Digital',
    'Template, ekstensi, dan produk digital siap pakai dari Hellom. Sekali beli, akses selamanya.',
    '/produk'
  );

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category).filter((c): c is string => Boolean(c)))),
    [products]
  );
  const visible = category ? products.filter((p) => p.category === category) : products;

  useEffect(() => {
    if (!loaded || !sharedSlug) return;
    const timer = window.setTimeout(() => {
      document.getElementById(`produk-${sharedSlug}`)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'center' });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [loaded, sharedSlug]);

  // Same destinations as before: logged-in buyers use the dashboard checkout,
  // guests use the no-login checkout for paid products, free products need an account.
  const productLink = (product: SiteProduct) => {
    const detailUrl = `/dashboard/products/${product.slug}/checkout`;
    const isFree = product.type === 'free' || Number(product.price || 0) <= 0;
    return {
      to: isAuthenticated ? detailUrl : isFree ? '/login' : `/produk/${product.slug}/checkout`,
      isFree,
      onClick: () => {
        if (!isAuthenticated && isFree) {
          savePendingCheckoutIntent({ kind: 'digital_product', product_id: product.id, product_slug: product.slug, return_to: detailUrl });
        }
      },
    };
  };

  return (
    <>
      <section className="px-5 pb-16 pt-24 md:px-10 md:pt-28 lg:px-16">
        <div className="mx-auto max-w-[1500px]">
          <ServiceHeading
            name="box"
            title={section.heading}
            intro={section.description || 'Template, ekstensi, dan produk digital siap pakai. Sekali beli, akses selamanya. Produk berbayar bisa dibeli tanpa daftar.'}
          />
          {categories.length > 1 ? (
            <div role="group" aria-label="Filter kategori produk" className="scrollbar-hide -mx-5 mb-10 flex gap-2 overflow-x-auto px-5">
              {[{ key: '', label: 'Semua' }, ...categories.map((c) => ({ key: c, label: c }))].map((chip) => (
                <button
                  key={chip.key || 'semua'}
                  type="button"
                  aria-pressed={category === chip.key}
                  onClick={() => setCategory(chip.key)}
                  className={`h-11 shrink-0 rounded-full px-5 text-sm font-semibold transition-colors ${category === chip.key ? 'bg-[#ffc626] text-black' : 'border border-white/[0.12] text-[#D6D6D8] hover:border-white/30'}`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          ) : null}

          {!loaded ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="aspect-[0.78] rounded-2xl border border-white/[0.06] bg-white/[0.03]" />
              ))}
            </div>
          ) : visible.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-white/[0.12] p-10 text-center text-[#A1A1A6]">
              Produk akan tampil di sini setelah katalog diisi.
            </p>
          ) : (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {visible.map((product, index) => {
                const link = productLink(product);
                return (
                  <Reveal as="li" key={product.id} delay={(index % 4) * 0.06} className="relative">
                    <Link
                      id={`produk-${product.slug}`}
                      to={link.to}
                      onClick={link.onClick}
                      className={`group block h-full scroll-mt-32 overflow-hidden rounded-2xl border bg-white/[0.03] transition-colors hover:border-[#ffc626]/45 ${
                        sharedSlug === product.slug ? 'border-[#ffc626] ring-2 ring-[#ffc626]/50' : 'border-white/[0.08]'
                      }`}
                    >
                      <div className="aspect-[1.15] overflow-hidden bg-[#0E0E11]">
                        {product.thumbnail_url ? (
                          <img
                            src={getImageUrl(product.thumbnail_url)}
                            alt={product.name}
                            width={460}
                            height={400}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover motion-safe:transition-transform duration-500 motion-safe:group-hover:scale-105"
                          />
                        ) : (
                          <div className="h-full w-full bg-[radial-gradient(circle_at_45%_20%,rgba(255,198,38,.18),transparent_35%),#111]" />
                        )}
                      </div>
                      <div className="p-5">
                        <p className="text-[11px] uppercase tracking-[0.25em] text-[#ffc626]">{product.category || 'Produk digital'}</p>
                        <h2 className="mt-3 font-display text-lg">{product.name}</h2>
                        {product.tagline ? <p className="mt-2 line-clamp-2 text-sm leading-6 text-[#A1A1A6]">{product.tagline}</p> : null}
                        <div className="mt-5 flex items-center justify-between gap-3">
                          <span className="text-sm font-semibold text-[#ffc626]">{formatProductPrice(product)}</span>
                          <span className="inline-flex min-h-11 items-center gap-2 text-xs font-bold">
                            {link.isFree ? 'Aktifkan gratis' : 'Beli sekarang'}
                            <ShoppingCart aria-hidden className="h-4 w-4 text-[#ffc626]" />
                          </span>
                        </div>
                      </div>
                    </Link>
                    <ShareButtons
                      compact
                      url={`/produk?produk=${encodeURIComponent(product.slug)}`}
                      title={product.name}
                      text={product.tagline || 'Produk digital dari Hellom'}
                      className="absolute right-3 top-3 z-10"
                    />
                  </Reveal>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
