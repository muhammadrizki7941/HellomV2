import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, MailOpen, Music2, Pause, Play, VolumeX, X } from 'lucide-react';
import {
  catalog,
  eventRequest,
  errorText,
  media,
  sample,
  themePath,
  type Fields,
  type Invite,
  type Theme,
} from './api';
import './event.css';
import { Procession } from './Procession';
import { SkyJourney, SkyCover, hasSkyMotion, skyExample } from './SkyJourney';
import { FilmCover, hasFilm } from './InvitationFilms';
import { Attire, LetterCover, LetterJourney } from './LetterJourney';

const covers = { sky: 'arch', heritage: 'joglo', meadow: 'garden', palace: 'couple', seal: 'rose' };
const scenes: Record<string, string[]> = {
  sky: ['arch', 'island'],
  heritage: ['joglo', 'wayang'],
  meadow: ['garden', 'picnic'],
  palace: ['hall', 'couple'],
  seal: ['rose', 'rose'],
};
const calendar = (s?: string) =>
  s
    ? new Date(s + 'T12:00:00').toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : 'Tanggal menyusul';
const first = (s?: string) => s?.trim().split(' ')[0] || '…';
export function Plate({ theme, art, image }: { theme: Theme; art?: string; image?: string }) {
  return (
    <div
      className={'iv-art iv-' + (art || covers[theme.design])}
      aria-hidden="true"
      style={
        image
          ? {
              backgroundImage: 'url("' + media(image) + '")',
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }
          : undefined
      }
    />
  );
}
export function Front({ theme, fields = sample, cover }: { theme: Theme; fields?: Fields; cover?: string }) {
  if (hasSkyMotion(theme)) return <SkyCover fields={fields} image={cover || theme.cover_url} />;
  if (hasFilm(theme)) return <FilmCover theme={theme} fields={fields} image={cover || theme.cover_url} />;
  if (theme.design === 'palace' || theme.design === 'seal')
    return <LetterCover f={fields} image={cover || theme.cover_url} palace={theme.design === 'palace'} />;
  const bride = first(fields.bride);
  const groom = first(fields.groom);
  const long = Math.max(bride.length, groom.length) > 9;
  return (
    <div
      className={'iv-front iv-theme-' + theme.design + ' iv-font-' + theme.font}
      style={{ '--dye': theme.color } as CSSProperties}
    >
      <Plate theme={theme} image={cover || theme.cover_url} />
      <div className="iv-title">
        <small>THE WEDDING OF</small>
        <strong style={long ? { fontSize: '5.7cqw', flexWrap: 'wrap' } : undefined}>
          {bride}
          <i>&amp;</i>
          {groom}
        </strong>
        <span>{fields.date?.split('-').reverse().join(' . ')}</span>
      </div>
    </div>
  );
}

function Countdown({ f }: { f: Fields }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const end = Date.parse(
    f.date + 'T' + (f.time || '00:00') + '+0' + (f.zone === 'WITA' ? 8 : f.zone === 'WIT' ? 9 : 7) + ':00',
  );
  const seconds = Math.floor((end - now) / 1000);
  if (!seconds || seconds < 0) return null;
  return (
    <div className="iv-count">
      {[
        Math.floor(seconds / 86400),
        Math.floor(seconds / 3600) % 24,
        Math.floor(seconds / 60) % 60,
        seconds % 60,
      ].map((v, i) => (
        <span key={i}>
          <b>{String(v).padStart(2, '0')}</b>
          {['Hari', 'Jam', 'Menit', 'Detik'][i]}
        </span>
      ))}
    </div>
  );
}

