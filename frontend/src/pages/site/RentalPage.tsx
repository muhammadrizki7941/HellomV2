import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  Gamepad2,
  House,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
  TicketPercent,
  X,
} from 'lucide-react';
import { usePageMeta } from '@/components/site/PageHero';
import { getSessionUser, getToken } from '@/services/api/client';
import type { HellomUser } from '@/services/api/auth';
import { RentalControllerArt } from '@/components/site/ServiceRooms';
import { COMPANY_INFO, formatCompanyAddress } from '@/lib/companyInfo';
import {
  adminPost,
  memberPath,
  memberSummary,
  rewardName,
  bookMember,
  memberReceipt,
  type RentalMember,
  type Voucher,
  dateTime,
  guest,
  label,
  message,
  money,
  photo,
  rentalPath,
  slots,
  statusUrl,
  tokenKey,
  type Availability,
  type Mode,
  type Receipt,
  type Slot,
} from '@/services/api/rental';
import './rental.css';
import { Events, EventTicket } from './RentalEvents';
import { eventsPath } from '@/services/api/rentalEvents';
import { Trophy } from 'lucide-react';

const contact = (number = '') =>
  'https://wa.me/' +
  COMPANY_INFO.whatsapp.replace(/\D/g, '') +
  '?text=' +
  encodeURIComponent('Halo Hellomspace, saya ingin bertanya tentang rental PS ' + number);
const minuteNow = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 16);
const lastOrder = 'hellom-rental-last';

