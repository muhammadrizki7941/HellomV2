import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Plus, UsersRound, Trophy } from 'lucide-react';
import { adminPost, message, money, type Dashboard } from '@/services/api/rental';
import {
  adminEvents,
  eventDate,
  eventPath,
  eventState,
  entryState,
  previewBanner,
  registrations,
  type ManagedEvent,
  type Participant,
  type RegistrationPage,
} from '@/services/api/rentalEvents';

function EventForm({
  item,
  ready,
  done,
}: {
  item?: ManagedEvent;
  ready: boolean;
  done: (saved: boolean) => void;
}) {
  const [preview, setPreview] = useState('');
  const [image, setImage] = useState<File>();
  const [remove, setRemove] = useState(false);
  const [paid, setPaid] = useState(!!item?.fee);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (remove) {
      setPreview('');
      return;
    }
    if (image) {
      const url = URL.createObjectURL(image);
      setPreview(url);
      return () => URL.revokeObjectURL(url);
    }
    if (!item?.banner) {
      setPreview('');
      return;
    }
    let live = true;
    previewBanner(item.id)
      .then((v) => {
        if (live) setPreview(v);
      })
      .catch((e) => {
        if (live) setError(message(e));
      });
    return () => {
      live = false;
    };
  }, [item, image, remove]);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const body = new FormData(e.currentTarget);
    body.set('starts', String(body.get('starts')).replace('T', ' '));
    if (!paid) body.set('fee', '0');
    if (item) {
      body.set('id', String(item.id));
      body.set('version', String(item.version));
    }
    if (image) body.set('banner', image);
    if (remove) body.set('remove_banner', '1');
    setBusy(true);
    setError('');
    try {
      await adminPost('events', body);
      done(true);
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  }
  return (
    <section className="rd-event">
      <h2>{item ? 'Edit event' : 'Buat event'}</h2>
      <form onSubmit={save}>
        <label>
          Nama event
          <input
            name="title"
            required
            maxLength={120}
            defaultValue={item?.title}
            placeholder="Contoh Turnamen eFootball"
          />
        </label>
        <label>
          Mulai (WIB)
          <input
            type="datetime-local"
            name="starts"
            required
            defaultValue={item?.starts.slice(0, 16).replace(' ', 'T')}
          />
        </label>
        <label className="re-wide">
          Lokasi
          <input
            name="location"
            required
            maxLength={200}
            defaultValue={item?.location}
            placeholder="Tempat dan alamat acara"
          />
        </label>
        <div className="re-wide re-cover">
          {preview ? <img src={preview} alt="Pratinjau banner" /> : <Trophy size={36} />}
          <label>
            Banner atau thumbnail utama
            <input
              type="file"
              key={String(remove)}
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                setImage(f);
                if (f) setRemove(false);
              }}
            />
            <small>JPG, PNG, atau WebP hingga 4 MB. Disarankan 16:9.</small>
          </label>
          {(preview || remove) && (
            <button
              type="button"
              onClick={() => {
                setImage(undefined);
                setRemove(!remove);
              }}
            >
              {remove ? 'Pulihkan' : 'Hapus gambar'}
            </button>
          )}
        </div>
        <label className="re-wide">
          Tentang event
          <textarea
            name="description"
            required
            defaultValue={item?.description}
            rows={4}
            maxLength={5000}
            placeholder="Ceritakan format acara dan siapa yang bisa ikut."
          />
        </label>
        <label>
          Aturan
          <textarea
            name="rules"
            defaultValue={item?.rules || ''}
            rows={4}
            maxLength={5000}
            placeholder="Syarat peserta, sistem pertandingan, batas waktu…"
          />
        </label>
        <label>
          Hadiah
          <textarea
            name="prizes"
            defaultValue={item?.prizes || ''}
            rows={4}
            maxLength={3000}
            placeholder="Hadiah per peringkat atau bonus peserta…"
          />
        </label>
        <label>
          Kuota peserta
          <input
            name="capacity"
            type="number"
            min={Math.max(item?.taken || 0, 1)}
            max={10000}
            required
            defaultValue={item?.capacity || 16}
          />
        </label>
        <label>
          Pendaftaran
          <select
            value={paid ? 'paid' : 'free'}
            onChange={(e) => setPaid(e.target.value === 'paid')}
            disabled={!!item?.taken}
          >
            <option value="free">Gratis</option>
            <option value="paid">Berbayar via QRIS</option>
          </select>
        </label>
        {paid && (
          <label>
            Biaya per peserta (Rp)
            <input
              name="fee"
              type="number"
              min="1"
              max="10000000"
              readOnly={!!item?.taken}
              required
              defaultValue={item?.fee || ''}
            />
          </label>
        )}
        <label>
          Status event
          <select name="state" defaultValue={item?.state || 'draft'}>
            <option value="draft" disabled={!!item?.taken}>
              Draf · tersembunyi
            </option>
            <option value="open">Publik · buka pendaftaran</option>
            <option value="closed">Publik · tutup pendaftaran</option>
          </select>
        </label>
        {paid && !ready && (
          <p className="re-wide rd-check">
            Simpan sebagai draf dan aktifkan QRIS pada tab Pengaturan & QRIS sebelum membuka pendaftaran.
          </p>
        )}
        <p className="re-wide">
          Pendaftaran otomatis berakhir saat event dimulai. Blokir jadwal konsol yang dipakai melalui Unit &
          servis. Beri tahu peserta jika jadwal atau lokasi berubah.
        </p>
        {error && (
          <p className="re-wide" role="alert">
            {error}
          </p>
        )}
        <div className="re-wide rd-row">
          <button disabled={busy} className="rd-primary">
            {busy ? 'Menyimpan…' : 'Simpan event'}
          </button>
          <button type="button" disabled={busy} onClick={() => done(false)}>
            Batal
          </button>
        </div>
      </form>
    </section>
  );
}

