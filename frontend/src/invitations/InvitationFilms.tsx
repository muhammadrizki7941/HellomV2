import type { CSSProperties } from 'react';
import { HELLOM_API_BASE } from '@/services/api/client';
import { media, type Fields, type Theme } from './api';
import { picnicPose } from './picnicTrack.mjs';
import './films.css';

export const localFilms = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
export const hasFilm = (theme: Theme) => localFilms && ['meadow', 'heritage'].includes(theme.design);
export function filmPath(design: Theme['design']) {
  const slug =
    design === 'meadow'
      ? 'piknik-berdua'
      : design === 'heritage'
        ? 'puspa-jawi'
        : design === 'palace'
          ? 'pendopo-senja'
          : 'langit-asmara';
  return HELLOM_API_BASE + '/public/wedding/' + slug + '/';
}
function timeline(rows: [string, number, number, number, number][]) {
  return rows.map(([name, start, cue, enter, leave]) => ({ name, start, cue, enter, leave }));
}
export const picnicScenes = timeline([
  ['Merpati', 0, 4, 0, 5.98],
  ['Mempelai wanita', 6.2, 13.7, 11.93, 16.26],
  ['Mempelai pria', 16.4, 19.35, 16.94, 21.24],
  ['Acara', 21.5, 26.8, 22.52, 30.7],
  ['Lokasi', 30.75, 36, 30.88, 39.98],
  ['Doa', 40, 43.9, 41.6, 46.5],
  ['Penutup', 46.6, 50.3, 49.06, 55],
]);
export const jawiScenes = timeline([
  ['Joglo', 0, 6.5, 3.9, 8],
  ['Doa', 8.04, 22, 19, 25.5],
  ['Pasangan', 25.7, 39.8, 33.6, 41.64],
  ['Acara', 41.7, 47, 42.6, 49.7],
  ['Keluarga', 49.9, 59, 55.65, 61.35],
  ['Restu', 61.36, 64, 62, 66.5],
  ['Penutup', 66.7, 69, 67.7, 71],
]);
const short = (s?: string) => s?.trim().split(/\s+/)[0].slice(0, 13) || '…';
const cut = (s = '', n = 38) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const day = (s?: string, week = false) =>
  s
    ? new Date(s + 'T12:00:00').toLocaleDateString(
        'id-ID',
        week ? { weekday: 'long' } : { day: 'numeric', month: 'long', year: 'numeric' },
      )
    : '—';
