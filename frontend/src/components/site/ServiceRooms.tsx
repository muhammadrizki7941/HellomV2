import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useLocation, useNavigationType } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpRight } from 'lucide-react';
import { spaceServices } from './spaceServices';
import { clamp, depth, perspective, servicePose, smooth } from './serviceDepth.mjs';
import ServiceObject from './ServiceObject';
import bulb from './lightbulb.webp';
import './rooms.css';

function ServiceLinks({ journey = false }: { journey?: boolean }) {
  return (
    <>
      {spaceServices.map(({ name, title, path, action }) => (
        <Link
          className="hs-choice"
          key={name}
          to={path}
          data-object={name}
          state={journey ? { fromSpace: true } : undefined}
        >
          <span className="hs-object">
            <ServiceObject name={name} />
          </span>
          <span className="hs-label">
            {title}
            <small>
              {action}
              <ArrowUpRight size={14} aria-hidden />
            </small>
          </span>
        </Link>
      ))}
    </>
  );
}

export function RoomDoors() {
  return (
    <nav className="hs-list" aria-label="Layanan Hellom Space">
      <ServiceLinks />
    </nav>
  );
}

type Position = { key: string; y: number; object?: string };
let previous: Position | undefined;
const compact = window.matchMedia(
  '(prefers-reduced-motion: reduce), (max-height: 500px) and (orientation: landscape)',
);
function watchLayout(change: () => void) {
  compact.addEventListener('change', change);
  return () => compact.removeEventListener('change', change);
}

