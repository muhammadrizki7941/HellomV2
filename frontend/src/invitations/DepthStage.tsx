import { Children, useEffect, useRef, useState, type ReactNode } from 'react';
import './depth.css';

const travelMs = 1650;
export function useChapters(pages: string[], active: boolean, reduced: boolean) {
  const [index, setIndex] = useState(0);
  const [auto, setAuto] = useState(false);
  const current = pages[index];
  const last = pages.length - 1;
  const locked = useRef(0);
  function move(to: number) {
    if (to < 0 || to > last || to === index || performance.now() < locked.current) return;
    locked.current = performance.now() + (reduced ? 0 : travelMs);
    setAuto(false);
    setIndex(to);
  }
  useEffect(() => {
    if (!active) {
      setIndex(0);
      locked.current = 0;
    }
    setAuto(active && !reduced);
  }, [active, reduced]);
  useEffect(() => {
    if (!active || !auto) return;
    if (index >= last || current === 'rsvp') {
      setAuto(false);
      return;
    }
    const id = window.setTimeout(() => setIndex(index + 1), current === 'welcome' ? 6500 : 9700);
    return () => clearTimeout(id);
  }, [auto, active, last, current, index]);
  return { index, auto, setAuto, move };
}

type Props = {
  active: boolean;
  children: ReactNode;
  index: number;
  move: (to: number) => void;
  reduced: boolean;
  pause: () => void;
};

export function DepthStage({ active, children, index, move, reduced, pause }: Props) {
  const [prior, setPrior] = useState(index);
  const last = useRef(index);
  const touch = useRef<number | null>(null);
  const wheel = useRef(0);
  const pages = Children.toArray(children);
  const back = prior > index;
  useEffect(() => {
    const from = last.current;
    last.current = index;
    if (reduced || !active) {
      setPrior(index);
      return;
    }
    setPrior(from);
    const id = setTimeout(() => setPrior(index), travelMs);
    return () => clearTimeout(id);
  }, [index, active, reduced]);

  function canRead(target: EventTarget, delta: number) {
    if (!(target instanceof Element)) return false;
    if (target.closest('input,select,textarea,button,a,summary,dialog')) return true;
    const pane = target.closest('.depth-pane');
    return (
      !!pane && (delta > 0 ? pane.scrollTop + pane.clientHeight < pane.scrollHeight - 2 : pane.scrollTop > 2)
    );
  }
  return (
    <div
      className={'depth-stage' + (back ? ' reversing' : '')}
      inert={!active}
      tabIndex={0}
      aria-label="Adegan undangan"
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          move(index + (e.key === 'ArrowRight' ? 1 : -1));
        }
      }}
      onWheel={(e) => {
        if (e.ctrlKey || Math.abs(e.deltaY) < 5) return;
        pause();
        const now = performance.now();
        const fresh = now - wheel.current > 260;
        wheel.current = now;
        if (fresh && !canRead(e.target, e.deltaY)) move(index + Math.sign(e.deltaY));
      }}
      onTouchStart={(e) => {
        touch.current = e.touches.length === 1 ? e.touches[0].clientX : null;
      }}
      onTouchEnd={(e) => {
        if (touch.current === null || e.changedTouches.length !== 1) return;
        const dx = touch.current - e.changedTouches[0].clientX;
        if (
          Math.abs(dx) > 55 &&
          !(e.target as Element).closest('input,select,textarea,button,a,summary,dialog')
        ) {
          move(index + Math.sign(dx));
        }
        touch.current = null;
      }}
    >
      {pages.map((page, i) => (
        <div
          key={i}
          inert={index !== i}
          hidden={index !== i && prior !== i}
          className={'depth-pane ' + (index === i ? (prior === i ? 'rest' : 'arrive') : 'depart')}
          onScroll={pause}
          onPointerDown={pause}
          onFocus={pause}
        >
          {page}
        </div>
      ))}
      {prior !== index && !reduced && (
        <div className="depth-passage" key={index} aria-hidden="true">
          <i />
          <i />
          <i />
          {Array.from({ length: 16 }, (_, n) => (
            <b
              key={n}
              style={{
                left: ((n * 43) % 94) + 3 + '%',
                top: ((n * 29) % 98) + '%',
                transform: 'translateZ(' + (((n * 53) % 200) - 120) + 'cqw) rotateZ(' + n * 31 + 'deg)',
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