function Response({ invite, slug, token }: { invite: Invite; slug?: string; token: string }) {
  const [notice, setNotice] = useState('');
  const [working, setWorking] = useState(false);
  async function respond(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    e.stopPropagation();
    if (!slug) {
      setNotice('Pratinjau saja. Jawaban tidak disimpan.');
      return;
    }
    setWorking(true);
    try {
      await eventRequest(slug, token, Object.fromEntries(new FormData(e.currentTarget)));
      setNotice('Terima kasih. Jawabanmu sudah diterima.');
    } catch (e) {
      setNotice(errorText(e));
    } finally {
      setWorking(false);
    }
  }
  return (
    <>
      <h2>RSVP</h2>
      {invite.rsvp ? (
        <form onSubmit={respond}>
          <input
            required
            name="name"
            aria-label="Nama tamu"
            placeholder="Nama"
            defaultValue={invite.guest}
            readOnly={!!invite.guest}
            maxLength={100}
          />
          <select name="attendance" aria-label="Kehadiran">
            <option value="yes">Hadir</option>
            <option value="no">Berhalangan</option>
            <option value="maybe">Belum pasti</option>
          </select>
          <label>
            Jumlah orang, termasuk kamu
            <input type="number" name="people" defaultValue={1} min={1} max={8} required />
          </label>
          <textarea name="message" placeholder="Ucapan dan doa" aria-label="Ucapan" maxLength={600} />
          <button className="iv-action" disabled={working}>
            Kirim jawaban
          </button>
          <p role="status">{notice}</p>
        </form>
      ) : (
        <p>Konfirmasi kehadiran telah ditutup.</p>
      )}
      {invite.wishes?.map((w, i) => (
        <blockquote key={i}>
          {w.message}
          <br />— {w.name}
        </blockquote>
      ))}
    </>
  );
}

