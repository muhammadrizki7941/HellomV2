import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarDays, MapPin, Trophy, Ticket, ScrollText, UsersRound } from 'lucide-react';
import { getToken, getSessionUser } from '@/services/api/client';
import type { HellomUser } from '@/services/api/auth';
import { message, money, rentalPath, tokenKey } from '@/services/api/rental';
import {
  entryState,
  eventBanner,
  eventDate,
  eventPath,
  eventsPath,
  getEntry,
  myEvents,
  publicEvents,
  registerEvent,
  type EventReceipt,
  type GameEvent,
  type MyEntry,
} from '@/services/api/rentalEvents';
import './rental-events.css';

const lastKey = 'hellom-event-ticket';
const offer = (e: GameEvent) =>
  e.state !== 'open' || e.past
    ? 'Pendaftaran ditutup'
    : e.capacity <= e.taken
      ? 'Kuota penuh'
      : e.fee
        ? money(e.fee)
        : 'Gratis';
function Cover({ event: e }: { event: GameEvent }) {
  return (
    <div className="pe-cover">
      {e.banner ? <img src={eventBanner(e)} alt={'Banner ' + e.title} /> : <Trophy size={64} />}
      <strong>{offer(e)}</strong>
    </div>
  );
}
function Join({ event: e }: { event: GameEvent }) {
  const member = !!getToken();
  const user = member ? getSessionUser<HellomUser>() : null;
  const [existing, setExisting] = useState<MyEntry | null | undefined>(member ? undefined : null);
  useEffect(() => {
    if (!member) return;
    let live = true;
    myEvents()
      .then((rows) => {
        if (live)
          setExisting(
            rows.find(
              (r) => r.event_id === e.id && ['confirmed', 'review', 'waiting', 'attended'].includes(r.status),
            ) ?? null,
          );
      })
      .catch(() => {
        if (live) setExisting(null);
      });
    return () => {
      live = false;
    };
  }, [e.id, member]);
  const key = useRef('');
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      key.current ||= tokenKey();
      const result = await registerEvent(e.id, member, {
        ...Object.fromEntries(new FormData(ev.currentTarget)),
        token: key.current,
        version: e.version,
      });
      if (result.entry_id) {
        navigate(rentalPath + '?entry=' + result.entry_id);
        return;
      }
      try {
        sessionStorage.setItem(lastKey, key.current);
      } catch {
        /* Tiket tetap bisa dibuka melalui tautan. */
      }
      navigate(rentalPath + '#tiket=' + key.current);
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  }
  return (
    <aside className="pe-register">
      <small>PENDAFTARAN</small>
      <h2>{e.fee ? money(e.fee) : 'Gratis'}</h2>
      <progress value={e.taken} max={e.capacity} />
      <p>
        <UsersRound size={16} />
        {e.capacity - e.taken} dari {e.capacity} tempat tersisa
      </p>
      {existing === undefined ? (
        <p>Memeriksa tiket…</p>
      ) : existing ? (
        <div className="pe-existing">
          <p>
            {entryState[existing.status]} · {existing.number}
          </p>
          <Link className="pe-action" to={rentalPath + '?entry=' + existing.id}>
            <Ticket size={16} /> Buka tiket saya
          </Link>
        </div>
      ) : e.state === 'open' && !e.past && e.taken < e.capacity ? (
        <form onSubmit={submit}>
          <label>
            Nama peserta
            <input name="name" required maxLength={100} autoComplete="name" defaultValue={user?.name} />
          </label>
          <label>
            Nomor HP
            <input
              name="phone"
              type="tel"
              required
              maxLength={24}
              autoComplete="tel"
              placeholder="08… atau +628…"
              defaultValue={user?.phone || ''}
            />
          </label>
          <label>
            Email (opsional)
            <input
              type="email"
              name="email"
              maxLength={180}
              autoComplete="email"
              defaultValue={user?.email || ''}
            />
          </label>
          <p>
            {e.fee
              ? 'Bayar lewat QRIS dan laporkan nomor transaksi dalam 30 menit atau sebelum event dimulai, mana yang lebih dulu. Admin akan memverifikasi pembayaran.'
              : 'Tiket langsung terkonfirmasi setelah mendaftar.'}
          </p>
          <label className="pe-agree">
            <input name="agree" type="checkbox" required />
            Saya menyetujui aturan event.
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="pe-action" disabled={busy}>
            {busy ? 'Mendaftarkan…' : e.fee ? 'Daftar & lihat QRIS' : 'Daftar gratis'}
            <ArrowRight size={17} />
          </button>
        </form>
      ) : (
        <strong>{offer(e)}</strong>
      )}
    </aside>
  );
}

