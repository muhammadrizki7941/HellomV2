import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, RotateCcw } from 'lucide-react';
import type { Film } from '@/services/api/wcc';

const flatQuery = '(prefers-reduced-motion: reduce), (max-height: 535px)';
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const perspective = 780;
const depth = 1.15;

// Each stop has two foreground portraits. The next pair approaches from the
// centre, splitting to opposite sides as the current pair passes the viewer.
function place(tile: HTMLElement, index: number, count: number, position: number, w: number, h: number) {
  const pair = Math.floor(index / 2);
  const distance = pair - position;
  if (distance <= -0.85 || distance >= 2) {
    tile.style.visibility = 'hidden';
    tile.inert = true;
    return;
  }

  const first = index % 2 === 0;
  const solo = first && index === count - 1;
  const side = first === (pair % 2 === 0) ? -1 : 1;
  const reach = w < 520 ? 0.264 : 0.224;
  const travel = 0.72 * distance + 0.28 * ease(distance);
  const far = clamp(travel);
  const exit = clamp(-distance);
  const enter = clamp(distance - 1);
  const edge = solo ? 0 : side * reach;
  const x = mix(edge, 0, far) + side * exit * 0.68;
  const y = mix(solo ? 0 : first ? 0.042 : -0.044, first ? -0.25 : 0.26, far) * (1 - enter)
    + exit * (first ? 0.18 : -0.18);
  const size = mix(first ? 1 : 0.84, first ? 0.47 : 0.4, far) * (1 - 0.68 * enter) + exit * 1.15;
  const scale = size * (1 + Math.max(-0.2, Math.min(0.2, size - 1)) * (depth - 1));
  const alpha = (1 - ease(exit / 0.64)) * (1 - ease(enter)) * (1 - far * 0.26);
  const z = perspective * (1 - 1 / scale);
  tile.style.transform = `translate3d(${x * w / scale}px, ${y * h / scale}px, ${z}px) rotateY(${-x * 36 * depth}deg)`;
  tile.style.opacity = String(alpha);
  tile.style.zIndex = String(Math.round(100 * scale));
  tile.style.visibility = alpha < 0.025 ? 'hidden' : 'visible';
  tile.style.setProperty('--caption', String(ease((scale - 0.5) / 0.22)));
  tile.inert = alpha < 0.45 || Math.abs(x) > 0.39 || scale < 0.32;
}

type Props = {
  films: Film[];
  intro: ReactNode;
  children: (film: Film, index: number) => ReactNode;
};

export default function WccDepth({ films, intro, children }: Props) {
  const count = films.length;
  const rail = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const [flat, setFlat] = useState(() => matchMedia(flatQuery).matches);
  const [page, setPage] = useState(0);
  const last = Math.max(0, Math.ceil(count / 2) - 1);
  // Only mount posters near the camera, even after loading many pages.
  const start = flat ? 0 : Math.max(0, Math.min(page, last) - 1) * 2;
  const end = flat ? count : Math.min(count, start + 8);

  useLayoutEffect(() => {
    const media = matchMedia(flatQuery);
    const change = () => setFlat(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);

  useLayoutEffect(() => {
    const root = rail.current;
    const view = scene.current;
    if (flat || !root || !view) return;
    const posters = view.querySelectorAll<HTMLElement>('.wcc-tile');
    let raf = 0;
    const paint = () => {
      raf = 0;
      const delta = root.offsetHeight - view.parentElement!.offsetHeight;
      const current = delta > 0 ? clamp(-root.getBoundingClientRect().top / delta) * last : 0;
      const w = view.clientWidth;
      const h = view.clientHeight;
      posters.forEach((tile, i) => place(tile, start + i, count, current, w, h));
      const nearest = Math.round(current);
      if (page !== nearest) setPage(nearest);
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(paint); };
    const resize = new ResizeObserver(schedule);
    resize.observe(view);
    resize.observe(root);
    window.addEventListener('scroll', schedule, { passive: true });
    paint();
    return () => {
      window.removeEventListener('scroll', schedule);
      resize.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [flat, count, last, page, start, films]);

  function go(delta: number) {
    const root = rail.current;
    const stage = scene.current?.parentElement;
    if (!root || !stage || !last) return;
    const target = delta > 0 && page === last ? 0 : Math.max(0, Math.min(last, page + delta));
    const top = root.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + target * (root.offsetHeight - stage.offsetHeight) / last, behavior: 'smooth' });
  }

  return (
    <div className={flat ? 'wcc-flat' : 'wcc-rail'} ref={rail} style={{ '--stops': last } as CSSProperties}>
      <div className="wcc-stage">
        {intro}
        <div className="wcc-scene" key={flat ? 'flat' : 'depth'} ref={scene} role="group" aria-label="Video pernikahan">
          {films.slice(start, end).map((film, i) => children(film, start + i))}
        </div>
        {!flat && last > 0 && (
          <div className="wcc-dock">
            <span role="status" aria-live="polite" aria-label={`Lapisan ${page + 1} dari ${last + 1}`}>
              {last < 7
                ? Array.from({ length: last + 1 }, (_, n) => <i key={n} className={n === page ? 'current' : ''} />)
                : `${page + 1} / ${last + 1}`}
            </span>
            <button type="button" aria-label="Lapisan sebelumnya" disabled={page === 0} onClick={() => go(-1)}>
              <ArrowUp size={17} />
            </button>
            <button type="button" onClick={() => go(1)}>
              {page === last ? <>Awal galeri <RotateCcw size={16} /></> : <>Lebih dalam <ArrowDown size={17} /></>}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
