import { useEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react';
import { ArrowUp, ChevronDown, MailOpen, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { media, type Invite, type Fields } from './api';
import { filmPath, localFilms } from './InvitationFilms';
import './letter.css';

function names(f: Fields) {
  const a = f.bride?.split(' ')[0] || '…',
    b = f.groom?.split(' ')[0] || '…';
  return { a, b, initials: a[0] + ' & ' + b[0], date: f.date?.split('-').reverse().join(' . ') };
}
export function LetterTitle({ f, palace = false }: { f: Fields; palace?: boolean }) {
  const { a, b, date } = names(f);
  return (
    <div className="letter-title">
      <small>{palace ? 'The Wedding of' : 'Wedding Day'}</small>
      {!palace && <time>{date}</time>}
      <strong
        style={{
          fontSize:
            Math.min(
              palace ? 8 : 11,
              (palace ? 110 : 88) / (palace ? a.length + b.length + 3 : Math.max(a.length, b.length)),
            ) + 'cqw',
        }}
      >
        {a}
        <i>&amp;</i>
        {b}
      </strong>
      {palace && <time>{date}</time>}
    </div>
  );
}

function Envelope({ initials }: { initials: string }) {
  return (
    <div className="folds" aria-hidden="true">
      {['west', 'east', 'south', 'north'].map((s, i) => (
        <div className={'fold fold-' + s} key={s}>
          <div>
            <span>❦</span>
          </div>
          {i === 3 && <strong className="stamp">{initials}</strong>}
        </div>
      ))}
      <div className="sunburst" />
    </div>
  );
}
export function LetterCover({ f, image, palace }: { f: Fields; image?: string; palace: boolean }) {
  return (
    <div className={'iv-front letter-cover ' + (palace ? 'letter-dark' : 'letter-blush')}>
      {image || palace ? (
        <>
          <div
            className="iv-art iv-couple"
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
          <LetterTitle f={f} palace />
        </>
      ) : (
        <Envelope initials={names(f).initials} />
      )}
    </div>
  );
}

export function Attire({ dress }: { dress: string }) {
  return (
    <div className="letter-attire">
      <em>Dress Code</em>
      <p>{dress}</p>
      <svg viewBox="0 0 186 110" aria-hidden="true">
        <g fill="#2e171d">
          <path d="M72 11 82 6 92 9 102 6 113 11 119 54 111 56 106 28 108 62 104 62 103 104 94 104 92 62 90 104 81 104 79 62 76 62 78 28 73 56 66 54Z" />
          <path d="M81 6 92 33 102 6 92 3Z" fill="#fff5e6" />
          <path d="M87 7 97 12V7L87 12Z" />
          <path d="M78 12 92 39 106 12M92 39V60" stroke="#c99473" strokeWidth=".8" fill="none" />
          <path d="M30 7 36 4Q47 19 55 4L61 8 55 30Q67 76 75 95Q50 108 14 96Q28 59 35 30Z" />
          <path d="M132 6Q142 15 154 6L151 29Q162 70 175 98Q143 106 114 99Q132 64 135 29Z" />
        </g>
        <g stroke="#d6986c" strokeWidth="1.5" fill="none">
          <path d="M34 31H56M135 30H151M36 5Q47 26 55 5M43 47 35 92M142 46 133 96" />
        </g>
      </svg>
    </div>
  );
}
type Props = {
  invite: Invite;
  sections: string[];
  content: (section: string) => ReactNode;
  close?: () => void;
  track?: string;
  reduced: boolean;
  cover?: string;
};
export function LetterJourney({ invite, sections, content, close, track, reduced, cover }: Props) {
  const { theme, fields: f, urls } = invite;
  const palace = theme.design === 'palace',
    film = palace && localFilms && !reduced;
  const { initials, a, b } = names(f);
  const [phase, setPhase] = useState<'closed' | 'opening' | 'open'>('closed');
  const [music, setMusic] = useState(false);
  const [last, setLast] = useState(false);
  const [fallback, setFallback] = useState(!film);
  const audio = useRef<HTMLAudioElement>(null),
    video = useRef<HTMLVideoElement>(null),
    scroll = useRef<HTMLDivElement>(null);
  const open = phase === 'open',
    closed = phase === 'closed';
  const src = filmPath('palace');
  const picture = f.portrait ? urls[f.portrait] : cover;
  const portraitStyle = picture
    ? {
        backgroundImage: 'url("' + media(picture) + '")',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }
    : undefined;
  function toggle() {
    const el = audio.current;
    if (el?.paused) void el.play().catch(() => setMusic(false));
    else el?.pause();
  }
  function finish() {
    const el = video.current;
    if (el && !el.ended) {
      el.pause();
      setFallback(true);
    }
    setPhase('open');
  }
  useEffect(() => {
    if (phase !== 'opening') return;
    const id = setTimeout(
      () => {
        if (film && !fallback && video.current?.currentTime) return;
        setFallback(true);
        setPhase('open');
      },
      film ? 8500 : palace ? 1600 : 5300,
    );
    return () => clearTimeout(id);
  }, [phase, film, fallback, palace]);
  function start() {
    if (track && !music) toggle();
    setPhase(reduced ? 'open' : 'opening');
    if (film && video.current) {
      setFallback(false);
      video.current.currentTime = 0;
      void video.current.play().catch(() => {
        setFallback(true);
        setPhase('open');
      });
    }
  }
  function next() {
    const el = scroll.current;
    if (!el) return;
    const target = Array.from(el.children).find((c) => (c as HTMLElement).offsetTop > el.scrollTop + 12) as
      | HTMLElement
      | undefined;
    el.scrollTo({
      top: last ? 0 : (target?.offsetTop ?? el.scrollHeight),
      behavior: reduced ? 'instant' : 'smooth',
    });
  }
  function restart() {
    scroll.current?.scrollTo(0, 0);
    setLast(false);
    setPhase('closed');
    audio.current?.pause();
  }
  return (
    <div
      className={'iv-experience letter iv-font-script ' + (palace ? 'letter-dark' : 'letter-blush')}
      style={{ '--dye': theme.color } as CSSProperties}
      data-lenis-prevent=""
    >
      <div className="letter-surround" />
      {close && (
        <button type="button" className="iv-exit" onClick={close} aria-label="Tutup pratinjau">
          <X size={18} />
        </button>
      )}
      <div className={'letter-stage is-' + phase}>
        {track && (
          <audio
            ref={audio}
            loop
            src={track}
            preload="none"
            onPlay={() => setMusic(true)}
            onPause={() => setMusic(false)}
          />
        )}
        <div
          className="letter-scroll"
          ref={scroll}
          inert={!open}
          tabIndex={0}
          onScroll={(e) => {
            const el = e.currentTarget;
            setLast(el.scrollTop + el.clientHeight >= el.scrollHeight - 6);
          }}
        >
          <section className="letter-start">
            {film && (
              <video
                src={src + 'journey.mp4'}
                poster={src + 'scene-0.webp'}
                preload="none"
                playsInline
                muted
                ref={video}
                onEnded={finish}
                onError={() => {
                  setFallback(true);
                  setPhase((p) => (p === 'closed' ? p : 'open'));
                }}
                style={{ visibility: fallback ? 'hidden' : 'visible' }}
              />
            )}
            {palace && fallback && localFilms && (
              <img className="letter-end-frame" src={src + 'scene-4.webp'} alt="" />
            )}
            <LetterTitle f={f} palace={palace} />
          </section>
          {palace && (
            <div className="letter-photo">
              <div className="iv-art iv-couple" style={portraitStyle} />
            </div>
          )}
          {sections.map((s) => (
            <section key={s} className={'letter-section page-' + s}>
              {palace && s === 'quote' && <strong className="letter-mono">{initials}</strong>}
              {palace && s === 'couple' && !f.portrait && (
                <div className="letter-mini iv-couple" style={portraitStyle} />
              )}
              {s === 'events' && (
                <h2 className="letter-script">{palace ? 'Save the Date' : 'Our Wedding Day'}</h2>
              )}
              {s === 'rsvp' && !palace ? (
                <details className="letter-response">
                  <summary>
                    <strong className="stamp">RSVP</strong>
                    <span>Konfirmasi kehadiran</span>
                  </summary>
                  {content(s)}
                </details>
              ) : (
                content(s)
              )}
            </section>
          ))}
          <section className="letter-thanks">
            {palace && <div className="iv-art iv-couple" style={portraitStyle} />}
            <div>
              <p>Terima kasih atas kehadiran dan doa restu Anda.</p>
              <h2 className="letter-script">
                {a} &amp; {b}
              </h2>
              <button className="iv-action" onClick={restart}>
                <RotateCcw size={15} /> Buka kembali
              </button>
            </div>
          </section>
        </div>
        {!open && !palace && <Envelope initials={initials} />}
        {closed && (
          <button className="letter-trigger" onClick={start} aria-label="Buka Undangan">
            {(palace || cover) && <LetterCover palace={palace} image={cover} f={f} />}
            <span className="letter-invite">
              <small>Kepada Yth.</small>
              <span>{invite.guest || 'Bapak / Ibu / Saudara/i'}</span>
              <b>
                <MailOpen size={15} /> Buka Undangan
              </b>
            </span>
          </button>
        )}
        {!closed && (
          <div className="letter-buttons">
            {track && (
              <button aria-label={music ? 'Matikan musik' : 'Putar musik'} onClick={toggle}>
                {music ? <Volume2 /> : <VolumeX />}
              </button>
            )}
            {open ? (
              <button aria-label={last ? 'Kembali ke awal' : 'Bagian berikutnya'} onClick={next}>
                {last ? <ArrowUp /> : <ChevronDown />}
              </button>
            ) : (
              <button onClick={finish}>Lewati</button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