const commands = {
  verify: 'Verifikasi pembayaran',
  reject: 'Tolak pembayaran',
  cancel: 'Batalkan tiket',
  attend: 'Tandai hadir',
  refund: 'Catat refund',
};
type Command = keyof typeof commands;
function Person({ p, refresh }: { p: Participant; refresh: () => void }) {
  const [action, setAction] = useState<Command>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const options: Command[] =
    p.status === 'review'
      ? ['verify', 'reject']
      : p.status === 'waiting'
        ? ['cancel']
        : p.status === 'confirmed'
          ? ['attend', p.fee ? 'refund' : 'cancel']
          : [];
  async function apply(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!action || busy) return;
    setBusy(true);
    setError('');
    try {
      await adminPost('entries/' + p.id + '/action', {
        action,
        ...Object.fromEntries(new FormData(e.currentTarget)),
      });
      refresh();
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  }
  return (
    <article className="rd-order">
      <div className="rd-row">
        <strong>
          {p.name} · {p.number}
        </strong>
        <b>
          {entryState[p.status]} · {p.fee ? money(p.fee) : 'Gratis'}
        </b>
      </div>
      <p>
        <a href={'https://wa.me/' + p.phone} target="_blank" rel="noreferrer">
          +{p.phone} ↗
        </a>{' '}
        {p.email} · Daftar {eventDate(p.registered)}
      </p>
      {p.status === 'waiting' && p.hold_until && <p>Batas bayar {eventDate(p.hold_until)}</p>}
      {p.reported && (
        <p className="rd-check">
          {p.merchant} · Laporan {eventDate(p.reported)} · Referensi peserta {p.reference}{' '}
          {p.verified_ref && ' · Terverifikasi ' + p.verified_ref}
        </p>
      )}
      {p.note && <p>{p.note}</p>}
      {!!options.length && (
        <div className="rd-row">
          {options.map((key) => (
            <button
              key={key}
              aria-pressed={action === key}
              disabled={busy}
              onClick={() => {
                setError('');
                setAction(action === key ? undefined : key);
              }}
            >
              {commands[key]}
            </button>
          ))}
        </div>
      )}
      {action && (
        <form key={action} onSubmit={apply}>
          {action === 'verify' ? (
            <label>
              Cocokkan nominal dengan transaksi sukses di merchant. Masukkan nomor transaksi unik.
              <input name="reference" required minLength={4} maxLength={100} />
            </label>
          ) : action === 'attend' ? (
            <p>Konfirmasi kehadiran {p.name}?</p>
          ) : (
            <label>
              {action === 'refund' ? 'Pastikan dana sudah dikembalikan secara manual. ' : ''}Alasan yang
              terlihat di tiket
              <input name="note" required maxLength={255} />
            </label>
          )}
          <button className="rd-primary" disabled={busy}>
            Konfirmasi
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </article>
  );
}

function Participants({
  item,
  back,
  update,
  refreshed,
}: {
  item: ManagedEvent;
  back: () => void;
  update: () => void;
  refreshed: Dashboard;
}) {
  const [query, setQuery] = useState({ q: '', filter: '', page: 1 });
  const [data, setData] = useState<RegistrationPage>();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    let live = true;
    registrations(item.id, query.q, query.filter, query.page)
      .then((r) => {
        if (live) {
          setData(r);
          setError('');
        }
      })
      .catch((e) => {
        if (live) setError(message(e));
      });
    return () => {
      live = false;
    };
  }, [item.id, query, refreshed]);
  function change(page: number, q = query.q, filter = query.filter) {
    setData(undefined);
    setQuery({ page, q, filter });
  }
  return (
    <>
      <section className="rd-event">
        <div className="rd-row">
          <button onClick={back}>
            <ArrowLeft size={15} />
            Semua event
          </button>
          <strong>
            {data?.taken ?? '…'}/{item.capacity} terisi · {data?.reviews ?? '…'} perlu verifikasi
          </strong>
        </div>
        <h2>{item.title}</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            change(1, String(f.get('q')).trim(), String(f.get('filter')));
            setNotice('');
          }}
        >
          <input name="q" type="search" aria-label="Cari peserta" placeholder="Nama, kode tiket, HP, email" />
          <select name="filter" aria-label="Filter peserta">
            <option value="">Semua status</option>
            {Object.entries(entryState).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <button className="rd-primary">Cari peserta</button>
        </form>
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <p>{data ? data.total + ' pendaftar ditemukan' : 'Memuat peserta…'}</p>
      </section>
      {data?.items.map((p) => (
        <Person
          key={p.id + '-' + p.status}
          p={p}
          refresh={() => {
            setNotice('Tiket ' + p.number + ' diperbarui.');
            change(data.items.length === 1 ? Math.max(1, query.page - 1) : query.page);
            update();
          }}
        />
      ))}
      {data && data.pages > 1 && (
        <div className="rd-row">
          <button disabled={query.page === 1} onClick={() => change(query.page - 1)}>
            Sebelumnya
          </button>
          {query.page} / {data.pages}
          <button disabled={query.page >= data.pages} onClick={() => change(query.page + 1)}>
            Berikutnya
          </button>
        </div>
      )}
    </>
  );
}

