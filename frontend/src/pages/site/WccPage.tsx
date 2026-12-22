import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowUpRight, Check, ChevronDown, ChevronUp, Copy, Film as FilmIcon, Play, X } from 'lucide-react';
import { usePageMeta } from '@/components/site/PageHero';
import { COMPANY_INFO } from '@/lib/companyInfo';
import { galleryPath, getFilms, mediaUrl, workPath, type Film } from '@/services/api/wcc';
import WccDepth from './WccDepth';
import './wcc.css';

const saveData = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
const enquiry = (film?: Film) => {
  const message = 'Halo Hellomspace, saya ingin tanya paket Wedding Content' +
    (film ? ' dengan gaya seperti “' + film.title + '” ' + new URL(workPath(film.slug), window.location.href).href : '.');
  return 'https://wa.me/' + COMPANY_INFO.whatsapp.replace(/\D/g, '') + '?text=' + encodeURIComponent(message);
};

function Player({ film, close, move, first, last }: {
  film: Film; close: () => void; move: (step: number) => void; first: boolean; last: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const touch = useRef(0);
  const [lite, setLite] = useState(Boolean(saveData()));
  const [copy, setCopy] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const pause = () => { if (document.hidden) el.querySelector('video')?.pause(); };
    document.addEventListener('visibilitychange', pause);
    return () => { document.removeEventListener('visibilitychange', pause); el.close(); };
  }, []);
  async function share() {
    try {
      await navigator.clipboard.writeText(new URL(workPath(film.slug), window.location.href).href);
      setCopy('Tersalin');
    } catch { setCopy('Salin alamat di browser'); }
  }
  return (
    <dialog ref={dialog} className="wcc-player" aria-label={film.title} data-lenis-prevent=""
      onCancel={e => { e.preventDefault(); close(); }}
      onKeyDown={e => {
        if (e.target instanceof HTMLVideoElement) return;
        if (e.key === 'ArrowDown') move(1);
        if (e.key === 'ArrowUp') move(-1);
      }}
      onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div className="wcc-screen" onTouchStart={e => { touch.current = e.touches[0].clientY; }}
        onTouchEnd={e => {
          const delta = touch.current - e.changedTouches[0].clientY;
          if (Math.abs(delta) > 65) move(delta > 0 ? 1 : -1);
        }}>
        <button className="wcc-close" onClick={close} aria-label="Tutup video"><X /></button>
        {failed ? <p role="alert">Video tidak dapat diputar. <button onClick={() => setFailed(false)}>Coba lagi</button></p> :
          <video key={String(lite)} controls playsInline autoPlay preload="metadata" poster={mediaUrl(film.media.poster)}
            src={mediaUrl(lite && film.media.lite ? film.media.lite : film.media.play)} onError={() => setFailed(true)} />}
        <div className="wcc-switch">
          <button aria-label="Video sebelumnya" disabled={first} onClick={() => move(-1)}><ChevronUp /></button>
          <button aria-label="Video berikutnya" disabled={last} onClick={() => move(1)}><ChevronDown /></button>
        </div>
      </div>
      <div className="wcc-info">
        <small>{film.collection}{film.is_demo && ' · DEMO'}</small>
        <h2>{film.title}</h2>
        {film.description && <p>{film.description}</p>}
        <nav>
          {film.media.lite && <button aria-pressed={lite} onClick={() => { setLite(!lite); setFailed(false); }}>{lite ? 'Hemat data aktif' : 'Hemat data'}</button>}
          <button onClick={share}>{copy ? <Check size={16} /> : <Copy size={16} />}{copy || 'Salin tautan'}</button>
          <a className="wcc-cta" target="_blank" rel="noreferrer" href={enquiry(film)}>Tanya paket <ArrowUpRight size={17} /></a>
        </nav>
      </div>
    </dialog>
  );
}

function Poster({ film, index, playing }: { film: Film; index: number; playing: boolean }) {
  const [hover, setHover] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!hover) return;
    const reset = () => setHover(false);
    document.addEventListener('visibilitychange', reset);
    window.addEventListener('scroll', reset, { once: true, passive: true });
    return () => {
      document.removeEventListener('visibilitychange', reset);
      window.removeEventListener('scroll', reset);
    };
  }, [hover]);
  const seconds = Math.round(film.duration_ms / 1000);
  return (
    <Link className={film.is_featured ? 'wcc-tile is-featured' : 'wcc-tile'} to={workPath(film.slug)} state={{ fromGallery: true }} aria-label={'Putar ' + film.title}
      onPointerEnter={e => { if (e.pointerType === 'mouse' && !saveData() && !matchMedia('(prefers-reduced-motion: reduce)').matches) setHover(true); }}
      onPointerLeave={() => setHover(false)} onClick={() => setHover(false)}>
      {film.media.poster && !failed && <img alt="" src={mediaUrl(film.media.poster)} loading={index < 4 ? 'eager' : 'lazy'} onError={() => setFailed(true)} />}
      {hover && !playing && film.media.preview && <video src={mediaUrl(film.media.preview)} muted autoPlay playsInline loop onError={() => setHover(false)} />}
      <span className="wcc-play"><Play aria-hidden fill="currentColor" strokeWidth={0} /></span>
      <span className="wcc-length">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>
      {film.is_demo && <span className="wcc-sample">DEMO</span>}
      <span className="wcc-caption"><small>{film.collection}</small><strong>{film.title}</strong></span>
    </Link>
  );
}

