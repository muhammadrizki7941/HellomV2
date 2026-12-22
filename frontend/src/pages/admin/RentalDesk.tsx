import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, RefreshCw } from 'lucide-react';
import { RentalPicker } from '@/pages/site/RentalPage';
import {
  adminPost,
  dashboard,
  dateTime,
  label,
  message,
  money,
  photo,
  proof,
  rentalPath,
  rewardName,
  type Reward,
  statusUrl,
  type Dashboard,
  type Inventory,
  type Booking,
} from '@/services/api/rental';
import './rental-desk.css';
import RentalDirectory from './RentalDirectory';
import EventDesk from './EventDesk';

type Save = (path: string, data: object) => Promise<boolean>;
const field = (form: FormData, name: string) => String(form.get(name) || '').replace('T', ' ');
const dateInput = (v: string) => v.slice(0, 16).replace(' ', 'T');
const tabs = [
  'Kalender',
  'Perlu dicek',
  'Booking tunai',
  'Unit & servis',
  'Pengaturan & QRIS',
  'Member & voucher',
  'Daftar member',
  'Event & peserta',
];
const actions: Record<string, string> = {
  verify: 'Verifikasi QRIS',
  clarify: 'Minta klarifikasi',
  reject: 'Tolak pembayaran',
  start: 'Mulai / serahkan',
  finish: 'Catat kembali',
  extend: 'Perpanjang',
  reschedule: 'Pindah jadwal / unit',
  cancel: 'Batalkan',
  noshow: 'Tidak hadir',
  refund: 'Catat refund',
  deposit: 'Deposit sudah kembali',
  recover: 'Ganti tautan privat',
};