export default function ServiceRooms() {
  const reduced = useSyncExternalStore(watchLayout, () => compact.matches);
  const root = useRef<HTMLElement>(null);
  const location = useLocation();
  const navigation = useNavigationType();
  const [layer, setLayer] = useState(0);
  const scrollToLayer = useRef<(n: number) => void>(() => {});

  useLayoutEffect(() => {
    const track = root.current!;
    const stage = track.querySelector<HTMLElement>('.hs-stage')!;
    const world = track.querySelector<HTMLElement>('.hs-world')!;
    const bulb = track.querySelector<HTMLElement>('.hs-emblem')!;
    const hero = track.querySelector<HTMLElement>('.hs-intro')!;
    const title = track.querySelector<HTMLElement>('.hs-title')!;
    const prompt = track.querySelector<HTMLElement>('.hs-prompt')!;
    const heading = track.querySelector<HTMLElement>('.hs-heading')!;
    const room = track.querySelector<HTMLElement>('.hs-room')!;
    const hub = track.querySelector<HTMLElement>('.hs-hub')!;
    const dock = track.querySelector<HTMLElement>('.hs-dock')!;
    const meter = track.querySelector<HTMLElement>('.hs-meter')!;
    const services = [...track.querySelectorAll<HTMLAnchorElement>('.hs-choice')];
    const controls = services.map((el) => ({
      el,
      label: el.querySelector<HTMLElement>('.hs-label')!,
      action: el.querySelector<HTMLElement>('small')!,
    }));
    let height = 0,
      width = 0,
      step = 0,
      top = 0,
      origin = 0,
      frame = 0,
      last = -1,
      activeLayer = -1;
    let lastY = window.scrollY;
    let selected: string | undefined;
    const progress = () => Math.max(0, Math.min(3, (window.scrollY - top) / step));

    function draw() {
      frame = 0;
      lastY = window.scrollY;
      if (reduced) return;
      const t = progress();
      if (t === last) return;
      last = t;
      const p = clamp(t);
      const scale = 1 / (1 - 0.949 * smooth(p / 0.79));
      const fade = smooth((p - 0.445) / 0.25);
      const shift = smooth(p / 0.77);
      if (Math.round(t) !== activeLayer) {
        activeLayer = Math.round(t);
        setLayer(activeLayer);
      }
      room.style.transform =
        'scale(' +
        (1 + p * depth * 0.51 + Math.max(0, t - 1) * 0.21) +
        ') rotate(' +
        (-p * depth * 4 - t * 2) +
        'deg)';
      room.style.opacity = String(1 - 0.45 * smooth(p));
      bulb.style.transform =
        'translate3d(0,' +
        (height * 0.48 - origin) * shift +
        'px,0) rotate(' +
        -12 * shift +
        'deg) scale(' +
        scale +
        ')';
      bulb.style.opacity = String(1 - fade);
      title.style.transform = 'translate3d(0,' + 225 * p * depth + '%, ' + 351 * p * depth + 'px)';
      title.style.opacity = String(1 - smooth((p - 0.025) / 0.34));
      prompt.style.opacity = String(1 - smooth(p / 0.22));
      prompt.inert = p > 0.21;
      hero.style.visibility = p > 0.77 ? 'hidden' : 'visible';
      hub.style.opacity = String(smooth((p - 0.44) / 0.28));
      hub.style.visibility = p < 0.34 ? 'hidden' : 'visible';
      hub.inert = p < 0.73;
      heading.style.opacity = String(smooth((p - 0.59) / 0.29));
      dock.style.visibility = p < 0.84 ? 'hidden' : 'visible';
      meter.style.transform = 'scaleX(' + t / 3 + ')';
      if (p < 0.32) return;
      controls.forEach(({ el, label, action }, i) => {
        const pose = servicePose(i, t, width, height);
        el.inert = !pose.selectable;
        el.style.visibility = pose.opacity < 0.035 ? 'hidden' : 'visible';
        el.style.opacity = String(pose.opacity);
        el.style.zIndex = String(Math.round(pose.size * 100));
        el.style.transform =
          'translate3d(' + pose.x + 'px,' + pose.y + 'px,' + pose.z + 'px) rotateY(' + pose.yaw + 'deg)';
        label.style.opacity = String(pose.label);
        label.style.transform = 'scale(' + pose.fontScale + ')';
        action.style.opacity = String(pose.action);
      });
    }
    function onScroll() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function measure() {
      height = stage.clientHeight;
      width = world.clientWidth;
      top = track.getBoundingClientRect().top + window.scrollY;
      step = (track.offsetHeight - height) / 3;
      origin = bulb.offsetTop + bulb.offsetHeight * 0.33;
      last = -1;
      draw();
    }
    function jump(n: number) {
      window.scrollTo({
        top: reduced ? hub.getBoundingClientRect().top + window.scrollY - 72 : top + step * n,
        behavior: reduced ? 'instant' : 'smooth',
      });
    }
    scrollToLayer.current = jump;
    function anchor(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey ||
        event.button !== 0
      )
        return;
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      if (link?.getAttribute('href') === '#layanan') {
        event.preventDefault();
        jump(1);
      }
      if (link && track.contains(link)) selected = link.dataset.object;
    }
    measure();
    if (navigation === 'POP' && previous?.key === location.key) {
      window.scrollTo({ top: previous.y, behavior: 'instant' });
      draw();
      services.find((el) => el.dataset.object === previous?.object)?.focus({ preventScroll: true });
    } else {
      const target = reduced ? hub.offsetTop + top - 72 : top + step;
      window.scrollTo({ top: location.hash === '#layanan' ? target : 0, behavior: 'instant' });
      draw();
    }
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    observer.observe(world);
    document.addEventListener('click', anchor, true);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      previous = { key: location.key, y: lastY, object: selected };
      observer.disconnect();
      cancelAnimationFrame(frame);
      document.removeEventListener('click', anchor, true);
      window.removeEventListener('scroll', onScroll);
    };
  }, [location.key, location.hash, navigation, reduced]);

  return (
    <section className="hs-journey" ref={root} aria-labelledby="hs-title" key={reduced ? 'still' : 'motion'}>
      <div className="hs-stage">
        <div className="hs-room" aria-hidden>
          <i />
          <i />
          <i />
          <i />
          {Array.from({ length: 26 }, (_, i) => (
            <b
              key={i}
              style={{
                left: (i % 2 ? 74 + ((i * 17) % 24) : 3 + ((i * 49) % 25)) + '%',
                top: 8 + ((i * 23) % 80) + '%',
                opacity: 0.12 + (i % 4) * 0.1,
              }}
            />
          ))}
        </div>
        <div className="hs-intro">
          <div className="hs-emblem" aria-hidden>
            <img src={bulb} alt="" width="620" height="824" fetchPriority="high" />
          </div>
          <div className="hs-title">
            <h1 id="hs-title">
              Hellom <span>Space</span>
            </h1>
            <p>Satu Ruang Untuk Semua Kebutuhanmu</p>
          </div>
          <a className="hs-prompt" href="#layanan">
            Gulir untuk masuk
            <ArrowDown aria-hidden />
          </a>
        </div>
        <div className="hs-hub" id="layanan">
          <div className="hs-floor" aria-hidden />
          <h2 className="hs-heading">
            Pilih <span>layanan</span>
          </h2>
          <nav
            className={reduced ? 'hs-world hs-list' : 'hs-world'}
            aria-label="Layanan Hellom Space"
            style={{ perspective: reduced ? 'none' : perspective + 'px' }}
          >
            <ServiceLinks journey />
          </nav>
        </div>
        <div className="hs-dock">
          <span className="hs-dots" aria-hidden>
            {[1, 2, 3].map((n) => (
              <i key={n} className={n === layer ? 'on' : ''} />
            ))}
          </span>
          <button
            type="button"
            aria-label="Mundur satu lapisan"
            onClick={() => scrollToLayer.current(Math.max(0, layer - 1))}
          >
            <ArrowUp />
          </button>
          <button type="button" onClick={() => scrollToLayer.current(layer === 3 ? 1 : layer + 1)}>
            {layer === 3 ? (
              <>
                Awal layanan <ArrowUp />
              </>
            ) : (
              <>
                Lebih dalam <ArrowDown />
              </>
            )}
          </button>
        </div>
        <div className="hs-meter" aria-hidden />
      </div>
    </section>
  );
}