function Ticket({ secret, booking }: { secret?: string; booking?: number }) {
  const [order, setOrder] = useState<Receipt>();
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [left, setLeft] = useState(0);
  const [copy, setCopy] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let live = true;
    const refresh = () =>
      (booking ? memberReceipt(booking) : guest('status', { token: secret }))
        .then((data) => {
          if (live) {
            setOrder(data);
            setError('');
            setLeft(data.remaining);
          }
        })
        .catch((e) => {
          if (live) setError(message(e));
        });
    void refresh();
    const id = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 30000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [secret, booking, retry]);
  useEffect(() => {
    if (order?.status !== 'held') return;
    const end = Date.now() + order.remaining * 1000;
    const id = setInterval(() => {
      const remain = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(remain);
      if (!remain) {
        clearInterval(id);
        setRetry((n) => n + 1);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [order]);
  async function report(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (secret) form.set('token', secret);
    form.set('paid_at', String(form.get('paid_at')).replace('T', ' '));
    setError('');
    setSending(true);
    try {
      setOrder(await (booking ? memberReceipt(booking, form) : guest('report', form)));
      setRetry((n) => n + 1);
      window.scrollTo(0, 0);
    } catch (err) {
      setError(message(err));
    } finally {
      setSending(false);
    }
  }
  async function copyValue(value: string, note: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopy(note);
    } catch {
      setCopy('Salin langsung dari bilah alamat atau rincian pesanan.');
    }
  }
  const b = order;
  return (
    <section className="ps-ticket">
      <Link to={booking ? memberPath : rentalPath}>← {booking ? 'Rental saya' : 'Kembali ke rental'}</Link>
      {b && (
        <>
          <div className="ps-line">
            <small>
              {b.number} {b.demo ? ' · DEMO' : ''}
            </small>
            <button type="button" aria-label="Perbarui status" onClick={() => setRetry((n) => n + 1)}>
              <RefreshCw size={16} />
            </button>
          </div>
          <h1>{label[b.status]}</h1>
          <p>
            {b.unit_name} · {b.mode === 'home' ? 'Bawa pulang' : b.station} · {label[b.payment]}
          </p>
          <p>
            {dateTime(b.starts)} — {dateTime(b.ends)} WIB
          </p>
          <p>
            Sewa {money(b.total - b.deposit)} · Deposit {money(b.deposit)}{' '}
            {b.deposit_returned ? '(dikembalikan)' : ''}
          </p>
          {!!b.gift_minutes && (
            <p>
              {b.payment === 'voucher' ? 'Gratis main' : 'Tambahan'} {b.gift_minutes} menit · Voucher member
            </p>
          )}
          <div className="ps-line">
            <strong>{money(b.total)}</strong>
            {b.total > 0 && (
              <button onClick={() => copyValue(String(b.total), 'Nominal disalin')}>Salin nominal</button>
            )}
          </div>
          {b.extra > 0 && <p>Perpanjangan dibayar terpisah di tempat · {money(b.extra)}</p>}
          {secret && (
            <button onClick={() => copyValue(statusUrl(secret), 'Tautan privat disalin')}>
              Salin tautan privat
            </button>
          )}
          <p role="status">
            {copy ||
              (booking
                ? 'Booking tersimpan di akun member kamu.'
                : 'Simpan tautan ini untuk mengecek status. Jangan bagikan ke orang lain.')}
          </p>
          {getToken() && <Link to={memberPath}>Lihat stempel & voucher →</Link>}
          {b.status === 'held' && left > 0 && (
            <>
              <h2>
                Sisa waktu {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
              </h2>
              {b.demo ? (
                <p className="ps-warning">
                  Simulasi lokal. Jangan transfer uang. Kamu bisa mencoba melaporkan pembayaran tanpa QRIS.
                </p>
              ) : (
                b.qr && (
                  <>
                    <p>
                      Pindai QRIS dan pastikan penerima <b>{b.merchant}</b>. Masukkan nominal persis seperti
                      di atas.
                    </p>
                    <a className="ps-qr" href={b.qr} download={'QRIS-' + b.number}>
                      <img src={b.qr} alt="QRIS merchant" />
                      Unduh QRIS
                    </a>
                    <p>Satu HP? Unduh QRIS lalu buka dari galeri di aplikasi pembayaran yang mendukungnya.</p>
                  </>
                )
              )}
            </>
          )}
          {b.status === 'expired' && (
            <p>
              Slot sudah dilepas. Jangan membayar lagi. Jika uang sudah dikirim, laporkan untuk diperiksa
              admin.
            </p>
          )}
          {['held', 'expired'].includes(b.status) && (
            <form onSubmit={report}>
              <label>
                Waktu pembayaran (WIB)
                <input name="paid_at" required type="datetime-local" defaultValue={minuteNow()} />
              </label>
              <label>
                Nomor transaksi / RRN (opsional)
                <input name="reference" maxLength={100} />
              </label>
              <label>
                Bukti privat (opsional, maks. 1,5 MB)
                <input name="proof" type="file" accept="image/png,image/jpeg,image/webp" />
              </label>
              <button disabled={sending} className="ps-main">
                {sending ? 'Mengirim…' : 'Saya sudah bayar'}
              </button>
            </form>
          )}
          {b.status === 'review' && (
            <p>
              Slot ditahan selama pemeriksaan. Jika belum ada konfirmasi hingga {dateTime(b.hold_until!)} WIB,
              hubungi admin. Jangan bayar lagi.
            </p>
          )}
          {b.payment === 'clarify' && (
            <p>
              Admin memerlukan informasi tambahan. Hubungi admin dengan kode pesanan dan referensi transaksi.
            </p>
          )}
          {b.status === 'conflict' && (
            <p>
              Jadwal belum terjamin. Hubungi admin untuk pengecekan, perubahan jadwal atau pengembalian dana.
            </p>
          )}
          <p>{b.terms}</p>
          <a href={contact(b.number)} target="_blank" rel="noreferrer">
            Hubungi admin ↗
          </a>
        </>
      )}
      {error && (
        <p role="alert">
          {error} <button onClick={() => setRetry((n) => n + 1)}>Coba lagi</button>
        </p>
      )}
      {!b && !error && <p>Memeriksa pesanan…</p>}
    </section>
  );
}

function Checkout({
  unit,
  data,
  mode,
  close,
  onBooked,
  voucher,
  member,
}: {
  unit: Slot;
  data: Availability;
  mode: Mode;
  close: () => void;
  onBooked?: (code: string) => void;
  voucher?: Voucher;
  member: boolean;
}) {
  const profile = member ? getSessionUser<HellomUser>() : null;
  const dialog = useRef<HTMLDialogElement>(null);
  const [token] = useState(tokenKey);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    const body = {
      ...fields,
      mode,
      token,
      total: unit.total,
      unit_id: unit.id,
      starts: data.starts,
      duration: unit.duration,
      voucher_id: voucher?.id,
    };
    setSending(true);
    setError('');
    try {
      if (onBooked) {
        const result = await adminPost<Receipt>('walkin', body);
        onBooked(result.number);
      } else {
        if (member) await bookMember(body);
        else await guest('book', body);
        try {
          sessionStorage.setItem(lastOrder, token);
        } catch {
          /* The URL still works without session storage. */
        }
        navigate(rentalPath + '#pesanan=' + token);
      }
    } catch (err) {
      setError(message(err));
      setSending(false);
    }
  }
  return (
    <dialog
      className="ps-checkout"
      data-lenis-prevent=""
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        if (!sending) close();
      }}
    >
      <div className="ps-line">
        <h2>{unit.name}</h2>
        <button type="button" disabled={sending} aria-label="Kembali ke jadwal" onClick={close}>
          <X />
        </button>
      </div>
      <p>
        {dateTime(data.starts)} — {dateTime(data.ends)} WIB
      </p>
      <p>
        {unit.duration > 0 && (
          <>
            {unit.duration} {mode === 'home' ? 'hari' : 'jam'} × {money(unit.rate)} · Deposit{' '}
            {money(unit.deposit)}
          </>
        )}
        {voucher && <strong> {rewardName(voucher)}</strong>}
      </p>
      <div className="ps-line">
        Total<strong>{money(unit.total)}</strong>
      </div>
      <form onSubmit={submit}>
        <label>
          Nama
          <input
            required
            name="name"
            maxLength={100}
            autoComplete="name"
            defaultValue={profile?.name?.slice(0, 100)}
          />
        </label>
        <label>
          Nomor HP
          <input
            required
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            name="phone"
            defaultValue={profile?.phone?.replace(/^62/, '+62') || ''}
            placeholder="08… atau +628…"
            maxLength={25}
          />
        </label>
        <label>
          Email (opsional)
          <input
            name="email"
            type="email"
            autoComplete="email"
            maxLength={180}
            defaultValue={profile?.email || ''}
          />
        </label>
        {onBooked && (
          <label>
            Email akun member untuk stempel (opsional)
            <input type="email" name="member_email" maxLength={255} />
          </label>
        )}
        {member && unit.total > 0 && <p>Setelah sewa selesai, kamu mendapat 1 stempel.</p>}
        <p>{data.terms}</p>
        <label className="ps-agree">
          <input type="checkbox" name="agree" required />
          {onBooked
            ? 'Pembayaran tunai sudah diterima dan syarat disetujui'
            : 'Saya setuju dengan ketentuan sewa'}
        </label>
        {unit.demo ? (
          <p className="ps-warning">Demo lokal · Gunakan data contoh. Tidak ada pembayaran nyata.</p>
        ) : null}
        {error && <p role="alert">{error}</p>}
        <button disabled={sending} className="ps-main">
          {sending
            ? 'Menyimpan…'
            : onBooked
              ? 'Catat booking tunai'
              : unit.total === 0
                ? 'Booking gratis'
                : unit.demo
                  ? 'Coba booking demo'
                  : 'Lanjut ke QRIS'}{' '}
          <ArrowRight size={18} />
        </button>
      </form>
    </dialog>
  );
}