function pose(index: number, t: number) {
  const [x, y, w, h, r] = picnicPose(index, t) ?? [90, 160, 0, 0, 0];
  return {
    '--px': x / 1.8 + '%',
    '--py': y / 3.2 + '%',
    '--pw': w / 1.8 + '%',
    '--ph': h / 3.2 + '%',
    '--pa': r + 'deg',
  } as CSSProperties;
}
export function moveNote(layer: HTMLElement, index: number, t: number) {
  for (const [key, value] of Object.entries(pose(index, t))) layer.style.setProperty(key, String(value));
}
type CaptionProps = { design: Theme['design']; fields: Fields; index: number; fixed?: boolean };
export function FilmCaption({ design, fields: f, index: i, fixed }: CaptionProps) {
  const bride = short(f.bride),
    groom = short(f.groom);
  const map = f.venue && (
    <a
      target="_blank"
      rel="noreferrer"
      href={f.map || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(f.venue)}
    >
      {cut(f.venue, 60)}
    </a>
  );
  const times = (
    <>
      <span>
        Akad · {f.time} {f.zone}
      </span>
      {f.time2 && (
        <span>
          Resepsi · {f.time2} {f.zone}
          {f.date2 && f.date2 !== f.date ? ' · ' + day(f.date2) : ''}
        </span>
      )}
    </>
  );
  if (design === 'meadow') {
    const name = i === 1 ? f.bride : f.groom,
      parents = i === 1 ? f.brideParents : f.groomParents;
    if (i === 5) return null;
    return (
      <div className={'picnic-slip note-' + i} style={fixed ? pose(i, picnicScenes[i].cue) : undefined}>
        <div>
          {i === 0 && (
            <>
              <small>The Wedding of</small>
              <b style={{ fontSize: Math.min(27, 173 / Math.max(bride.length, groom.length)) + 'cqw' }}>
                {bride}
                <em>&amp;</em>
                {groom}
              </b>
            </>
          )}
          {(i === 1 || i === 2) && (
            <>
              <b style={{ fontSize: Math.min(14, 130 / Math.min(21, name?.length || 1)) + 'cqw' }}>
                {cut(name, 21)}
              </b>
              {parents && (
                <span>
                  {i === 1 ? 'Putri' : 'Putra'} dari {cut(parents, 37)}
                </span>
              )}
            </>
          )}
          {i === 3 && (
            <>
              <b>{f.time2 ? 'Akad & Resepsi' : 'Akad Nikah'}</b>
              <strong>
                {day(f.date, true)}, {day(f.date)}
              </strong>
              {times}
            </>
          )}
          {i === 4 && (
            <>
              <b>Lokasi</b>
              {map}
            </>
          )}
          {i === 6 && (
            <>
              <b>Save The Date</b>
              <strong>{f.date?.split('-').reverse().join('.')}</strong>
            </>
          )}
        </div>
      </div>
    );
  }
  if (i === 1 || i === 5) return null;
  return (
    <div className={'jawi-card jawi-' + i}>
      {(i === 0 || i === 6) && (
        <>
          {i === 0 && <small>The Wedding of</small>}
          <div style={{ fontSize: Math.min(12.5, 70 / Math.max(bride.length, groom.length)) + 'cqw' }}>
            <b>{groom}</b>
            <i>&amp;</i>
            <b>{bride}</b>
          </div>
        </>
      )}
      {i === 2 && (
        <>
          <p>
            Assalamu’alaikum
            <br />
            Warahmatullahi Wabarakatuh
            <br />
            Dengan memohon rahmat dan rida Allah SWT, kami mengundang Anda ke pernikahan
          </p>
          <h3>{cut(f.groom, 30)}</h3>
          {f.groomParents && (
            <p>
              Putra dari
              <br />
              {cut(f.groomParents, 57)}
            </p>
          )}
          <h3>{cut(f.bride, 30)}</h3>
          {f.brideParents && (
            <p>
              Putri dari
              <br />
              {cut(f.brideParents, 57)}
            </p>
          )}
        </>
      )}
      {i === 3 && (
        <>
          <p>Yang insyaallah dilaksanakan pada</p>
          <em>{day(f.date, true)}</em>
          <strong>{day(f.date)}</strong>
          {times}
          {map}
        </>
      )}
      {i === 4 && (
        <>
          <p>
            Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir
            dan memberikan doa restu kepada kedua mempelai.
          </p>
          <em>Kami yang berbahagia</em>
          {[f.groomParents, f.brideParents].map(
            (s, k) =>
              s && (
                <p key={k}>
                  Keluarga
                  <br />
                  {cut(s, 50)}
                </p>
              ),
          )}
          <h3>
            {groom} &amp; {bride}
          </h3>
        </>
      )}
    </div>
  );
}
export function FilmCover({ theme, fields, image }: { theme: Theme; fields: Fields; image?: string }) {
  return (
    <div
      className="sky-cover film-cover"
      style={{
        backgroundImage: 'url("' + (image ? media(image) : filmPath(theme.design) + 'scene-0.webp') + '")',
        backgroundSize: image ? 'cover' : '100% 100%',
      }}
    >
      {image ? (
        <div className="film-personal">
          {short(fields.bride)} &amp; {short(fields.groom)}
        </div>
      ) : (
        <FilmCaption design={theme.design} fields={fields} index={0} fixed />
      )}
    </div>
  );
}
