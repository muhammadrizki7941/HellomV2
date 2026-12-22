import { useEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  MailOpen,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  filmPath,
  hasFilm,
  FilmCover,
  FilmCaption,
  picnicScenes,
  jawiScenes,
  moveNote,
} from './InvitationFilms';
import { media, sample, type Fields, type Invite, type Theme } from './api';
import './sky.css';

export const hasSkyMotion = (theme: Theme) => theme.design === 'sky';
const first = (name?: string) => name?.trim().split(/\s+/)[0] || '…';
const date = (s?: string) =>
  s
    ? new Date(s + 'T12:00:00').toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : 'Tanggal menyusul';
const clip = (s: string, max: number) => (s.length > max ? s.slice(0, max - 1).trimEnd() + '…' : s);
const demoQuote =
  'QS Ar-Rum : 21\nDan di antara tanda-tanda kekuasaan-Nya ialah Dia menciptakan untukmu istri-istri dari jenismu sendiri, supaya kamu cenderung dan merasa tenteram kepadanya, dan dijadikan-Nya di antaramu rasa kasih dan sayang.\n\nSesungguhnya pada yang demikian itu benar-benar terdapat tanda-tanda bagi kaum yang berpikir.';
export const skyExample = { ...sample, quote: demoQuote };
const skyScenes = [
  { name: 'Gerbang', start: 0, cue: 4, enter: 2.03, leave: 6.52 },
  { name: 'Pembuka', start: 6.53, cue: 10.7, enter: 8.28, leave: 13.17 },
  { name: 'Pasangan', start: 13.2, cue: 23, enter: 19.88, leave: 26.64 },
  { name: 'Akad', start: 26.65, cue: 35, enter: 32.45, leave: 37.82 },
  { name: 'Resepsi', start: 37.84, cue: 46, enter: 43.04, leave: 49.44 },
  { name: 'Penutup', start: 49.46, cue: 58, enter: 51.6, leave: 61 },
];
const clamp = (x: number) => Math.max(0, Math.min(1, x));
function Signature({ fields: f }: { fields: Fields }) {
  const a = first(f.bride),
    b = first(f.groom);
  const size = Math.min(12.6, 79 / Math.min(17, Math.max(a.length, b.length)));
  return (
    <div className="sky-signature" style={{ '--hand': size + 'cqw' } as CSSProperties}>
      <b>{clip(a, 16)}</b>
      <i>dan</i>
      <b>{clip(b, 16)}</b>
    </div>
  );
}
function Title({ fields: f }: { fields: Fields }) {
  return (
    <div className="sky-title">
      <small>The Wedding of</small>
      <Signature fields={f} />
      <time>{f.date?.slice(2).split('-').reverse().join('.')}</time>
    </div>
  );
}
export function SkyCover({ fields, image }: { fields: Fields; image?: string }) {
  return (
    <div
      className="sky-cover"
      style={{
        backgroundImage:
          'url("' +
          (image ? media(image) : filmPath('sky') + 'scene-0.webp') +
          '"),url("/images/undangan/plate1.webp")',
      }}
    >
      <Title fields={fields} />
    </div>
  );
}
function Quote({ text }: { text: string }) {
  const [line, ...lines] = text.split('\n');
  const heading = lines.length > 0 && line.length < 40;
  const body = heading ? lines.join('\n').trim() : text;
  return (
    <div className="sky-verse">
      {heading && <h2>{line}</h2>}
      <p>{clip(body, 322)}</p>
    </div>
  );
}
function Ceremony({ fields: f, reception = false }: { fields: Fields; reception?: boolean }) {
  const place = (reception ? f.venue2 || f.venue : f.venue) || '';
  const map = reception ? f.map2 : f.map;
  return (
    <div className="sky-date">
      <h2>{reception ? 'Resepsi' : 'Akad'} Nikah</h2>
      <div>{date(reception ? f.date2 || f.date : f.date)}</div>
      <div>
        Pukul {(reception ? f.time2 : f.time)?.replace(':', '.') || '—'} {f.zone}
      </div>
      {place && (
        <a
          aria-label={'Lihat lokasi ' + place}
          href={map || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(place)}
          target="_blank"
          rel="noreferrer"
        >
          {clip(place, 64)}
        </a>
      )}
    </div>
  );
}
function Caption({ index, fields: f, portrait }: { index: number; fields: Fields; portrait?: string }) {
  switch (index) {
    case 0:
      return <Title fields={f} />;
    case 1:
      return f.quote ? <Quote text={f.quote} /> : null;
    case 2:
      return (
        <>
          <div className="sky-family">
            <h2>{clip(f.bride || '…', 40)}</h2>
            {f.brideParents && <p>Putri dari {clip(f.brideParents, 55)}</p>}
            <i>dengan</i>
            <h2>{clip(f.groom || '…', 40)}</h2>
            {f.groomParents && <p>Putra dari {clip(f.groomParents, 55)}</p>}
          </div>
          {portrait && <img src={portrait} alt="Pasangan" className="sky-photo" />}
        </>
      );
    case 3:
      return <Ceremony fields={f} />;
    case 4:
      return f.time2 ? (
        <Ceremony fields={f} reception />
      ) : (
        <div className="sky-date">
          <h2>Hari Bahagia</h2>
          {date(f.date)}
          <p>{clip(f.venue || '', 54)}</p>
        </div>
      );
    default:
      return (
        <div className="sky-outro">
          <p>
            Merupakan kehormatan bagi kami apabila Bapak / Ibu / Saudara / Saudari dapat berkenan hadir untuk
            memberikan doa restu kepada kedua mempelai.
          </p>
          <Signature fields={f} />
        </div>
      );
  }
}