export function RentalPicker({ onBooked }: { onBooked?: (code: string) => void }) {
  const { search } = useLocation();
  const member = !onBooked && !!getToken();
  const [wallet, setWallet] = useState<RentalMember>();
  const [walletError, setWalletError] = useState('');
  const [voucherId, setVoucherId] = useState(() =>
    member ? Number(new URLSearchParams(search).get('voucher')) || 0 : 0,
  );
  const [mode, setMode] = useState<Mode>('onsite');
  const [duration, setDuration] = useState(2);
  const [starts, setStarts] = useState('');
  const [data, setData] = useState<Availability>();
  const [selected, setSelected] = useState<Slot>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const home = mode === 'home';
  const voucher = home ? undefined : wallet?.vouchers.find((v) => v.id === voucherId);
  const free = voucher?.kind === 'free';
  useEffect(() => {
    if (!member) return;
    let live = true;
    memberSummary()
      .then((r) => {
        if (live) {
          setWallet(r);
          setWalletError('');
        }
      })
      .catch((e) => {
        if (live) setWalletError(message(e));
      });
    return () => {
      live = false;
    };
  }, [member, retry]);
  const current = starts || data?.starts || '';
  useEffect(() => {
    if (selected) return;
    const refresh = () => {
      if (!document.hidden) setRetry((n) => n + 1);
    };
    const timer = setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [selected]);
  useEffect(() => {
    let live = true;
    setBusy(true);
    setError('');
    slots(mode, duration, starts, voucher?.id)
      .then((result) => {
        if (live) setData(result);
      })
      .catch((e) => {
        if (live) setError(message(e));
      })
      .finally(() => {
        if (live) setBusy(false);
      });
    return () => {
      live = false;
    };
  }, [mode, duration, starts, retry, voucher?.id]);
  function changeMode(value: Mode) {
    if (mode === value) return;
    setMode(value);
    setDuration(value === 'home' ? 1 : 2);
    setStarts(current);
  }
  return (
    <section className="ps-picker">
      <div className="ps-controls">
        {!onBooked && (
          <div className="ps-club">
            <TicketPercent size={22} />
            {member ? (
              <>
                <Link to={memberPath}>Member Rental PS {wallet && '· ' + wallet.balance + ' stempel'} →</Link>
                {!home && !!wallet?.vouchers.length && (
                  <select
                    aria-label="Gunakan voucher"
                    value={voucherId}
                    onChange={(e) => {
                      setVoucherId(Number(e.target.value));
                      setStarts('');
                    }}
                  >
                    <option value={0}>Tanpa voucher</option>
                    {wallet.vouchers.map((v) => (
                      <option key={v.id} value={v.id}>
                        {rewardName(v)} · s.d. {dateTime(v.expires)}
                      </option>
                    ))}
                  </select>
                )}
                {home && <small>Voucher berlaku untuk main di tempat.</small>}
                {!home && !!voucherId && !voucher && (
                  <button onClick={() => setVoucherId(0)}>
                    {wallet || walletError
                      ? 'Voucher tidak tersedia. Lanjut tanpa voucher'
                      : 'Memuat voucher…'}
                  </button>
                )}
                {walletError && <small>{walletError}</small>}
              </>
            ) : (
              <>
                <strong>Kumpulkan stempel untuk main gratis</strong>
                <Link to="/login" onClick={() => localStorage.setItem('hellom_intended_url', rentalPath)}>
                  Masuk sebagai member →
                </Link>
              </>
            )}
          </div>
        )}
        <div className="ps-tabs" role="group" aria-label="Cara sewa">
          <button aria-pressed={!home} onClick={() => changeMode('onsite')}>
            <Gamepad2 />
            Main di tempat
          </button>
          <button aria-pressed={home} onClick={() => changeMode('home')}>
            <House />
            Bawa pulang
          </button>
        </div>
        {onBooked && (
          <button type="button" className="ps-now" onClick={() => setStarts(minuteNow().replace('T', ' '))}>
            Gunakan waktu sekarang
          </button>
        )}
        <div className="ps-schedule">
          <label>
            <span>
              <CalendarDays />
              {home ? 'Tanggal ambil' : 'Tanggal main'}
            </span>
            <input
              type="date"
              min={data?.today}
              value={current.slice(0, 10)}
              onChange={(e) => setStarts(e.target.value ? e.target.value + ' ' + current.slice(11) : '')}
            />
          </label>
          <label>
            <span>
              <Clock3 />
              {home ? 'Ambil' : 'Mulai'} · WIB
            </span>
            <input
              type="time"
              value={current.slice(11, 16)}
              onChange={(e) => setStarts(e.target.value ? current.slice(0, 10) + ' ' + e.target.value : '')}
            />
          </label>
          <div>
            <span>
              Durasi {home ? '· 24 jam / hari' : voucher && !free ? '· +' + voucher.minutes + ' menit' : ''}
            </span>
            {free ? (
              <div className="ps-counter">
                <b>{voucher.minutes} menit gratis</b>
              </div>
            ) : (
              <div className="ps-counter">
                <button
                  aria-label="Kurangi durasi"
                  disabled={duration === 1}
                  onClick={() => {
                    setStarts(current);
                    setDuration(duration - 1);
                  }}
                >
                  <Minus />
                </button>
                <b>
                  {duration} {home ? 'hari' : 'jam'}
                </b>
                <button
                  aria-label="Tambah durasi"
                  disabled={duration === 14}
                  onClick={() => {
                    setStarts(current);
                    setDuration(duration + 1);
                  }}
                >
                  <Plus />
                </button>
              </div>
            )}
          </div>
        </div>
        {data && !error && (
          <div className="ps-summary">
            <span>
              Buka {String(data.opens).padStart(2, '0')}.00 – {data.closes}.00 WIB
            </span>
            <b>
              {busy ? 'Mengecek…' : (home ? 'Kembali' : 'Selesai') + ' · ' + dateTime(data.ends) + ' WIB'}
            </b>
          </div>
        )}
      </div>
      {error ? (
        <p role="alert">
          {error}{' '}
          <button
            onClick={() => {
              setStarts('');
              setRetry((n) => n + 1);
            }}
          >
            Cari jadwal terdekat
          </button>
        </p>
      ) : (
        data && (
          <>
            <div className="ps-line ps-results">
              <h2>Pilih konsol</h2>
              <button onClick={() => setRetry((n) => n + 1)} disabled={busy}>
                <RefreshCw size={15} />
                {busy
                  ? 'Mengecek…'
                  : data.units.filter((u) => u.available).length + ' dari ' + data.units.length + ' tersedia'}
              </button>
            </div>
            {data.units.some((u) => u.demo) && (
              <p className="ps-demo">Unit bertanda DEMO memakai harga contoh dan simulasi pembayaran.</p>
            )}
            <div className="ps-grid" aria-busy={busy}>
              {data.units.map((unit) => (
                <article key={unit.id}>
                  <div className="ps-art">
                    {unit.photo ? <img alt={unit.name} src={photo(unit)} /> : <RentalControllerArt />}
                    <span className={unit.available ? 'ps-free' : ''}>
                      {unit.available ? 'Tersedia' : 'Tidak tersedia'}
                    </span>
                    {unit.demo ? <small>DEMO</small> : null}
                  </div>
                  <div className="ps-details">
                    <h3>{unit.name}</h3>
                    <p>
                      {unit.pads} stik {unit.station ? ' · ' + unit.station : ''} · {unit.equipment}
                    </p>
                    <div className="ps-price">
                      <strong>{money(unit.rate)}</strong> / {unit.station ? 'jam' : 'hari'}
                    </div>
                    {!unit.station && <p>Deposit {money(unit.deposit)}</p>}
                    {unit.available ? (
                      onBooked || unit.demo || data.payment_ready || free ? (
                        <button
                          disabled={
                            busy ||
                            (!home && !!voucherId && !voucher) ||
                            unit.gift_minutes !== (voucher?.minutes ?? 0)
                          }
                          className="ps-main"
                          onClick={() => setSelected(unit)}
                        >
                          Pilih · {money(unit.total)}
                          <ArrowRight size={18} />
                        </button>
                      ) : (
                        <a href={contact()}>QRIS belum aktif · Hubungi admin</a>
                      )
                    ) : (
                      <div className="ps-alt">
                        {unit.alternatives.length ? 'Jadwal lain' : 'Coba tanggal lain'}
                        {unit.alternatives.map((time) => (
                          <button key={time} onClick={() => setStarts(time)}>
                            {dateTime(time)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
            {!data.units.length && <p>Belum ada konsol untuk mode ini.</p>}
            <p className="ps-terms">{data.terms}</p>
            {selected && (
              <Checkout
                member={member}
                voucher={voucher}
                unit={selected}
                data={data}
                mode={mode}
                close={() => {
                  setSelected(undefined);
                  setRetry((n) => n + 1);
                }}
                onBooked={onBooked}
              />
            )}
          </>
        )
      )}
      {!data && busy && <p>Mencari jadwal tersedia…</p>}
    </section>
  );
}

export default function RentalPage() {
  const { hash, search } = useLocation();
  const event = new URLSearchParams(search).get('event');
  const eventToken = hash.match(/^#tiket=([A-Za-z0-9]{64})$/)?.[1] || '';
  const entry = eventToken ? 0 : Number(new URLSearchParams(search).get('entry')) || 0;
  const booking = Number(new URLSearchParams(search).get('booking')) || undefined;
  const secret = hash.match(/^#pesanan=([A-Za-z0-9]{64})$/)?.[1];
  const [last, setLast] = useState('');
  usePageMeta(
    'Rental PS',
    'Main di tempat atau sewa konsol harian di Hellomspace, Lampung Utara.',
    rentalPath,
  );
  useEffect(() => {
    window.scrollTo(0, 0);
    try {
      setLast(sessionStorage.getItem(lastOrder) || '');
    } catch {
      /* Optional shortcut. */
    }
  }, [hash, search]);
  return (
    <div className="ps-page">
      {eventToken || entry ? (
        <EventTicket token={eventToken} entry={entry} key={eventToken || entry} help={contact} />
      ) : event ? (
        <Events event={event} />
      ) : secret || booking ? (
        <Ticket key={secret || booking} secret={secret} booking={secret ? undefined : booking} />
      ) : (
        <>
          <header className="ps-hero">
            <div>
              <small>
                <Gamepad2 size={19} /> HELLOMSPACE / GAME ROOM
              </small>
              <h1>
                Rental <em>PS3.</em>
              </h1>
              <p>Main bareng di sini atau sewa harian untuk dibawa pulang.</p>
              <a
                href={
                  'https://www.google.com/maps/search/?api=1&query=' +
                  encodeURIComponent(formatCompanyAddress())
                }
                target="_blank"
                rel="noreferrer"
              >
                <MapPin size={16} /> Abung Semuli, Lampung Utara ↗
              </a>
              <div>
                <Link className="pe-entry" to={eventsPath}>
                  <Trophy size={18} /> Event & turnamen <ArrowRight size={16} />
                </Link>
              </div>
            </div>
          </header>
          {last && (
            <Link className="ps-last" to={'#pesanan=' + last}>
              Lihat pesanan terakhir →
            </Link>
          )}
          <RentalPicker />
          <a href={contact()} target="_blank" rel="noreferrer">
            Butuh bantuan? Hubungi admin ↗
          </a>
        </>
      )}
    </div>
  );
}
