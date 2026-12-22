import { useLayoutEffect, useRef, type MouseEvent } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { spaceServices } from './spaceServices';
import { prefersReducedMotion } from './motion';
import './space-transition.css';

const destinations = new Set<string>(spaceServices.map(({ path }) => path));
function isServicePage(path: string) {
  return destinations.has(path) || /^\/(?:aplikasi|undangan\/tema)\/[^/]+$/.test(path);
}

// Trigger a visual overlay and leave the original Link, history state and focus handling intact.
export function useSpaceTransition() {
  const overlay = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const nav = useNavigationType();
  const route = pathname.replace(/^\/layanan\/wcc\/karya\/[^/]+$/, '/layanan/wcc');
  const previous = useRef(route);
  const start = useRef(-Infinity);

  useLayoutEffect(() => {
    if (previous.current === route) return;
    previous.current = route;
    // The home journey restores its own scroll and focus after a POP.
    if (route !== '/') window.scrollTo({ top: 0, behavior: 'instant' });
    if (prefersReducedMotion() || !main.current?.animate) return;
    const laser = performance.now() - start.current < 650 && isServicePage(route) && nav === 'PUSH';
    const distance = nav === 'POP' ? 65 : laser ? -250 : -68;
    const animation = main.current.animate(
      // A transform on the home page would change the measured position of its sticky camera.
      route === '/'
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
            {
              opacity: 0,
              transform: 'perspective(950px) translateZ(' + distance + 'px)',
              transformOrigin: '50% 45svh',
            },
            { opacity: 1, transform: 'none', transformOrigin: '50% 45svh' },
          ],
      {
        duration: laser ? 380 : 240,
        delay: laser ? Math.max(0, start.current + 265 - performance.now()) : 0,
        easing: 'cubic-bezier(.19,.7,.2,1)',
        fill: 'backwards',
      },
    );
    return () => animation.cancel();
  }, [route, nav]);

  function onClickCapture(event: MouseEvent<HTMLDivElement>) {
    if (
      event.button ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.defaultPrevented ||
      prefersReducedMotion()
    )
      return;
    const a = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
    const el = overlay.current;
    if (
      !a ||
      a.target ||
      a.origin !== window.location.origin ||
      !isServicePage(a.pathname) ||
      a.pathname === pathname ||
      !el?.animate
    )
      return;
    const rect = a.getBoundingClientRect();
    const x = event.detail ? event.clientX : rect.left + rect.width / 2;
    const y = event.detail ? event.clientY : rect.top + rect.height / 2;
    const w = window.innerWidth,
      h = window.innerHeight;
    const floor = Math.min(h - 16, Math.max(h * 0.83, y + 80));
    const dx = w * 0.5 - x,
      dy = h * 0.5 - floor;
    const angle = (Math.atan2(-dx, dy) * 180) / Math.PI;
    const len = Math.hypot(dx, dy);
    const turn = 'rotate(' + angle + 'deg)';
    const duration = 680;
    const drop = (at: number) => 'translate3d(' + x + 'px,' + at + 'px,0) ';
    const beam = el.querySelector<HTMLElement>('.hs-ray')!;
    start.current = performance.now();
    el.getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
    // Retain only the tiny fixed scene during departure. Routing starts immediately.
    const stage = a.closest('.hs-stage');
    const scene = el.querySelector('.hs-departure')!;
    scene.replaceChildren();
    if (stage) {
      const copy = stage.cloneNode(true) as HTMLElement;
      copy.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));
      scene.appendChild(copy);
      const leave = copy.animate(
        [
          { transform: 'none', opacity: 1 },
          { transform: 'perspective(850px) translateZ(340px)', opacity: 0 },
        ],
        { delay: 130, duration: 225, fill: 'forwards', easing: 'ease-in' },
      );
      leave.onfinish = () => copy.remove();
    }
    el.animate(
      [
        { opacity: stage ? 1 : 0 },
        { opacity: 1, offset: 0.09 },
        { opacity: 1, offset: 0.58 },
        { opacity: 0 },
      ],
      {
        duration,
      },
    );
    beam.animate(
      [
        { transform: drop(-8) + 'scaleY(.02)' },
        { transform: drop(y) + 'scaleY(.8)', offset: 0.18 },
        { transform: drop(floor) + 'scaleY(1)', offset: 0.29 },
        { transform: drop(floor) + 'scaleY(.01)', offset: 0.355 },
        { transform: drop(floor) + turn + ' scaleY(.01)', offset: 0.37 },
        {
          transform:
            'translate3d(' + w * 0.5 + 'px,' + h * 0.5 + 'px,0) ' + turn + ' scaleY(' + len / 160 + ')',
          offset: 0.56,
        },
        {
          transform: 'translate3d(' + w * 0.5 + 'px,' + h * 0.5 + 'px,0) ' + turn + ' scaleY(.015)',
          opacity: 0,
          offset: 0.67,
        },
        { opacity: 0 },
      ],
      { duration },
    );
    el.querySelector('.hs-wave')!.animate(
      [
        { opacity: 0, transform: 'scale(.12)' },
        { opacity: 0.78, transform: 'scale(.6)', offset: 0.22 },
        { opacity: 0, transform: 'scale(13)' },
      ],
      { delay: duration * 0.49, duration: duration * 0.51 },
    );
    el.querySelectorAll('.hs-trace').forEach((node, i) => {
      const spin = 'rotate(' + (i * 20 + 5) + 'deg) ';
      node.animate(
        [
          { opacity: 0, transform: spin + 'scaleY(.03)' },
          { opacity: 0.32 + (i % 4) * 0.1, offset: 0.36 },
          { opacity: 0, transform: spin + 'translateY(175%)' },
        ],
        { duration: duration * 0.5, delay: duration * 0.49 },
      );
    });
  }
  return {
    main,
    onClickCapture,
    transition: (
      <div aria-hidden className="hs-flight" ref={overlay}>
        <div className="hs-departure" inert />
        <div className="hs-ray" />
        <div className="hs-wave" />
        {Array.from({ length: 18 }, (_, i) => (
          <i key={i} className="hs-trace" />
        ))}
      </div>
    ),
  };
}