function Order({ b, data, save }: { b: Booking; data: Dashboard; save: Save }) {
  const [action, setAction] = useState('');
  const [image, setImage] = useState('');
  const [error, setError] = useState('');
  const paid = ['cash', 'verified', 'voucher'].includes(b.payment);
  const options: string[] = [];
  if (['reported', 'clarify'].includes(b.payment)) options.push('verify', 'clarify', 'reject');
  if (b.status === 'confirmed') options.push('start', 'noshow');
  if (b.status === 'playing') options.push('finish');
  if (['playing', 'confirmed'].includes(b.status)) options.push('extend');
  if (paid && ['confirmed', 'conflict'].includes(b.status)) options.push('reschedule');
  if (['confirmed', 'held', 'block'].includes(b.status)) options.push('cancel');
  if (paid && b.payment !== 'voucher' && ['confirmed', 'conflict', 'cancelled', 'noshow'].includes(b.status))
    options.push('refund');
  if (paid && b.deposit && !b.deposit_returned && ['returned', 'cancelled', 'noshow'].includes(b.status))
    options.push('deposit');
  if (b.status !== 'block' && b.mode !== 'service') options.push('recover');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const payload = {
      action,
      ...Object.fromEntries(form),
      ...(form.has('starts') ? { starts: field(form, 'starts') } : {}),
    };
    if (await save(b.id + '/action', payload)) setAction('');
  }
  return (
    <article className="rd-order">
      <div className="rd-row">
        <strong>
          {b.number} · {b.unit_name} {b.demo ? '· DEMO' : ''}
        </strong>
        <b>
          {label[b.status]} · {label[b.payment]}
        </b>
      </div>
      <p>
        {dateTime(b.starts)} – {dateTime(b.ends)} WIB ·{' '}
        {b.mode === 'home' ? 'Bawa pulang' : b.station || 'Servis'} · Termasuk jeda hingga{' '}
        {dateTime(b.release_at)}
      </p>
      {b.late ? (
        <p role="alert">Terlambat kembali. Cek jadwal berikutnya untuk unit dan stasiun ini.</p>
      ) : null}
      {b.member_id && (
        <p>
          Member #{b.member_id}{' '}
          {b.gift_minutes > 0 &&
            ' · ' + rewardName({ kind: b.payment === 'voucher' ? 'free' : 'bonus', minutes: b.gift_minutes })}
        </p>
      )}
      {b.affected && (
        <p role="alert">
          Jadwal berikutnya · {b.affected.number} mulai {dateTime(b.affected.starts)} WIB.
        </p>
      )}
      {b.overdue && b.payment !== 'verified' ? (
        <p role="alert">Melewati batas pemeriksaan 30 menit.</p>
      ) : null}
      {b.name && (
        <>
          <p>
            {b.name} ·{' '}
            <a href={'https://wa.me/' + b.phone} target="_blank" rel="noreferrer">
              +{b.phone} ↗
            </a>{' '}
            · {b.email || 'Tanpa email'}
          </p>
          <p>
            {money(b.total)} termasuk deposit {money(b.deposit)} {b.deposit_returned ? '(dikembalikan)' : ''}{' '}
            {b.extra > 0 ? ' · Tambahan tunai ' + money(b.extra) : ''}
          </p>
        </>
      )}
      {b.note && <p>Catatan · {b.note}</p>}
      {b.reported && (
        <div className="rd-check">
          <p>
            {b.merchant || 'Demo'} · Bayar {dateTime(b.paid_at)} · Dilaporkan {dateTime(b.reported)} WIB
          </p>
          <p>
            Referensi pelanggan · {b.reference || 'Tidak diisi'}{' '}
            {b.verified_ref ? ' · Verifikasi ' + b.verified_ref : ''}
          </p>
          {b.proof && (
            <button
              onClick={() =>
                image
                  ? setImage('')
                  : proof(b.id)
                      .then(setImage)
                      .catch((e) => setError(message(e)))
              }
            >
              {image ? 'Tutup bukti' : 'Buka bukti privat'}
            </button>
          )}
          {image && <img src={image} alt="Bukti transfer privat" />}
          {error && <p role="alert">{error}</p>}
        </div>
      )}
      {b.notices.length > 0 && (
        <small>
          Email · {b.notices.map((n) => n.event + ' / ' + n.status + ' (' + n.attempts + ')').join(' · ')}
        </small>
      )}
      <div className="rd-row">
        {options.map((key) => (
          <button
            key={key}
            aria-pressed={key === action}
            onClick={() => setAction(action === key ? '' : key)}
          >
            {actions[key]}
          </button>
        ))}
      </div>
      {action && (
        <form key={action} onSubmit={submit}>
          {action === 'verify' && (
            <>
              <p>
                Cocokkan merchant, nominal, jam dan referensi transaksi sukses di GoPay Merchant. Bukti gambar
                saja belum cukup.
              </p>
              <label>
                Nomor transaksi unik
                <input name="reference" required minLength={4} maxLength={100} />
              </label>
            </>
          )}
          {['clarify', 'cancel', 'reject', 'noshow', 'refund'].includes(action) && (
            <label>
              Alasan atau catatan
              <input name="note" required maxLength={255} />
            </label>
          )}
          {action === 'recover' && (
            <p>Verifikasi identitas pelanggan terlebih dahulu. Tautan lama akan dinonaktifkan.</p>
          )}
          {action === 'extend' && (
            <label>
              Tambahan {b.mode === 'home' ? 'hari' : 'jam'} · terima tunai {money(b.rate)} per{' '}
              {b.mode === 'home' ? 'hari' : 'jam'}
              <input name="add" required type="number" min="1" max="14" defaultValue={1} />
            </label>
          )}
          {action === 'reschedule' && (
            <>
              <p>Gunakan harga booking semula.</p>
              <label>
                Unit
                <select name="unit_id" defaultValue={b.unit_id}>
                  {data.units
                    .filter((u) => u.active && (b.mode === 'home' ? u.daily : u.hourly))
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Mulai (WIB)
                <input name="starts" type="datetime-local" defaultValue={dateInput(b.starts)} required />
              </label>
            </>
          )}
          {['refund', 'deposit'].includes(action) && (
            <p>Catat hanya setelah dana benar-benar dikembalikan secara manual.</p>
          )}
          <button className="rd-primary">Konfirmasi · {actions[action]}</button>
        </form>
      )}
    </article>
  );
}

