import { useEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  MailOpen,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { media, type Invite, type Fields } from './api';
import { DepthStage, useChapters } from './DepthStage';
import { filmPath } from './InvitationFilms';
import sealTrack from './seal-track.json';
import './letter.css';
import './letter-scenes.css';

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

// Driven by the actual video clock so the monogram stays on the wax during a stall.
function sealPose(t: number) {
  const n = t * 30;
  const i = Math.min(Math.floor(n / 3), sealTrack.length - 2);
  const [start, x, y] = sealTrack[i];
  const [end, x2, y2] = sealTrack[i + 1];
  const mix = Math.min(1, (n - start) / (end - start));
  return { left: x + (x2 - x) * mix + '%', top: y + (y2 - y) * mix + '%' };
}
function Wax({ f }: { f: Fields }) {
  return (
    <span className="wax-name" style={sealPose(0)}>
      {names(f).initials}
    </span>
  );
}
export function LetterCover({ f, image, palace }: { f: Fields; image?: string; palace: boolean }) {
  return (
    <div className={'iv-front letter-cover ' + (palace ? 'letter-dark' : 'letter-blush')}>
      {image || palace ? (
        <>
          <div
            className="iv-art palace-portrait"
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
        <>
          <img className="seal-cover" src={filmPath('seal') + 'scene-0.webp'} alt="" />
          <Wax f={f} />
        </>
      )}
    </div>
  );
}

export function Attire({ dress }: { dress: string }) {
  return (
    <div className="letter-attire">
      <em>Dress Code</em>
      <p>{dress}</p>
      <img src={filmPath('seal') + 'attire.webp'} alt="" />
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
    film = !reduced;
  const { initials, a, b } = names(f);
  const [phase, setPhase] = useState<'closed' | 'opening' | 'open'>('closed');
  const [music, setMusic] = useState(false);

  const [fallback, setFallback] = useState(!film);
  const audio = useRef<HTMLAudioElement>(null),
    video = useRef<HTMLVideoElement>(null);
  const open = phase === 'open',
    closed = phase === 'closed';
  const chapters = sections.flatMap((s) => {
    if (s !== 'events') return [s];
    return [
      'countdown',
      ...(palace ? ['akad', ...(f.time2 ? ['reception'] : [])] : ['events']),
      ...(f.dress ? ['attire'] : []),
    ];
  });
  const pages = ['welcome', ...(palace ? ['photo'] : []), ...chapters, 'closing'];
  const { index, auto, move, setAuto } = useChapters(pages, open, reduced);
  const last = index === pages.length - 1;
  const src = filmPath(theme.design);
  const wax = useRef<HTMLSpanElement>(null);
  const response = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = video.current;
    const node = wax.current;
    if (!el || !node || phase !== 'opening') return;
    let frame = 0;
    const paint = () => {
      Object.assign(node.style, sealPose(el.currentTime));
      frame = requestAnimationFrame(paint);
    };
    paint();
    return () => cancelAnimationFrame(frame);
  }, [phase]);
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
    if (el && (!el.ended || !palace)) {
      el.pause();
      setFallback(true);
    }
    setPhase('open');
  }
  useEffect(() => {
    if (phase !== 'opening') return;
    const el = video.current;
    let previous = -1;
    const id = window.setInterval(() => {
      if (!el || el.currentTime === previous || (!el.currentTime && el.readyState < 2)) {
        el?.pause();
        setFallback(true);
        setPhase('open');
      } else previous = el.currentTime;
    }, 8500);
    return () => clearInterval(id);
  }, [phase]);
  function start() {
    if (track && !music) toggle();
    setPhase(reduced ? 'open' : 'opening');
    if (film && video.current) {
      setFallback(false);
      video.current.currentTime = 0;
      void video.current.play().catch((error) => {
        if (error.name === 'AbortError') return;
        setFallback(true);
        setPhase('open');
      });
    }
  }
  function restart() {
    setPhase('closed');
    audio.current?.pause();
    if (audio.current) audio.current.currentTime = 0;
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
        <DepthStage active={open} index={index} move={move} reduced={reduced} pause={() => setAuto(false)}>
          <section className="letter-start">
            <img className="letter-end-frame" src={src + (palace ? 'scene-4.webp' : 'scene-1.webp')} alt="" />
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
                style={{ opacity: fallback ? 0 : 1 }}
              />
            )}
            {!palace && !open && (
              <span className="wax-name" ref={wax} style={sealPose(0)}>
                {initials}
              </span>
            )}
            <LetterTitle f={f} palace={palace} />
          </section>
          {palace && (
            <div className="letter-photo">
              <div className="iv-art palace-together" style={portraitStyle} />
            </div>
          )}
          {chapters.map((s) => (
            <section key={s} className={'letter-section page-' + s}>
              {palace && s === 'quote' && <strong className="letter-mono">{initials}</strong>}
              {s === 'countdown' && (
                <>
                  {palace && <div className="letter-mini palace-together" style={portraitStyle} />}
                  <h2 className="letter-script">{palace ? 'Save the Date' : 'The Celebration Begins In'}</h2>
                  <time>{names(f).date}</time>
                </>
              )}
              {s === 'events' && <h2 className="letter-script">Schedule of Events</h2>}
              {palace && s === 'couple' ? (
                <div className="iv-content palace-family">
                  <h2>Bride &amp; Groom</h2>
                  {(['bride', 'groom'] as const).map((role, i) => (
                    <div key={role}>
                      {!!i && <i>&amp;</i>}
                      <img alt="" src={picture ? media(picture) : src + role + '.webp'} />
                      <h2>{f[role]}</h2>
                      {(i ? f.groomParents : f.brideParents) && (
                        <p>
                          {i ? 'Putra' : 'Putri'} dari {i ? f.groomParents : f.brideParents}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : s === 'rsvp' && !palace ? (
                <div className="letter-response">
                  <h2 className="letter-script">Confirm Your Attendance</h2>
                  <p>Mohon konfirmasi kehadiran Anda dengan mengetuk segel.</p>
                  <button type="button" aria-label="Buka RSVP" onClick={() => response.current?.showModal()}>
                    <img src={src + 'rsvp.webp'} alt="RSVP" />
                  </button>
                  <dialog className="rose-response" ref={response} aria-label="Konfirmasi kehadiran">
                    <button type="button" aria-label="Tutup RSVP" onClick={() => response.current?.close()}>
                      <X />
                    </button>
                    {content(s)}
                  </dialog>
                </div>
              ) : (
                content(s)
              )}
            </section>
          ))}
          <section className="letter-thanks">
            {palace && <div className="iv-art palace-closing" style={portraitStyle} />}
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
        </DepthStage>

        {closed && (
          <button className="letter-trigger" onClick={start} aria-label="Buka Undangan">
            <LetterCover palace={palace} image={cover} f={f} />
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
              <>
                <button
                  type="button"
                  aria-label="Sebelumnya"
                  disabled={!index}
                  onClick={() => move(index - 1)}
                >
                  <ChevronLeft />
                </button>
                <span>
                  {index + 1} / {pages.length}
                </span>
                {!last && pages[index] !== 'rsvp' && (
                  <button
                    type="button"
                    aria-label={auto ? 'Jeda' : 'Putar otomatis'}
                    onClick={() => setAuto(!auto)}
                  >
                    {auto ? <Pause /> : <Play />}
                  </button>
                )}
                <button
                  type="button"
                  aria-label={last ? 'Kembali ke awal' : 'Berikutnya'}
                  onClick={() => move(last ? 0 : index + 1)}
                >
                  {last ? <RotateCcw /> : <ChevronRight />}
                </button>
              </>
            ) : (
              <button onClick={finish}>Lewati</button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