export function Experience({
  invite,
  slug,
  token = '',
  onClose,
  demo = false,
}: {
  invite: Invite;
  slug?: string;
  token?: string;
  onClose?: () => void;
  demo?: boolean;
}) {
  const { theme: t, fields: f, urls } = invite;
  const design = t.design;
  const track = f.music ? media(urls[f.music]) : demo ? '/images/undangan/piano.m4a' : undefined;
  const [opened, setOpened] = useState(false);
  const [index, setIndex] = useState(0);
  const [auto, setAuto] = useState(false);
  const [music, setMusic] = useState(false);
  const player = useRef<HTMLAudioElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [failedVideo, setFailedVideo] = useState(false);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const blocks = [
    'welcome',
    ...t.sections.split(',').flatMap((x) => {
      if (x === 'events' && f.time2 && design === 'sky') return ['events', 'reception'];
      if (
        (x === 'gallery' && !f.photos?.length) ||
        (x === 'story' && !f.story) ||
        (x === 'gift' && !f.gift && !f.bank) ||
        (x === 'quote' && !f.quote)
      )
        return [];
      return [x];
    }),
    'closing',
  ];
  const current = blocks[index];
  const move = (n: number) => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: n * el.clientHeight, behavior: reduced ? 'instant' : 'smooth' });
  };
  useEffect(() => {
    if (!auto || !opened) return;
    if (index >= blocks.length - 1 || current === 'rsvp') {
      setAuto(false);
      return;
    }
    const next = window.setTimeout(
      () => {
        const el = scroller.current;
        if (el) el.scrollTo({ top: (index + 1) * el.clientHeight, behavior: 'smooth' });
      },
      current === 'welcome' ? 6500 : 8500,
    );
    return () => clearTimeout(next);
  }, [auto, opened, index, blocks.length, current]);
  function toggleMusic() {
    const a = player.current;
    if (!a) return;
    if (a.paused) void a.play().catch(() => setMusic(false));
    else a.pause();
  }
  const art = (b: string, i: number) => {
    if (b === 'welcome' || b === 'closing') return covers[design];
    if (design === 'palace') return b === 'story' ? 'couple' : 'hall';
    if (design === 'sky') return b === 'quote' ? 'arch' : 'island';
    if (design === 'meadow') return b === 'couple' || b === 'events' ? 'picnic' : 'garden';
    return scenes[design][i % 2];
  };
  function ceremony(second = false) {
    const place = second ? f.venue2 || f.venue : f.venue;
    const map = second ? f.map2 : f.map;
    return (
      <div className="iv-date">
        <h2>{second ? 'Resepsi' : 'Akad Nikah'}</h2>
        <p>{calendar(second ? f.date2 || f.date : f.date)}</p>
        <b>
          {second ? f.time2 : f.time} {f.zone}
        </b>
        <p>{place}</p>
        {place && (
          <a
            className="iv-action"
            target="_blank"
            rel="noreferrer"
            href={map || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(place)}
          >
            Lihat lokasi ↗
          </a>
        )}
      </div>
    );
  }
  function content(b: string) {
    return (
      <div className="iv-content">
        {b === 'quote' && (
          <>
            <span className="iv-flourish">❦</span>
            <p>{f.quote}</p>
          </>
        )}
        {b === 'couple' && (
          <>
            {f.portrait && <img className="iv-portrait" src={media(urls[f.portrait])} alt="Foto pasangan" />}
            <h2>{f.bride}</h2>
            {f.brideParents && <p>Putri dari {f.brideParents}</p>}
            <span className="iv-flourish">&amp;</span>
            <h2>{f.groom}</h2>
            {f.groomParents && <p>Putra dari {f.groomParents}</p>}
          </>
        )}
        {b === 'events' && (
          <>
            <Countdown f={f} />
            {ceremony()}
            {f.time2 && design !== 'sky' && ceremony(true)}
            {f.dress && (design === 'seal' ? <Attire dress={f.dress} /> : <p>Busana · {f.dress}</p>)}
          </>
        )}
        {b === 'reception' && ceremony(true)}
        {b === 'story' && (
          <>
            <h2>Cerita Kami</h2>
            {f.story?.split(/\n\s*\n/).map((line, j) => (
              <p key={j}>{line}</p>
            ))}
          </>
        )}
        {b === 'gallery' && (
          <>
            <h2>Galeri</h2>
            <div className="iv-gallery">
              {f.photos?.map((k) => (
                <a key={k} href={media(urls[k])} target="_blank" rel="noreferrer">
                  <img alt="Galeri pasangan" loading="lazy" src={media(urls[k])} />
                </a>
              ))}
            </div>
          </>
        )}
        {b === 'gift' && (
          <>
            <h2>Hadiah</h2>
            <p>{f.gift}</p>
            {f.bank && (
              <>
                <p>
                  {f.bank}
                  <br />
                  {f.accountName}
                </p>
                <button
                  className="iv-action"
                  onClick={() => navigator.clipboard?.writeText(f.bank!).then(() => setCopied(true))}
                >
                  {copied ? 'Tersalin' : 'Salin rekening'}
                </button>
              </>
            )}
          </>
        )}
        {b === 'rsvp' && <Response invite={invite} slug={slug} token={token} />}
        {b === 'closing' && (
          <>
            <p>Terima kasih atas kehadiran dan doa restu Anda.</p>
            <h2>
              {first(f.bride)} &amp; {first(f.groom)}
            </h2>
            <button className="iv-action" onClick={() => move(0)}>
              Kembali ke awal
            </button>
          </>
        )}
      </div>
    );
  }
  const cover = t.cover ? urls[t.cover] : f.portrait && design === 'palace' ? urls[f.portrait] : undefined;
  if (design === 'palace' || design === 'seal')
    return (
      <LetterJourney
        invite={invite}
        close={onClose}
        track={track}
        reduced={reduced}
        cover={cover || t.cover_url}
        sections={blocks.slice(1, -1)}
        content={content}
      />
    );
  if ((hasSkyMotion(t) || hasFilm(t)) && !failedVideo) {
    return (
      <SkyJourney
        invite={invite}
        demo={demo}
        close={onClose}
        onError={() => setFailedVideo(true)}
        reduced={reduced}
        sections={blocks.slice(1, -1)}
        content={content}
      />
    );
  }
  return (
    <div
      className={'iv-experience iv-theme-' + design + ' iv-font-' + t.font + (opened ? ' iv-open' : '')}
      style={{ '--dye': t.color } as CSSProperties}
      data-lenis-prevent=""
    >
      {track && (
        <audio
          ref={player}
          loop
          src={track}
          preload="none"
          onPlay={() => setMusic(true)}
          onPause={() => setMusic(false)}
        />
      )}
      {onClose && (
        <button className="iv-exit" onClick={onClose} aria-label="Tutup pratinjau">
          <X size={18} />
        </button>
      )}
      <div className="iv-world" aria-hidden="true">
        <Plate theme={t} image={cover} />
      </div>
      <div className="iv-phone">
        <div
          className="iv-book"
          ref={scroller}
          inert={!opened}
          tabIndex={0}
          onWheel={() => setAuto(false)}
          onTouchStart={() => setAuto(false)}
          onScroll={(e) => {
            const el = e.currentTarget;
            setIndex(Math.round(el.scrollTop / el.clientHeight));
          }}
        >
          {blocks.map((b, i) => (
            <section key={b} className={'iv-page iv-block-' + b + (index === i ? ' is-here' : '')}>
              {b === 'welcome' ? (
                <Front fields={f} theme={t} cover={cover} />
              ) : (
                <>
                  <Plate theme={t} art={art(b, i)} />
                  {content(b)}
                </>
              )}
            </section>
          ))}
        </div>
        <div className="iv-fall" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => (
            <i
              key={i}
              style={{
                left: ((i * 37) % 98) + '%',
                animationDelay: -i * 1.3 + 's',
                animationDuration: 9 + (i % 6) + 's',
              }}
            />
          ))}
        </div>
        <div className="iv-door">
          <Front theme={t} fields={f} cover={cover} />
          <div className="iv-invitee">
            <small>Kepada Yth.</small>
            <strong>{invite.guest || 'Bapak / Ibu / Saudara/i'}</strong>
            <button
              className="iv-action"
              disabled={opened}
              onClick={() => {
                setOpened(true);
                if (track) toggleMusic();
                if (!reduced && ['sky', 'heritage', 'meadow'].includes(design)) setAuto(true);
              }}
            >
              <MailOpen size={15} /> Buka Undangan
            </button>
          </div>
        </div>
        {opened && (
          <>
            <Procession design={design} page={current} />
            <div aria-hidden="true" className="iv-flight">
              <Plate theme={t} art={design === 'meadow' ? 'picnic' : covers[design]} />
              <i />
              <i />
            </div>
            <nav className="iv-nav" aria-label="Halaman undangan">
              <button
                aria-label="Sebelumnya"
                disabled={index === 0}
                onClick={() => {
                  setAuto(false);
                  move(index - 1);
                }}
              >
                <ArrowUp />
              </button>
              <span>
                {index + 1} / {blocks.length}
              </span>
              <button
                aria-label={auto ? 'Jeda' : 'Putar otomatis'}
                onClick={() => {
                  if (!auto && index === blocks.length - 1) move(0);
                  setAuto(!auto);
                }}
              >
                {auto ? <Pause /> : <Play />}
              </button>
              {track && (
                <button aria-label={music ? 'Matikan musik' : 'Putar musik'} onClick={toggleMusic}>
                  {music ? <Music2 /> : <VolumeX />}
                </button>
              )}
              <button
                aria-label="Berikutnya"
                disabled={index === blocks.length - 1}
                onClick={() => {
                  setAuto(false);
                  move(index + 1);
                }}
              >
                <ArrowDown />
              </button>
            </nav>
          </>
        )}
      </div>
    </div>
  );
}

