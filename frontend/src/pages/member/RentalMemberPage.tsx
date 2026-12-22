import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  Gamepad2,
  Gift,
  RefreshCw,
  Star,
  Ticket,
  Timer,
} from 'lucide-react';
import { ServiceArtwork } from '@/components/site/ServiceArtwork';
import {
  claimReward,
  memberPath,
  memberSummary,
  dateTime,
  label,
  message,
  money,
  rentalPath,
  rewardName,
  type RentalMember,
  type Reward,
} from '@/services/api/rental';
import './member.css';
import { MyEventTickets } from '@/pages/site/RentalEvents';

export function useRentalMember() {
  const [data, setData] = useState<RentalMember>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  const refresh = useCallback(async () => {
    const id = ++seq.current;
    setBusy(true);
    try {
      const result = await memberSummary();
      if (seq.current === id) {
        setData(result);
        setError('');
      }
    } catch (e) {
      if (seq.current === id) setError(message(e));
    } finally {
      if (seq.current === id) setBusy(false);
    }
  }, []);
  useEffect(() => {
    void refresh();
    const sync = () => {
      if (!document.hidden) void refresh();
    };
    window.addEventListener('focus', sync);
    const timer = setInterval(sync, 60000);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', sync);
    };
  }, [refresh]);
  return { data, busy, error, refresh };
}

