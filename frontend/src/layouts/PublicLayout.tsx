import { Suspense, useEffect } from 'react';
import { useLocation, useNavigate, useOutlet } from 'react-router-dom';
import { LazyMotion, domAnimation } from 'framer-motion';
import SiteNavbar from '@/components/site/SiteNavbar';
import SiteFooter from '@/components/site/SiteFooter';
import RouteFallback from '@/components/RouteFallback';
import { RevealDelayContext } from '@/components/site/motion';
import { pathForLegacyHash } from '@/data/siteNav';
import { prefetchSitePage } from '@/pages/site';
import { useSpaceTransition } from '@/components/site/SpaceTransition';
import PublicBannerSlot from '@/components/site/PublicBannerSlot';

function prepareLink({ target }: { target: EventTarget }) {
  const link = target instanceof Element ? target.closest<HTMLAnchorElement>('a[href]') : null;
  if (link?.origin === window.location.origin) prefetchSitePage(link.pathname);
}

export default function PublicLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { main, onClickCapture, transition } = useSpaceTransition();
  const outlet = useOutlet();

  // Old single-page anchors (/#about, /#apps, …) now live on their own routes.
  useEffect(() => {
    if (location.pathname !== '/' || !location.hash) return;
    const target = pathForLegacyHash(location.hash);
    if (target && target !== '/') navigate(target, { replace: true });
  }, [location.pathname, location.hash, navigate]);

  useEffect(() => {
    // Sticky camera paths and viewer links share a single, native scroll position.
    const previous = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    return () => {
      history.scrollRestoration = previous;
    };
  }, []);

  return (
    <LazyMotion features={domAnimation} strict>
      <div
        onPointerOverCapture={prepareLink}
        onFocusCapture={prepareLink}
        onClickCapture={onClickCapture}
        className={`${location.pathname === '/' ? 'space-home ' : 'space-home space-inner space-sky '}relative min-h-screen overflow-x-clip bg-[#050505] text-[#F5F5F2]`}
      >
        {transition}
        <a
          href="#konten"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-lg focus:bg-[#F6B400] focus:px-4 focus:py-2 focus:text-black"
        >
          Langsung ke konten
        </a>
        <SiteNavbar />

        <main ref={main} id="konten" className="relative z-10">
          <RevealDelayContext.Provider value={0.05}>
            <Suspense fallback={<RouteFallback mode="inline" />}>{outlet}</Suspense>
          </RevealDelayContext.Provider>
        </main>

        {location.pathname !== '/' && <PublicBannerSlot position="header" compact />}
        <SiteFooter />
      </div>
    </LazyMotion>
  );
}
