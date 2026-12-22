import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, ChevronLeft } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import { COMPANY_INFO, formatCompanyAddress } from '@/lib/companyInfo';
import SpaceLogo from './SpaceLogo';
import './rooms.css';

const rooms = [
  {
    title: 'Aplikasi & Website', subtitle: 'Jasa pengembangan', color: '#69f4ff', category: 'Teknologi',
    copy: 'Dari kasir digital sampai website bisnis, pilih alat yang sesuai dengan cara kerjamu.',
    action: 'Lihat Aplikasi', link: '/aplikasi', secondary: 'Konsultasi', more: '/kontak',
    x: 6,
    outline: 'M5 138L47 127 47 125 81 116 93 28 210 48 198 140 200 141 199 146 130 173 5 143Z',
  },
  {
    title: 'Wedding Content', subtitle: 'Creator (WCC)', color: '#ff8dae', category: 'Dokumentasi',
    copy: 'Simpan cerita hari pernikahanmu dalam video pendek, dari persiapan hingga pesta.',
    action: 'Lihat Galeri', link: '/layanan/wcc', secondary: 'Portofolio', more: '/portofolio',
    x: 284,
    outline: 'M316 63Q313 51 322 49L334 45V41L362 36Q360 26 365 24L407 16Q412 15 429 19L432 26Q458 29 462 43C508 40 511 131 459 139Q443 141 426 131L411 128 389 134Q387 142 367 147Q361 148 355 146L329 136Q323 134 323 125Z',
  },
  {
    title: 'Undangan Digital', subtitle: 'Katalog tema', color: '#c899ff', category: 'Pernikahan',
    copy: 'Pilih tema yang cocok untuk kisah kalian. Bagikan tanggal, lokasi, dan detail acara dalam satu tautan.',
    action: 'Lihat Tema', link: '/undangan', secondary: 'Produk Digital', more: '/produk',
    x: 564,
    outline: 'M598 136L615 35 690 46Q683 30 694 17C674 3 657 21 673 43L662 41C648 13 674 -8 699 14C730 -2 747 36 725 51L712 49C738 40 724 8 703 21Q710 37 699 48L775 63 756 165Z M697 26Q692 32 695 42Q700 36 697 26Z',
  },
  {
    title: 'Rental PS3', subtitle: 'Sewa & main', color: '#ffc625', category: 'Hiburan',
    copy: 'Ajak temanmu main bareng di Hellomspace.', action: 'Cek Jadwal', link: '/layanan/rental-ps',
    secondary: 'Lihat Lokasi', more: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(formatCompanyAddress()),
    x: 834,
    outline: 'M863 67Q863 36 889 31Q889 20 897 21L922 26Q929 27 928 42L1012 61Q1012 50 1020 50L1049 57Q1057 60 1056 73C1073 91 1071 115 1054 126C1046 170 1011 190 994 139Q963 150 957 108L947 105C946 131 909 132 901 109C862 145 831 123 863 67Z',
  },
];

type Room = typeof rooms[number];
type Selection = { room: Room; bounds: DOMRect };
const accent = (room: Room) => ({ '--accent': room.color }) as CSSProperties;
const numberOf = (room: Room) => String(rooms.indexOf(room) + 1).padStart(2, '0');

// Each silhouette uses the original video frame's coordinates, relative to the cropped strip.
function RoomObject({ room, className='room-object' }: { room: Room; className?:string }) {
  const id = useId();
  return (
    <svg aria-hidden className={className} viewBox={room.x + ' 0 242 182'}>
      <defs><clipPath id={id}><path d={room.outline} clipRule="evenodd" /></clipPath></defs>
      <image href="/images/rooms/objects.webp" width="1080" height="182" clipPath={'url(#' + id + ')'} />
    </svg>
  );
}

export function RentalControllerArt() {
  return <RoomObject room={rooms[3]} className="ps-controller"/>;
}

export function ServiceArtwork({ service }: { service: 'business' | 'wcc' | 'invitation' | 'rental' }) {
  return <RoomObject room={rooms[{ business: 0, wcc: 1, invitation: 2, rental: 3 }[service]]} className="member-art" />;
}