function SavedTicket() {
  const [token] = useState(() => {
    try {
      return sessionStorage.getItem(lastKey);
    } catch {
      return null;
    }
  });
  return token ? <Link to={rentalPath + '#tiket=' + token}>Tiket terakhir →</Link> : null;
}
export function Events({ event }: { event: string }) {
  const [list, setList] = useState<GameEvent[]>();
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let live = true;
    publicEvents()
      .then((r) => {
        if (live) {
          setList(r);
          setError('');
        }
      })
      .catch((err) => {
        if (live) setError(message(err));
      });
    return () => {
      live = false;
    };
  }, [retry, event]);
  const selected = list?.find((e) => String(e.id) === event);
  const all = event === 'semua';
  return (
    <section className="pe-events">
      <div className="pe-nav">
        <Link to={all ? rentalPath : eventsPath}>← {all ? 'Rental PS' : 'Semua event'}</Link>
        <SavedTicket />
      </div>
      {error ? (
        <p role="alert">
          {error} <button onClick={() => setRetry((n) => n + 1)}>Coba lagi</button>
        </p>
      ) : !list ? (
        <p>Memuat event…</p>
      ) : selected ? (
        <div className="pe-detail">
          <article>
            <Cover event={selected} />
            <h1>{selected.title}</h1>
            <p>
              <CalendarDays size={18} />
              {eventDate(selected.starts)}
            </p>
            <p>
              <MapPin size={18} />
              {selected.location}
            </p>
            <div className="pe-copy">{selected.description}</div>
            <h2>
              <ScrollText />
              Aturan
            </h2>
            <div className="pe-copy">{selected.rules || 'Hubungi panitia untuk informasi aturan.'}</div>
            <h2>
              <Trophy />
              Hadiah
            </h2>
            <div className="pe-copy">{selected.prizes || 'Tidak ada hadiah yang diumumkan.'}</div>
          </article>
          <Join event={selected} key={selected.id} />
        </div>
      ) : (
        <>
          <small>HELLOMSPACE / GAME ROOM</small>
          <h1>Event Rental PS</h1>
          {!all && <p>Event ini sudah berakhir atau tidak tersedia.</p>}
          {!list.length && (
            <div className="pe-empty">
              <Trophy size={44} />
              <h2>Belum ada event mendatang</h2>
              <Link to={rentalPath}>Lihat jadwal rental →</Link>
            </div>
          )}
          <div className="pe-grid">
            {list.map((e) => (
              <Link key={e.id} className="pe-card" to={eventPath(e.id)}>
                <Cover event={e} />
                <div>
                  <p>
                    <CalendarDays size={16} />
                    {eventDate(e.starts)}
                  </p>
                  <h2>{e.title}</h2>
                  <p>
                    <MapPin size={16} />
                    {e.location}
                  </p>
                  <p>
                    <UsersRound size={16} />
                    {e.capacity - e.taken} slot tersisa
                  </p>
                  <strong>
                    Lihat detail <ArrowRight size={17} />
                  </strong>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

export function EventTicket({
  token,
  entry,
  help,
}: {
  token: string;
  entry: number;
  help: (s: string) => string;
}) {
  const [ticket, setTicket] = useState<EventReceipt>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const [copy, setCopy] = useState('');
  useEffect(() => {
    let live = true;
    if (busy) return;
    function load() {
      getEntry(token, entry)
        .then((r) => {
          if (live) setTicket(r);
        })
        .catch((err) => {
          if (live) setError(message(err));
        });
    }
    load();
    const timer = setInterval(() => {
      if (!document.hidden) load();
    }, 30000);
    return () => {
      clearInterval(timer);
      live = false;
    };
  }, [token, entry, busy, retry]);
  async function pay(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const ref = String(new FormData(e.currentTarget).get('reference')).trim();
    if (ref.length < 4) {
      setError('Periksa nomor transaksi.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      setTicket(await getEntry(token, entry, ref));
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="ps-ticket pe-ticket">
      <Link to={eventsPath}>← Event Rental PS</Link>
      {!ticket && !error && <p>Memuat tiket…</p>}
      {ticket && (
        <>
          <small>TIKET EVENT · {ticket.number}</small>
          <h1>{ticket.title}</h1>
          <strong>{entryState[ticket.status]}</strong>
          <p>
            {eventDate(ticket.starts)} · {ticket.location}
          </p>
          <h2>{ticket.fee ? money(ticket.fee) : 'Gratis'}</h2>
          {ticket.note && <p>Catatan admin · {ticket.note}</p>}
          {ticket.qr && ticket.hold_until && (
            <>
              <p>
                Bayar ke {ticket.merchant} dan laporkan sebelum {eventDate(ticket.hold_until)}. Pemindaian
                QRIS saja tidak mengirim laporan pembayaran.
              </p>
              <img src={ticket.qr} alt="QRIS untuk pembayaran event" />
              <a href={ticket.qr} download={'QRIS-' + ticket.number}>
                Unduh QRIS
              </a>
              <form onSubmit={pay}>
                <label>
                  Nomor transaksi dari aplikasi pembayaran
                  <input name="reference" minLength={4} maxLength={100} required />
                </label>
                <button className="ps-main" disabled={busy}>
                  Saya sudah bayar
                </button>
              </form>
            </>
          )}
          {ticket.status === 'expired' && (
            <p>
              Tempat sudah dilepas. Jika sudah membayar, hubungi admin dengan kode tiket sebelum mendaftar
              kembali.
            </p>
          )}
          {ticket.status === 'confirmed' && <p>Tunjukkan kode tiket kepada panitia saat hadir.</p>}
          {ticket.status === 'review' && <p>Admin sedang mencocokkan pembayaran. Jangan membayar ulang.</p>}
          {ticket.rules && (
            <details>
              <summary>Aturan event</summary>
              <div className="pe-copy">{ticket.rules}</div>
            </details>
          )}
          {token && (
            <>
              <p>Simpan tautan pribadi untuk mengecek tiket ini. Jangan bagikan ke orang lain.</p>
              <button
                onClick={() =>
                  navigator.clipboard
                    .writeText(location.href)
                    .then(() => setCopy('Tautan tersalin'))
                    .catch(() => setCopy('Salin alamat dari browser.'))
                }
              >
                {copy || 'Salin tautan tiket'}
              </button>
            </>
          )}
          <a href={help(ticket.number)} target="_blank" rel="noreferrer">
            Hubungi admin ↗
          </a>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <button
        onClick={() => {
          setError('');
          setRetry((n) => n + 1);
        }}
      >
        Perbarui status
      </button>
    </section>
  );
}
export function MyEventTickets() {
  const [rows, setRows] = useState<MyEntry[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    const load = () =>
      myEvents()
        .then((r) => {
          if (live) {
            setRows(r);
            setError('');
          }
        })
        .catch((err) => {
          if (live) setError(message(err));
        });
    void load();
    const refresh = () => {
      if (!document.hidden) void load();
    };
    window.addEventListener('focus', refresh);
    return () => {
      live = false;
      window.removeEventListener('focus', refresh);
    };
  }, []);
  return (
    <section className="mb-panel">
      <div className="mb-line">
        <h2>Tiket event</h2>
        <Link to={eventsPath}>
          Lihat event <ArrowRight size={16} />
        </Link>
      </div>
      {error && <p role="alert">{error}</p>}
      {!rows.length && !error && <p>Tiket event yang kamu daftar saat masuk akan muncul di sini.</p>}
      {rows.map((r) => (
        <Link className="mb-booking" key={r.id} to={rentalPath + '?entry=' + r.id}>
          <Ticket />
          <div>
            <strong>{r.title}</strong>
            <p>{eventDate(r.starts)}</p>
            <small>{r.number}</small>
          </div>
          <div>
            <strong>{entryState[r.status]}</strong>
          </div>
          <ArrowRight size={17} />
        </Link>
      ))}
    </section>
  );
}