function UnitForm({ u, save }: { u?: Inventory; save: Save }) {
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const el = e.currentTarget;
    const form = new FormData(el);
    form.set('active', form.has('active') ? '1' : '0');
    if (u) form.set('id', String(u.id));
    if ((await save('units', form)) && !u) el.reset();
  }
  return (
    <details>
      <summary>{u ? u.code + ' · ' + u.name + (u.active ? '' : ' · Nonaktif') : '+ Tambah unit'}</summary>
      <form onSubmit={submit}>
        <label>
          Kode internal
          <input required name="code" defaultValue={u?.code} maxLength={40} />
        </label>
        <label>
          Nama publik
          <input required name="name" defaultValue={u?.name} maxLength={80} />
        </label>
        <label>
          Stasiun / TV bersama
          <input name="station" defaultValue={u?.station || ''} maxLength={60} />
        </label>
        <label>
          Perlengkapan
          <input required name="equipment" defaultValue={u?.equipment} maxLength={255} />
        </label>
        <label>
          Jumlah stik
          <input required type="number" name="pads" min="1" max="8" defaultValue={u?.pads || 2} />
        </label>
        <label>
          Rp / jam
          <input required type="number" min="0" name="hourly" defaultValue={u?.hourly ?? 0} />
        </label>
        <label>
          Rp / hari
          <input required type="number" min="0" name="daily" defaultValue={u?.daily ?? 0} />
        </label>
        <label>
          Deposit harian
          <input required type="number" min="0" name="deposit" defaultValue={u?.deposit ?? 0} />
        </label>
        <label>
          Foto (maks. 1,5 MB)
          <input type="file" name="photo" accept="image/jpeg,image/webp,image/png" />
        </label>
        {u?.photo && <img alt={u.name} src={photo(u)} />}
        <label>
          <input type="checkbox" name="active" defaultChecked={u ? !!u.active : true} /> Aktif
        </label>
        <button className="rd-primary">Simpan unit</button>
      </form>
    </details>
  );
}

function Config({ data, save }: { data: Dashboard; save: Save }) {
  const s = data.settings;
  const [preview, setPreview] = useState('');
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  return (
    <>
      <section>
        <h2>Operasional · WIB</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            void save('settings', {
              ...Object.fromEntries(form),
              holidays: String(form.get('holidays'))
                .split(/[,\s]+/)
                .filter(Boolean),
              notify_new: form.has('notify_new'),
            });
          }}
        >
          <label>
            Jam buka
            <input type="number" required min={0} max={23} name="opens" defaultValue={s.opens} />
          </label>
          <label>
            Jam tutup
            <input type="number" required min={1} max={24} name="closes" defaultValue={s.closes} />
          </label>
          <label>
            Jeda pemeriksaan (menit)
            <input name="buffer" type="number" required min={0} max={240} defaultValue={s.buffer} />
          </label>
          <label>
            Libur (YYYY-MM-DD, pisahkan koma)
            <input name="holidays" defaultValue={s.holidays || ''} />
          </label>
          <label>
            Ketentuan sewa & pembatalan
            <textarea required name="terms" rows={4} defaultValue={s.terms} />
          </label>
          <label>
            Penerima laporan pembayaran
            <select name="recipient" defaultValue={s.recipient || ''}>
              <option value="">Belum dipilih</option>
              {data.recipients.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.email}
                </option>
              ))}
            </select>
          </label>
          <label>
            <input type="checkbox" name="notify_new" defaultChecked={!!s.notify_new} /> Email juga untuk
            booking baru
          </label>
          <button className="rd-primary">Simpan pengaturan</button>
        </form>
        <p>Perubahan berlaku untuk pesanan baru. Periksa jadwal aktif sebelum mengatur hari libur.</p>
      </section>
      <section>
        <h2>QRIS GoPay Merchant</h2>
        <p>
          {s.qr ? 'Aktif · ' + s.merchant : 'Belum ada QRIS aktif.'} Versi baru berlaku untuk booking
          berikutnya.
        </p>
        {s.qr && <img alt="QRIS aktif" src={s.qr} />}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const el = e.currentTarget;
            if (await save('qr', new FormData(el))) {
              el.reset();
              setPreview('');
            }
          }}
        >
          <label>
            Nama merchant
            <input name="merchant" required maxLength={100} defaultValue={s.merchant || ''} />
          </label>
          <label>
            Gambar QRIS · maks. 1,5 MB
            <input
              required
              name="qr"
              type="file"
              accept="image/jpeg,image/webp,image/png"
              onChange={(e) => setPreview(e.target.files?.[0] ? URL.createObjectURL(e.target.files[0]) : '')}
            />
          </label>
          {preview && <img alt="Periksa QRIS baru" src={preview} />}
          <label>
            <input required name="verified" type="checkbox" /> Saya sudah memindai QRIS dan memeriksa
            identitas penerima
          </label>
          <label>
            Kata sandi Super Admin
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          <button className="rd-primary">Aktifkan QRIS</button>
        </form>
      </section>
    </>
  );
}