type Props = {
  invite: Invite;
  track?: string;
  reduced: boolean;
  close?: () => void;
  onError: () => void;
  sections: string[];
  content: (block: string) => ReactNode;
};
export function SkyJourney({ invite, track, reduced, close, onError, sections, content }: Props) {
  const { fields: f, theme, urls } = invite;
  const path = filmPath(theme.design);
  const still = (i: number) => path + 'scene-' + i + '.webp';
  const extra = hasFilm(theme);
  const scenes =
    theme.design === 'heritage' ? jawiScenes : theme.design === 'meadow' ? picnicScenes : skyScenes;
  const duration = scenes === jawiScenes ? 70 : scenes === picnicScenes ? 53.7 : 60;
  const video = useRef<HTMLVideoElement>(null);
  const sound = useRef<HTMLAudioElement>(null);
  const title = useRef<HTMLDivElement>(null);
  const meter = useRef<HTMLInputElement>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  const resume = useRef(false);
  const [opened, setOpened] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [ended, setEnded] = useState(false);
  const [chapter, setChapter] = useState(0);
  const [waiting, setWaiting] = useState(false);
  const [slow, setSlow] = useState(false);
  const [motion, setMotion] = useState(!reduced);
  const [rejected, setRejected] = useState(false);
  const pauseAt = useRef<number | null>(null);
  const portrait = f.portrait ? media(urls[f.portrait]) : undefined;
  const cover = theme.cover ? urls[theme.cover] || theme.cover_url : theme.cover_url;

  const hasRsvp = sections.includes('rsvp');

  useEffect(() => {
    if (!waiting || !playing) return;
    const timeout = window.setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(timeout);
  }, [waiting, playing]);

  function ready() {
    setWaiting(false);
    setSlow(false);
  }

  // Drive lettering and chapter state from decoded media time. No independent
  // slideshow timer to drift while buffering, seeking or in a background tab.
  useEffect(() => {
    const el = video.current,
      layer = title.current,
      bar = meter.current;
    if (!el || !layer || !bar || !opened || !motion) return;
    let id = 0,
      last = -1;
    function tick(t: number) {
      if (pauseAt.current !== null && t >= pauseAt.current && !el!.seeking) {
        pauseAt.current = null;
        el!.pause();
      }
      const index = scenes.reduce((a, s, i) => (t >= s.start ? i : a), 0);
      if (last !== index) {
        last = index;
        setChapter(index);
        bar!.setAttribute('aria-valuetext', scenes[index].name);
      }
      const scene = scenes[index];
      const age = t - scene.enter;
      const progress = clamp(t / duration);
      if (scenes === picnicScenes) moveNote(layer!, index, t);
      bar!.value = String(t);
      bar!.style.setProperty('--at', progress * 100 + '%');
      layer!.style.opacity = String(
        clamp(age / (index === 1 ? 0.24 : 0.6)) * clamp((scene.leave - t) / 0.48),
      );
      layer!.style.visibility = age < 0 || t >= scene.leave ? 'hidden' : 'visible';
      const handwriting = age - (index === 5 ? 0.14 : 0);
      layer!.style.setProperty('--write', clamp(handwriting / 0.79) * 100 + '%');
      layer!.style.setProperty('--second', clamp((handwriting - 0.44) / 0.68) * 100 + '%');
      layer!.style.setProperty('--reveal', clamp(age / 1.55) * 100 + '%');
      layer!.style.setProperty('--spread', (1 - clamp(age / 1.52)) * 0.17 + 'em');
      layer!.style.setProperty('--rise', (1 - clamp(age / 0.94)) * -2.8 + 'cqw');
      layer!.style.setProperty('--drift', clamp(age / 6) * 1.65 + '%');
    }
    const draw = () => tick(el.currentTime);
    const frames = typeof el.requestVideoFrameCallback === 'function';
    function follow() {
      if (!frames) return;
      id = el!.requestVideoFrameCallback((_, info) => {
        tick(info.mediaTime);
        follow();
      });
    }
    draw();
    follow();
    el.addEventListener('seeked', draw);
    if (!frames) el.addEventListener('timeupdate', draw);
    return () => {
      if (frames) el.cancelVideoFrameCallback(id);
      el.removeEventListener('seeked', draw);
      el.removeEventListener('timeupdate', draw);
    };
  }, [opened, motion, scenes, duration]);

  function play() {
    const el = video.current;
    if (!el) return;
    if (!motion) {
      setMotion(true);
      el.currentTime = scenes[chapter].cue;
    }
    if (ended || el.ended) {
      seek(0);
    }
    el.muted = true;
    pauseAt.current = null;
    setRejected(false);
    setWaiting(el.readyState < 3);
    void el.play().catch((e) => {
      if (e.name !== 'AbortError') {
        sound.current?.pause();
        setRejected(true);
        setWaiting(false);
      }
    });
    if (!muted) startSound();
  }
  function startSound() {
    const audio = sound.current;
    if (!audio) return;
    if (audio.paused)
      void audio.play().catch((e) => {
        if (e.name !== 'AbortError') setMuted(true);
      });
  }
  function seek(t: number) {
    pauseAt.current = null;
    const el = video.current;
    if (!el) return;
    el.currentTime = t;
    if (!t && sound.current) sound.current.currentTime = 0;
    setEnded(false);
  }
  function jump(i: number) {
    if (!motion) {
      setChapter(i);
      return;
    }
    const target = scenes[i];
    setRejected(false);
    seek(target.start);
    setChapter(i);
    // With playback paused, still travel through the shot and stop at its reading cue.
    if (!playing && video.current) {
      pauseAt.current = target.cue;
      if (!muted) startSound();
      void video.current.play().catch(() => {
        sound.current?.pause();
        seek(target.cue);
        setRejected(true);
      });
    }
  }
  function details() {
    resume.current = playing;
    video.current?.pause();
    sound.current?.pause();
    sheet.current?.showModal();
    sheet.current?.scrollTo(0, 0);
  }
  useEffect(() => {
    const el = video.current;
    const hide = () => {
      if (document.hidden) {
        el?.pause();
        sound.current?.pause();
      }
    };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, []);
  return (
    <div className="iv-experience sky-screen" data-lenis-prevent="">
      <div className="sky-horizon" style={{ backgroundImage: 'url(' + still(chapter) + ')' }} />
      {close && (
        <button type="button" className="iv-exit" onClick={close} aria-label="Tutup pratinjau">
          <X size={18} />
        </button>
      )}
      <div
        className={
          'sky-stage' +
          (extra ? ' film-extra' : '') +
          (opened ? ' sky-open' : '') +
          (playing ? ' sky-playing' : '')
        }
      >
        {track && (
          <audio ref={sound} loop src={track} muted={muted} preload="none" onError={() => setMuted(true)} />
        )}
        <video
          ref={video}
          className="sky-film"
          src={path + 'journey.mp4'}
          playsInline
          controls={false}
          preload="none"
          poster={still(0)}
          muted
          onPlay={() => setPlaying(true)}
          onPause={() => {
            setPlaying(false);
            sound.current?.pause();
            ready();
          }}
          onWaiting={() => {
            setWaiting(true);
            sound.current?.pause();
          }}
          onPlaying={() => {
            ready();
            if (!muted) startSound();
          }}
          onCanPlay={ready}
          onEnded={() => {
            setEnded(true);
            setPlaying(false);
            sound.current?.pause();
          }}
          onError={onError}
          onClick={() => (playing ? video.current?.pause() : play())}
        />
        {!motion && <img src={still(chapter)} alt="" className="sky-still" />}
        {opened ? (
          <>
            <div
              ref={title}
              className={'sky-caption sky-caption-' + chapter}
              style={!motion ? { visibility: 'visible', opacity: 1 } : undefined}
            >
              {extra ? (
                <FilmCaption design={theme.design} fields={f} index={chapter} fixed={!motion} />
              ) : (
                (chapter !== 1 || sections.includes('quote')) && (
                  <Caption index={chapter} fields={f} portrait={portrait} />
                )
              )}
            </div>
            {waiting && slow ? (
              <button
                type="button"
                className="sky-status"
                onClick={() => {
                  const el = video.current;
                  if (!el) return;
                  const t = el.currentTime;
                  ready();
                  el.load();
                  seek(t);
                  play();
                }}
              >
                Muat ulang animasi
              </button>
            ) : (
              (waiting || rejected) && (
                <div role="status" className="sky-status">
                  {rejected ? 'Ketuk putar untuk melanjutkan' : 'Menyiapkan adegan…'}
                </div>
              )
            )}
            <nav className="sky-controls" aria-label="Adegan undangan">
              {motion && (
                <input
                  ref={meter}
                  type="range"
                  min="0"
                  max={duration}
                  step="0.05"
                  defaultValue="0"
                  aria-label="Posisi animasi"
                  onInput={(e) => seek(Number(e.currentTarget.value))}
                />
              )}
              <div>
                <button
                  type="button"
                  aria-label="Sebelumnya"
                  disabled={chapter === 0}
                  onClick={() => jump(chapter - 1)}
                >
                  <ChevronLeft />
                </button>
                <button
                  type="button"
                  aria-label={ended ? 'Putar ulang' : playing ? 'Jeda' : 'Putar'}
                  onClick={() => (playing ? video.current?.pause() : play())}
                >
                  {ended ? <RotateCcw /> : playing ? <Pause /> : <Play />}
                </button>
                <button
                  type="button"
                  aria-label="Berikutnya"
                  disabled={chapter === scenes.length - 1}
                  onClick={() => jump(chapter + 1)}
                >
                  <ChevronRight />
                </button>
                {track && (
                  <button
                    type="button"
                    aria-label={muted ? 'Putar musik' : 'Matikan musik'}
                    onClick={() => {
                      if (muted) startSound();
                      else sound.current?.pause();
                      setMuted(!muted);
                    }}
                  >
                    {muted ? <VolumeX /> : <Volume2 />}
                  </button>
                )}
                <button type="button" className="sky-info" onClick={details}>
                  {hasRsvp ? 'Detail & RSVP' : 'Detail acara'}
                </button>
              </div>
            </nav>
          </>
        ) : (
          <div className="sky-entry">
            {extra ? (
              <FilmCover fields={f} image={cover} theme={theme} />
            ) : (
              <SkyCover fields={f} image={cover} />
            )}
            <div className="sky-guest">
              <small>Kepada Yth.</small>
              <strong>{invite.guest || 'Bapak / Ibu / Saudara/i'}</strong>
              <button
                type="button"
                onClick={() => {
                  setOpened(true);
                  if (motion) play();
                  else if (!muted) startSound();
                }}
              >
                <MailOpen size={16} />
                Buka Undangan
              </button>
            </div>
          </div>
        )}
        <dialog
          ref={sheet}
          className={'sky-sheet iv-theme-' + theme.design}
          aria-label="Detail undangan"
          data-lenis-prevent=""
          onClose={() => {
            if (resume.current) play();
            else if (!motion && !muted) startSound();
          }}
        >
          <header>
            Detail undangan
            <button type="button" aria-label="Tutup detail" onClick={() => sheet.current?.close()}>
              <X />
            </button>
          </header>
          {sections.map((b) => (
            <section key={b}>{content(b)}</section>
          ))}
        </dialog>
      </div>
    </div>
  );
}