export default function WccPage() {
  const { slug } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [collection, setCollection] = useState('');
  const [collections, setCollections] = useState<string[]>([]);
  const [items, setItems] = useState<Film[]>([]);
  const [cursor, setCursor] = useState('');
  const [next, setNext] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [missing, setMissing] = useState('');
  const more = useRef<HTMLButtonElement>(null);
  const index = items.findIndex(item => item.slug === slug);
  const active = items[index];
  const initialSlug = useRef(slug || '');
  const lookup = initialSlug.current;
  usePageMeta(active?.title || 'Wedding Content Creator', 'Galeri video pernikahan Hellomspace di Lampung.', slug ? workPath(slug) : galleryPath);

  useEffect(() => {
    if (!('BroadcastChannel' in window)) return;
    const channel = new BroadcastChannel('hellom-wcc');
    channel.onmessage = () => {
      initialSlug.current = slug || '';
      setCollection('');
      setNext(null);
      setCursor('');
      setRetry(value => value + 1);
    };
    return () => channel.close();
  }, [slug]);

  useEffect(() => {
    let live = true;
    setBusy(true);
    setError(false);
    getFilms(collection, cursor, cursor || collection ? '' : lookup).then(result => {
      if (!live) return;
      setCollections(result.collections);
      setNext(result.next);
      if (!cursor) setMissing(lookup && !result.work ? lookup : '');
      setItems(previous => {
        const list = cursor ? [...previous, ...result.items] : result.items;
        if (result.work && !list.some(item => item.slug === result.work!.slug)) list.unshift(result.work);
        return Array.from(new Map(list.map(item => [item.slug, item])).values());
      });
    }).catch(() => { if (live) setError(true); }).finally(() => { if (live) setBusy(false); });
    return () => { live = false; };
  }, [collection, cursor, retry, lookup]);

  useEffect(() => {
    if (busy || error || !next || !more.current) return;
    if (active && index >= items.length - 2) { setCursor(next); return; }
    if (active || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) setCursor(next);
    }, {rootMargin:'110% 0px'});
    observer.observe(more.current);
    return () => observer.disconnect();
  }, [busy, error, next, active, index, items.length]);

  const close = () => {
    initialSlug.current = '';
    if (location.state?.fromGallery) navigate(-1);
    else navigate(galleryPath, {replace:true});
  };
  const move = (delta: number) => {
    const target = items[index + delta];
    if (target) navigate(workPath(target.slug), {replace:true, state:location.state});
  };
  const intro = (
    <div className="wcc-intro">
      <h1>Hellom <span>WCC</span></h1>
      <p>Wedding Content Creator · Lampung</p>
      {(collections.length > 0 || items.length > 0) && (
        <div className="wcc-tools">
          {collections.length > 0 && (
            <label className="wcc-filter">
              <select aria-label="Koleksi" value={collection} onChange={event => {
                initialSlug.current = '';
                setCursor(''); setNext(null); setBusy(true); setItems([]); setCollection(event.target.value);
                window.scrollTo({ top: 0, behavior: 'instant' });
              }}>
                <option value="">Semua karya</option>
                {collections.map(value => <option key={value} value={value}>{value}</option>)}
              </select>
              <ChevronDown aria-hidden size={16} />
            </label>
          )}
          <a className="wcc-cta" target="_blank" rel="noreferrer" href={enquiry()}>Tanya paket <ArrowUpRight size={16} /></a>
        </div>
      )}
      {slug && missing === slug && <p role="status">Karya ini tidak tersedia. <Link to={galleryPath} replace>Kembali ke galeri</Link></p>}
      {items.some(item => item.is_demo) && <p className="wcc-demo">Klip DEMO memakai ilustrasi AI untuk pratinjau lokal.</p>}
    </div>
  );
  const feedback = (
    <div className="wcc-feedback" aria-live="polite">
      {busy ? 'Memuat karya…' : error ? <button onClick={() => setRetry(n => n+1)}>Galeri belum termuat. Coba lagi</button>
        : next ? <button ref={more} onClick={() => setCursor(next)}>Muat lagi</button> : null}
    </div>
  );
  return (
    <div className="wcc">
      {items.length ? (
        <>
          <WccDepth films={items} intro={intro}>
            {(film, i) => <Poster key={film.slug} film={film} index={i} playing={!!active} />}
          </WccDepth>
          {feedback}
        </>
      ) : (
        <div className="wcc-wait">
          {intro}
          {busy || error ? feedback : (
            <div className="wcc-empty">
              <FilmIcon aria-hidden size={44} strokeWidth={1.3} />
              <h2>{collection ? 'Koleksi ini masih kosong' : 'Galeri sedang disiapkan'}</h2>
              <p>Ingin melihat contoh video pernikahan atau menanyakan tanggal yang tersedia?</p>
              <a className="wcc-cta" target="_blank" rel="noreferrer" href={enquiry()}>Hubungi Hellom WCC <ArrowUpRight size={17} /></a>
            </div>
          )}
        </div>
      )}
      {active && <Player key={active.slug} film={active} close={close} move={move} first={index === 0} last={index === items.length - 1} />}
    </div>
  );
}