function ServiceRoom({ selection, dismiss }: { selection: Selection; dismiss: () => void }) {
  const { room, bounds } = selection;
  const dialog = useRef<HTMLDialogElement>(null);
  const reduced = useReducedMotion();
  const closing = useRef(false);
  const navigate = useNavigate();
  const isRental = room.title === 'Rental PS3';
  const message = 'Halo Hellomspace, saya ingin ' + room.action.toLowerCase() + ' untuk ' + room.title + '.';
  const whatsapp = 'https://wa.me/' + COMPANY_INFO.whatsapp.replace(/\D/g, '') + '?text=' + encodeURIComponent(message);
  const origin = {
    ...accent(room),
    '--x': bounds.left + bounds.width / 2 - window.innerWidth / 2 + 'px',
    '--y': bounds.top + bounds.height / 2 - window.innerHeight / 2 + 'px',
    '--w': bounds.width / window.innerWidth,
    '--h': bounds.height / window.innerHeight,
  } as CSSProperties;

  useLayoutEffect(() => {
    const panel = dialog.current!;
    panel.showModal();
    return () => panel.close();
  }, []);

  function back() {
    if (closing.current) return;
    closing.current = true;
    const animations = dialog.current?.getAnimations({ subtree: true }) ?? [];
    if (reduced || !animations.length) return dismiss();
    for (const animation of animations) {
      animation.playbackRate = -1.55;
      animation.play();
    }
    void Promise.allSettled(animations.map(animation => animation.finished)).then(dismiss);
  }

  return (
    <dialog ref={dialog} className="room-dialog" aria-labelledby="room-title" style={origin}
      data-lenis-prevent="" onCancel={event => { event.preventDefault(); back(); }}>
      <div className="room-portal" onAnimationEnd={event => {
        if (event.animationName === 'room-enter' && !closing.current && (isRental || room.link === '/layanan/wcc' || room.link === '/undangan')) {
          navigate(room.link);
        }
      }}>
        <div className="room-perspective">
          <div className="room-flight">
            {Array.from({ length: 11 }, (_, i) => (
              <div key={i} aria-hidden className="room-gate" style={{ transform: 'translateZ(-' + i * 190 + 'px)' }} />
            ))}
            <div className={'room-interior' + (isRental ? ' room-lounge' : '')}>
              {!isRental && <div className="room-exhibit"><RoomObject room={room} /></div>}
            </div>
          </div>
        </div>
        <div className="room-content">
          <div className="room-header">
            <SpaceLogo />
            <button type="button" onClick={back}><ChevronLeft size={18} /> Semua Layanan</button>
          </div>
          <div className="room-details">
            <p>{numberOf(room)} &nbsp; / &nbsp; {room.category}</p>
            <h2 id="room-title">{room.title.split(' ')[0]} <span>{room.title.slice(room.title.indexOf(' ') + 1)}.</span></h2>
            <div>{room.copy}</div>
            {isRental && <div>Abung Semuli, Lampung Utara</div>}
            <nav aria-label={'Pilihan ' + room.title}>
              {room.link ? <Link to={room.link}>{room.action}<ArrowRight /></Link> :
                <a href={whatsapp} target="_blank" rel="noreferrer">{room.action}<ArrowRight /></a>}
              {isRental ? <a href={room.more} target="_blank" rel="noreferrer">{room.secondary}<ArrowUpRight size={16} /></a> :
                <Link to={room.more}>{room.secondary}<ArrowUpRight size={16} /></Link>}
            </nav>
          </div>
        </div>
      </div>
    </dialog>
  );
}

function tilt(event: PointerEvent<HTMLButtonElement>) {
  if (event.pointerType === 'touch') return;
  const card = event.currentTarget;
  const rect = card.getBoundingClientRect();
  card.style.setProperty('--rx', (0.5 - (event.clientY - rect.top) / rect.height) * 11 + 'deg');
  card.style.setProperty('--ry', ((event.clientX - rect.left) / rect.width - 0.5) * 16 + 'deg');
}

export function RoomDoors() {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const [selection, select] = useState<Selection | null>(null);
  return (
    <>
      <div className="room-doors">
        {rooms.map(room => (
          <button key={room.title} className="room-door" type="button" style={accent(room)}
            aria-haspopup="dialog" onPointerMove={tilt}
            onPointerLeave={event => {
              event.currentTarget.style.removeProperty('--rx');
              event.currentTarget.style.removeProperty('--ry');
            }}
            onClick={event => {
              if (reduced && (room.link.startsWith('/layanan/') || room.link === '/undangan')) navigate(room.link);
              else select({ room, bounds: event.currentTarget.getBoundingClientRect() });
            }}>
            <span className="room-glass">
              <span className="room-number">{numberOf(room)}</span>
              <RoomObject room={room} />
              <span className="room-label">{room.title}</span>
              <span className="room-caption">{room.subtitle}</span>
              <span className="room-arrow"><ArrowUpRight /></span>
            </span>
          </button>
        ))}
      </div>
      {selection && <ServiceRoom selection={selection} dismiss={() => select(null)} />}
    </>
  );
}

export default function ServiceRooms() {
  return (
    <section className="room-lobby" aria-labelledby="lobby-title">
      <div className="room-floor" aria-hidden>
        {Array.from({ length: 30 }, (_, i) => (
          <i key={i} style={{ top: 100 * (i / 30) ** 2.8 + '%' }} />
        ))}
      </div>
      <div className="room-intro">
        <h1 id="lobby-title">Satu ruang. <span>Banyak kemungkinan.</span></h1>
        <p>Pilih layanan untuk masuk ke ruangnya.</p>
      </div>
      <RoomDoors />
      <div className="room-location">
        <span>Abung Semuli, Lampung Utara</span><span>Your Creative Business Partner</span>
      </div>
    </section>
  );
}