export default function InviteEvent({ demo = false }: { demo?: boolean }) {
  const { slug = '' } = useParams();
  const { hash, state } = useLocation();
  const [invite, setInvite] = useState<Invite>();
  const [error, setError] = useState('');
  const token = new URLSearchParams(hash.slice(1)).get('t') || '';
  useEffect(() => {
    let live = true;
    setInvite(undefined);
    setError('');
    const request = demo
      ? catalog().then((data) => {
          const theme = data.themes.find((t) => t.slug === slug);
          if (!theme) throw Error();
          return {
            theme,
            fields: {
              ...(hasSkyMotion(theme) ? skyExample : sample),
              ...state?.names,
              gift: 'Doa kalian adalah hadiah terindah. Terima kasih sudah ikut merayakan hari kami.',
            },
            rsvp: true,
            urls: {},
          };
        })
      : eventRequest<Invite>(slug, token);
    request
      .then((result) => {
        if (live) {
          setInvite(result);
          document.title = first(result.fields.bride) + ' & ' + first(result.fields.groom) + ' · Undangan';
        }
      })
      .catch(() => {
        if (live) setError('Undangan tidak tersedia. Periksa tautan atau hubungi pengundang.');
      });
    return () => {
      live = false;
    };
  }, [demo, slug, token, state]);
  return invite ? (
    <>
      <Experience demo={demo} invite={invite} slug={demo ? undefined : slug} token={token} />
      {demo && (
        <Link className="iv-back" to={themePath(invite.theme)} state={state}>
          ← Kembali ke tema
        </Link>
      )}
    </>
  ) : (
    <div className="iv-wait">{error || 'Menyiapkan undangan…'}</div>
  );
}