export default function EventDesk({ refreshed }: { refreshed: Dashboard }) {
  const [rows, setRows] = useState<ManagedEvent[]>();
  const [edit, setEdit] = useState<ManagedEvent | 'new'>();
  const [selected, setSelected] = useState<number>();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [version, setVersion] = useState(0);
  const update = () => setVersion((n) => n + 1);
  useEffect(() => {
    let live = true;
    adminEvents()
      .then((r) => {
        if (live) {
          setRows(r);
          setError('');
        }
      })
      .catch((e) => {
        if (live) setError(message(e));
      });
    return () => {
      live = false;
    };
  }, [refreshed, version]);
  const current = rows?.find((e) => e.id === selected);
  if (edit)
    return (
      <EventForm
        item={edit === 'new' ? undefined : edit}
        ready={!!refreshed.settings.qr}
        done={(saved) => {
          setEdit(undefined);
          if (saved) {
            setNotice('Event tersimpan.');
            update();
          }
        }}
      />
    );
  if (current)
    return (
      <Participants
        item={current}
        refreshed={refreshed}
        update={update}
        back={() => setSelected(undefined)}
      />
    );
  return (
    <>
      <section className="rd-event">
        <div className="rd-row">
          <h2>Event Rental PS</h2>
          <button
            className="rd-primary"
            onClick={() => {
              setEdit('new');
              setNotice('');
            }}
          >
            <Plus size={16} />
            Buat event
          </button>
        </div>
        <p>Peserta gratis langsung mendapat tiket. Pembayaran QRIS perlu diperiksa di daftar peserta.</p>
        {notice && <p role="status">{notice}</p>}
        {error && (
          <p role="alert">
            {error} <button onClick={update}>Coba lagi</button>
          </p>
        )}
        {!rows && !error && <p>Memuat event…</p>}
        {rows?.length === 0 && (
          <p className="rd-empty">Belum ada event. Mulai dengan membuat draf pertama.</p>
        )}
      </section>
      {rows?.map((e) => (
        <section className="rd-event" key={e.id}>
          <div className="rd-row">
            <CalendarDays size={17} />
            {eventDate(e.starts)} · {e.past ? 'Selesai daftar' : eventState[e.state]} ·{' '}
            {e.fee ? money(e.fee) : 'Gratis'}
          </div>
          <h2>{e.title}</h2>
          <p>
            {e.location} · {e.taken}/{e.capacity} terisi
          </p>
          <div className="rd-row">
            <button className="rd-primary" onClick={() => setSelected(e.id)}>
              <UsersRound size={16} />
              Kelola peserta {e.reviews > 0 ? ' · ' + e.reviews + ' perlu verifikasi' : ''}
            </button>
            <button
              onClick={() => {
                setEdit(e);
                setNotice('');
              }}
            >
              Edit event
            </button>
            {!e.past && e.state !== 'draft' && (
              <Link to={eventPath(e.id)} target="_blank">
                Lihat event ↗
              </Link>
            )}
          </div>
        </section>
      ))}
    </>
  );
}