type RentalSummaryProps = { data?: RentalMember; compact?: boolean; error?: string };
export function StampCard({ data, compact = false, error }: RentalSummaryProps) {
  const balance = data?.balance ?? 0;
  const next = data?.offers.find((o) => o.cost > balance) ?? data?.offers.at(-1);
  const total = next?.cost ?? 0;
  const ready = data?.offers.some((o) => o.cost <= balance);
  return (
    <section className="mb-pass">
      <div className="mb-orbit" aria-hidden="true">
        <ServiceArtwork service="rental" />
      </div>
      <div className="mb-kicker">
        <Gamepad2 size={18} /> Rental PS <span>Member</span>
      </div>
      <h2>{data ? balance : '–'} stempel</h2>
      {total > 0 && total <= 10 ? (
        <div className="mb-stamps" aria-hidden="true">
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={i < balance ? 'is-stamped' : ''}>
              <Star fill="currentColor" size={14} />
            </span>
          ))}
        </div>
      ) : (
        total > 0 && <progress max={total} value={Math.min(balance, total)} />
      )}
      <p>
        {!data
          ? error
            ? 'Saldo stempel belum tersedia.'
            : 'Memeriksa stempel…'
          : ready
            ? 'Stempelmu sudah bisa ditukar.'
            : next
              ? total - balance + ' stempel lagi untuk ' + rewardName(next).toLowerCase() + '.'
              : 'Satu stempel untuk setiap sewa berbayar yang selesai.'}
      </p>
      <div className="mb-pass-actions">
        <Link className="mb-button" to={compact ? memberPath : rentalPath}>
          {compact ? 'Lihat voucher' : 'Booking PS'} <ArrowRight size={16} />
        </Link>
        <span>
          <Ticket size={16} />
          {data?.vouchers.length ?? '–'} voucher
        </span>
      </div>
    </section>
  );
}
export function BookingList({ data, compact = false, error }: RentalSummaryProps) {
  const list = data?.bookings || [];
  const current = list
    .filter((b) => ['held', 'review', 'conflict', 'confirmed', 'playing'].includes(b.status))
    .sort((a, b) => a.starts.localeCompare(b.starts));
  const rows = compact
    ? (current.length ? current : list).slice(0, 2)
    : [...current, ...list.filter((b) => !current.includes(b))];
  return (
    <section className="mb-panel">
      <div className="mb-line">
        <h2>{compact ? 'Rental saya' : 'Riwayat booking'}</h2>
        <Link to={compact ? memberPath : rentalPath}>
          {compact ? 'Lihat semua' : 'Booking baru'} <ArrowUpRight size={16} />
        </Link>
      </div>
      {!data ? (
        <p>{error ? 'Riwayat sewa belum tersedia.' : 'Memuat riwayat sewa…'}</p>
      ) : !rows.length ? (
        <div className="mb-empty">
          <CalendarClock />
          <div>
            <strong>Belum ada booking</strong>
            <p>Pilih konsol dan waktu main untuk mulai mengumpulkan stempel.</p>
          </div>
          <Link className="mb-button" to={rentalPath}>
            Cek jadwal
          </Link>
        </div>
      ) : (
        rows.map((b) => (
          <Link className="mb-booking" key={b.id} to={rentalPath + '?booking=' + b.id}>
            <Gamepad2 />
            <div>
              <strong>
                {b.unit_name} {b.demo ? '· Demo' : ''}
              </strong>
              <p>
                {dateTime(b.starts)} – {dateTime(b.ends)} WIB
              </p>
              <small>
                {b.number} · {b.mode === 'home' ? 'Bawa pulang' : 'Main di tempat'}
                {b.gift_minutes > 0 ? ' · ' + b.gift_minutes + ' menit hadiah' : ''}
              </small>
            </div>
            <div>
              <strong>{money(b.total + b.extra)}</strong>
              <p>{label[b.status]}</p>
            </div>
            <ArrowUpRight size={17} />
          </Link>
        ))
      )}
    </section>
  );
}
export default function RentalMemberPage() {
  const { data, error, busy, refresh } = useRentalMember();
  const [working, setWorking] = useState(false);
  const [choice, setChoice] = useState<Reward>();
  const [notice, setNotice] = useState('');
  const key = useRef('');
  const confirmation = useRef<HTMLDivElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const panel = notice ? feedback.current : confirmation.current;
    if (!panel) return;
    panel.focus({ preventScroll: true });
    panel.scrollIntoView({ block: 'center' });
  }, [choice, notice]);
  async function confirm() {
    if (!choice || working) return;
    setWorking(true);
    setNotice('');
    try {
      await claimReward(choice, key.current);
      setNotice(rewardName(choice) + ' berhasil diklaim. Pilih Gunakan untuk menentukan jadwal.');
      setChoice(undefined);
    } catch (e) {
      setNotice(message(e));
    } finally {
      await refresh();
      setWorking(false);
    }
  }
  return (
    <div className="mb-space">
      <header className="mb-line">
        <h1>Member Rental PS</h1>
        <button onClick={() => void refresh()} disabled={busy}>
          <RefreshCw size={16} /> Segarkan
        </button>
      </header>
      {error && <p role="alert">{error}</p>}
      <div className="mb-membership">
        <StampCard data={data} error={error} />
        <section className="mb-panel">
          <div className="mb-line">
            <h2>Tukar stempel</h2>
            <Gift size={20} />
          </div>
          {data && !data.offers.length && <p>Belum ada hadiah aktif.</p>}
          {data?.offers.map((r) => (
            <div key={r.id} className="mb-offer">
              {r.kind === 'free' ? <Gamepad2 /> : <Timer />}
              <div>
                <strong>{rewardName(r)}</strong>
                <p>
                  {r.cost} stempel · Berlaku {r.days} hari
                </p>
                <small>
                  {r.kind === 'free' ? 'Sesi gratis tanpa pembayaran' : 'Tambahan durasi sewa berbayar'}
                </small>
              </div>
              <button
                className="mb-button"
                disabled={working || data.balance < r.cost}
                onClick={() => {
                  setChoice(r);
                  key.current = crypto.randomUUID();
                  setNotice('');
                }}
              >
                {r.cost > data.balance ? 'Kurang ' + (r.cost - data.balance) : 'Klaim'}
              </button>
            </div>
          ))}
          <p>
            Setiap sewa berbayar yang selesai mendapat 1 stempel. Gunakan satu voucher per booking main di
            tempat.
          </p>
        </section>
      </div>
      {choice && (
        <div
          className="mb-confirm"
          ref={confirmation}
          tabIndex={-1}
          role="group"
          aria-label="Konfirmasi penukaran"
        >
          <strong>
            Tukar {choice.cost} stempel untuk {rewardName(choice).toLowerCase()}?
          </strong>
          <p>
            Voucher berlaku {choice.days} hari sejak diklaim. Stempel yang ditukar tidak bisa dikembalikan.
          </p>
          <button disabled={working} className="mb-button" onClick={() => void confirm()}>
            {working ? 'Menukar…' : 'Ya, tukar stempel'}
          </button>
          <button disabled={working} onClick={() => setChoice(undefined)}>
            Batal
          </button>
        </div>
      )}
      {notice && (
        <div role="status" className="mb-confirm" ref={feedback} tabIndex={-1}>
          {notice}
        </div>
      )}
      <section className="mb-panel">
        <div className="mb-line">
          <h2>Voucher saya</h2>
          <Ticket size={21} />
        </div>
        {data && !data.vouchers.length && (
          <p>Voucher yang kamu klaim atau terima dari admin akan muncul di sini.</p>
        )}
        <div className="mb-wallet">
          {data?.vouchers.map((v) => (
            <div className="mb-coupon" key={v.id}>
              <div>
                <small>{v.cost ? 'HASIL PENUKARAN' : 'HADIAH ADMIN'}</small>
                <strong>{rewardName(v)}</strong>
                <p>Berlaku sampai {dateTime(v.expires)} WIB</p>
              </div>
              <Link to={rentalPath + '?voucher=' + v.id}>
                Gunakan <ArrowRight size={16} />
              </Link>
            </div>
          ))}
        </div>
      </section>
      <MyEventTickets />
      <BookingList data={data} error={error} />
    </div>
  );
}