function OfferForm({ reward, save }: { reward?: Reward; save: Save }) {
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      fields = new FormData(form);
    if (
      (await save('rewards', {
        ...Object.fromEntries(fields),
        active: fields.has('active'),
        id: reward?.id,
        version: reward?.version,
      })) &&
      !reward
    )
      form.reset();
  }
  return (
    <section>
      <h2>{reward ? rewardName(reward) : 'Tambah voucher'}</h2>
      <form className="rd-row" onSubmit={submit}>
        <label>
          Jenis
          <select name="kind" defaultValue={reward?.kind}>
            <option value="bonus">Tambahan untuk sewa berbayar</option>
            <option value="free">Sesi gratis tanpa QRIS</option>
          </select>
        </label>
        <label>
          Durasi (menit)
          <input
            type="number"
            name="minutes"
            min={1}
            max={240}
            required
            defaultValue={reward?.minutes ?? 30}
          />
        </label>
        <label>
          Biaya stempel
          <input type="number" name="cost" min={1} max={100} required defaultValue={reward?.cost ?? 3} />
        </label>
        <label>
          Masa berlaku (hari)
          <input type="number" name="days" min={1} max={365} required defaultValue={reward?.days ?? 30} />
        </label>
        <label>
          <input type="checkbox" name="active" defaultChecked={reward ? !!reward.active : true} /> Aktif
        </label>
        <button className="rd-primary">{reward ? 'Simpan perubahan' : 'Tambah voucher'}</button>
      </form>
    </section>
  );
}
function RewardDesk({ rewards, save }: { rewards: Reward[]; save: Save }) {
  const key = useRef(crypto.randomUUID());
  const active = rewards.filter((r) => r.active);
  async function grant(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      fields = new FormData(form);
    const offer = active.find((r) => r.id === Number(fields.get('id')));
    if (!offer) return;
    const email = String(fields.get('email')).trim();
    if (!window.confirm('Berikan ' + rewardName(offer) + ' ke ' + email + ' tanpa memotong stempel?')) return;
    if (
      await save('grant', { reward_id: offer.id, version: offer.version, email, request_key: key.current })
    ) {
      form.reset();
      key.current = crypto.randomUUID();
    }
  }
  return (
    <>
      <section>
        <h2>Hadiah langsung</h2>
        <p>
          Berikan voucher ke akun pelanggan setia tanpa memotong stempel. Voucher langsung tersedia di
          dashboard pelanggan.
        </p>
        {active.length ? (
          <form className="rd-row" onSubmit={grant}>
            <label>
              Email akun member
              <input name="email" type="email" required />
            </label>
            <label>
              Voucher
              <select name="id">
                {active.map((r) => (
                  <option key={r.id} value={r.id}>
                    {rewardName(r)} · {r.days} hari
                  </option>
                ))}
              </select>
            </label>
            <button className="rd-primary">Berikan voucher</button>
          </form>
        ) : (
          <p>Aktifkan voucher terlebih dahulu.</p>
        )}
      </section>
      <p>
        Satu sewa berbayar yang selesai menghasilkan satu stempel. Perubahan hanya berlaku untuk klaim baru.
        Voucher hanya berlaku untuk main di tempat.
      </p>
      {rewards.map((r) => (
        <OfferForm key={r.id + '-' + r.version} reward={r} save={save} />
      ))}
      <OfferForm save={save} />
    </>
  );
}
export default function RentalDesk() {
  const [date, setDate] = useState('');
  const [search, setSearch] = useState(() => new URLSearchParams(location.search).get('order') || '');
  const [week, setWeek] = useState(false);
  const [tab, setTab] = useState(
    () =>
      (({ members: 6, events: 7 }) as Record<string, number>)[
        new URLSearchParams(location.search).get('tab') || ''
      ] || 0,
  );
  const [data, setData] = useState<Dashboard>();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);
  const seq = useRef(0);
  const refresh = useCallback(async () => {
    const n = ++seq.current;
    try {
      const result = await dashboard(date, search);
      if (n === seq.current) setData(result);
    } catch (e) {
      if (n === seq.current) setError(message(e));
    }
  }, [date, search]);
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 30000);
    return () => clearInterval(timer);
  }, [refresh]);
  const save: Save = async (path, body) => {
    if (pending) return false;
    setPending(true);
    setError('');
    setNotice('');
    try {
      const result = await adminPost<{ token?: string } | null>(path, body);
      setNotice(result?.token ? 'Tautan privat baru · ' + statusUrl(result.token) : 'Perubahan disimpan.');
      await refresh();
      return true;
    } catch (e) {
      setError(message(e));
      return false;
    } finally {
      setPending(false);
    }
  };
  const review = data?.bookings.filter((b) => ['review', 'conflict'].includes(b.status) || b.late) || [];
  const days = Array.from({ length: week ? 7 : 1 }, (_, i) =>
    data ? new Date(Date.parse(data.date) + i * 86400000).toISOString().slice(0, 10) : '',
  );
  const visible =
    data?.bookings.filter((b) =>
      search
        ? b.number === search.toUpperCase()
        : b.late || days.some((day) => b.starts.slice(0, 10) <= day && b.ends.slice(0, 10) >= day),
    ) || [];
  const orders = tab === 1 ? review : visible;
  return (
    <div className="rd">
      <header className="rd-row">
        <h1>Rental PS</h1>
        <Link to={rentalPath} target="_blank">
          Buka halaman publik <ArrowUpRight size={15} />
        </Link>
        <button
          onClick={() => {
            setError('');
            void refresh();
          }}
        >
          <RefreshCw size={16} /> Perbarui
        </button>
      </header>
      <nav className="rd-row">
        {tabs.map((name, i) => (
          <button
            key={name}
            aria-pressed={tab === i}
            onClick={() => {
              setTab(i);
              setError('');
              setNotice('');
            }}
          >
            {name}
            {i === 1 ? ' (' + review.length + ')' : ''}
          </button>
        ))}
      </nav>
      {data?.local && <small>Mode lokal · Email disimulasikan. Unit DEMO tidak menggunakan QRIS asli.</small>}
      {(error || notice) && (
        <div className="rd-notice" role={error ? 'alert' : 'status'}>
          {error || notice}{' '}
          <button
            onClick={() => {
              setNotice('');
              setError('');
            }}
          >
            Tutup
          </button>
        </div>
      )}
      {!data && !error && <p>Memuat jadwal…</p>}
      {data && (
        <fieldset disabled={pending}>
          {tab === 0 && (
            <section>
              <div className="rd-row">
                <input
                  aria-label="Tanggal awal"
                  type="date"
                  value={data.date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setSearch('');
                  }}
                />
                <button aria-pressed={!week} onClick={() => setWeek(false)}>
                  Hari
                </button>
                <button aria-pressed={week} onClick={() => setWeek(true)}>
                  7 hari
                </button>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setSearch(String(new FormData(e.currentTarget).get('number')).trim().toUpperCase());
                  }}
                >
                  <input aria-label="Kode booking" name="number" placeholder="PS-…" defaultValue={search} />
                  <button>Cari kode</button>
                </form>
                {search && <button onClick={() => setSearch('')}>Tampilkan semua</button>}
              </div>
              <div className="rd-calendar">
                <table>
                  <thead>
                    <tr>
                      <th>Unit · WIB</th>
                      {days.map((day) => (
                        <th key={day}>{day.slice(5)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.units.map((u) => (
                      <tr key={u.id}>
                        <th>{u.name}</th>
                        {days.map((day) => (
                          <td key={day}>
                            {data.bookings
                              .filter(
                                (b) =>
                                  b.unit_id === u.id &&
                                  b.starts.slice(0, 10) <= day &&
                                  b.ends.slice(0, 10) >= day &&
                                  !['cancelled', 'expired', 'noshow', 'conflict'].includes(b.status),
                              )
                              .map((b) => (
                                <button key={b.id} onClick={() => setSearch(b.number)}>
                                  {b.starts.slice(0, 10) < day ? '00:00' : b.starts.slice(11, 16)} –{' '}
                                  {b.ends.slice(0, 10) > day ? '24:00' : b.ends.slice(11, 16)} ·{' '}
                                  {label[b.status]}
                                </button>
                              ))}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {tab <= 1 &&
            (orders.length ? (
              orders.map((b) => (
                <Order key={b.id + '-' + b.status + '-' + b.payment} b={b} data={data} save={save} />
              ))
            ) : (
              <p>Tidak ada pesanan dalam tampilan ini.</p>
            ))}
          {tab === 2 && (
            <div className="rd-cash">
              <RentalPicker
                onBooked={(code) => {
                  setSearch(code);
                  setNotice('Booking tunai dicatat · ' + code);
                  setTab(0);
                }}
              />
            </div>
          )}
          {tab === 3 && (
            <>
              <p>
                Isi tarif 0 untuk menonaktifkan salah satu mode. Pakai nama TV yang sama jika beberapa unit
                berbagi satu stasiun. Tambahkan unit baru untuk inventaris asli.
              </p>
              <UnitForm save={save} />
              {data.units.map((u) => (
                <UnitForm u={u} save={save} key={u.id} />
              ))}
              <section>
                <h2>Blokir jadwal / servis</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    void save('block', {
                      ...Object.fromEntries(f),
                      starts: field(f, 'starts'),
                      ends: field(f, 'ends'),
                    });
                  }}
                >
                  <label>
                    Unit
                    <select name="unit_id" required>
                      {data.units.map((u) => (
                        <option value={u.id} key={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Mulai WIB
                    <input type="datetime-local" name="starts" required defaultValue={dateInput(data.now)} />
                  </label>
                  <label>
                    Selesai WIB
                    <input type="datetime-local" name="ends" required />
                  </label>
                  <label>
                    Alasan
                    <input name="note" required maxLength={255} />
                  </label>
                  <button className="rd-primary">Blokir</button>
                </form>
              </section>
            </>
          )}
          {tab === 4 && <Config data={data} save={save} />}
          {tab === 5 && <RewardDesk rewards={data.rewards} save={save} />}
          {tab === 6 && <RentalDirectory refreshed={data} />}
          {tab === 7 && <EventDesk refreshed={data} />}
        </fieldset>
      )}
    </div>
  );
}
