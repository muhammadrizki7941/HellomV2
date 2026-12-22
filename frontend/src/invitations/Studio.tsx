import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  api,
  catalog,
  desk,
  errorText,
  media,
  price,
  sections,
  styles,
  themePath,
  upload,
  type Catalog,
  type Order,
  type Theme,
} from './api';
import { Purchase } from './Catalog';
import { Front, Experience } from './Event';
import { hasSkyMotion, skyExample } from './SkyJourney';
import { sample } from './api';
import Editor from './Editor';
import { createPortal } from 'react-dom';
import './studio.css';

const labels: Record<string, string> = {
  pending: 'Menunggu pembayaran',
  reported: 'Perlu verifikasi',
  paid: 'Pembayaran diterima, undangan sedang disiapkan',
  active: 'Aktif',
};
function ThemeForm({
  initial,
  tracks,
  done,
}: {
  initial: Theme;
  tracks: Catalog['tracks'];
  done: () => void;
}) {
  const [t, set] = useState({ ...initial, active: Boolean(initial.active) });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(false);
  const [progress, setProgress] = useState(0);
  const [songs, setSongs] = useState(tracks);
  const list = t.sections.split(',');
  const available = Object.keys(sections) as (keyof typeof sections)[];
  function swap(index: number, delta: number) {
    const a = [...list];
    [a[index], a[index + delta]] = [a[index + delta], a[index]];
    set({ ...t, sections: a.join(',') });
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api(true, 'themes', {
        ...t,
        id: t.id || null,
        cover: t.cover || null,
        soundtrack: t.soundtrack || null,
        sections: list,
      });
      done();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function add(file: File, type: 'cover' | 'soundtrack' = 'cover') {
    setBusy(true);
    setError('');
    try {
      const result = await upload(file, type, true, setProgress);
      if (type === 'soundtrack') {
        setSongs((songs) => [{ key: result.key, name: file.name, url: result.url }, ...songs]);
        set((current) => ({ ...current, soundtrack: result.key, soundtrack_url: result.url }));
      } else {
        set((current) => ({ ...current, cover: result.key, cover_url: result.url }));
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
      setProgress(0);
    }
  }
  return (
    <form className="is-box" onSubmit={save}>
      <div className="is-row">
        <h2>{t.id ? 'Edit tema · v' + t.version : 'Tema baru'}</h2>
        <button type="button" onClick={done}>
          Tutup
        </button>
      </div>
      <div className="is-theme">
        <div className="is-thumb">
          <Front theme={t} />
        </div>
        <div className="is-fields">
          <label>
            Nama tema
            <input
              maxLength={80}
              required
              value={t.name}
              onChange={(e) => set({ ...t, name: e.target.value })}
            />
          </label>
          <label>
            Konsep & animasi
            <select
              value={t.design}
              onChange={(e) => set({ ...t, design: e.target.value as Theme['design'] })}
            >
              {Object.entries(styles).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            Deskripsi
            <input
              maxLength={240}
              required
              value={t.description}
              onChange={(e) => set({ ...t, description: e.target.value })}
            />
          </label>
          <label>
            Warna aksen
            <input type="color" value={t.color} onChange={(e) => set({ ...t, color: e.target.value })} />
          </label>
          <label>
            Tipografi
            <select value={t.font} onChange={(e) => set({ ...t, font: e.target.value as Theme['font'] })}>
              <option value="script">Kaligrafi</option>
              <option value="serif">Serif</option>
            </select>
          </label>
          <label>
            Harga tema (Rp)
            <input
              type="number"
              min={1000}
              required
              value={t.price}
              onChange={(e) => set({ ...t, price: Number(e.target.value) })}
            />
          </label>
          <label>
            Jasa bantuan (Rp)
            <input
              type="number"
              min={0}
              value={t.assistance}
              onChange={(e) => set({ ...t, assistance: Number(e.target.value) })}
            />
          </label>
          <label>
            Masa aktif (hari)
            <input
              type="number"
              min={1}
              max={3650}
              required
              value={t.days}
              onChange={(e) => set({ ...t, days: Number(e.target.value) })}
            />
          </label>
          <label>
            Sampul JPG / PNG / WebP
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp"
              disabled={busy}
              onChange={(e) => {
                if (e.target.files?.[0]) void add(e.target.files[0]);
              }}
            />
          </label>
          {t.cover && (
            <button type="button" onClick={() => set({ ...t, cover: undefined, cover_url: undefined })}>
              Gunakan ilustrasi awal
            </button>
          )}
        </div>
      </div>
      <fieldset className="is-soundtrack" disabled={busy}>
        <legend>Musik tema</legend>
        <label>
          Lagu untuk demo dan undangan
          <select
            value={t.soundtrack || ''}
            onChange={(e) => {
              const song = songs.find((item) => item.key === e.target.value);
              set({ ...t, soundtrack: song?.key, soundtrack_url: song?.url });
            }}
          >
            <option value="">Tanpa musik tema</option>
            {songs.map((song) => (
              <option key={song.key} value={song.key}>
                {song.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Unggah lagu · MP3, M4A atau OGG, maksimal 12 MB
          <input
            type="file"
            accept=".mp3,.m4a,.ogg"
            onChange={(e) => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = '';
              if (file) void add(file, 'soundtrack');
            }}
          />
        </label>
        {!preview && t.soundtrack_url && (
          <audio controls preload="none" src={media(t.soundtrack_url)} aria-label="Dengarkan lagu tema" />
        )}
        <small>
          Simpan versi untuk menerapkan pilihan ke semua undangan tema ini. Lagu pribadi pasangan tetap
          diutamakan.
        </small>
      </fieldset>
      <h3>Urutan bagian</h3>
      {list.map((k, i) => (
        <div className="is-row" key={k}>
          {sections[k as keyof typeof sections]}
          <button type="button" disabled={!i} onClick={() => swap(i, -1)}>
            ↑
          </button>
          <button type="button" disabled={i === list.length - 1} onClick={() => swap(i, 1)}>
            ↓
          </button>
          {!['events', 'couple'].includes(k) && (
            <button
              type="button"
              onClick={() => set({ ...t, sections: list.filter((x) => x !== k).join(',') })}
            >
              Sembunyikan
            </button>
          )}
        </div>
      ))}
      <div className="is-row">
        {available
          .filter((k) => !list.includes(k))
          .map((k) => (
            <button type="button" key={k} onClick={() => set({ ...t, sections: [...list, k].join(',') })}>
              + {sections[k]}
            </button>
          ))}
      </div>
      <label>
        <input type="checkbox" checked={t.active} onChange={(e) => set({ ...t, active: e.target.checked })} />
        Tampilkan di katalog
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="is-row">
        <button type="button" disabled={busy} onClick={() => setPreview(true)}>
          Uji tampilan HP
        </button>
        <button className="is-main" disabled={busy}>
          {busy ? 'Menyimpan ' + progress + '%' : 'Simpan versi'}
        </button>
      </div>
      {preview &&
        createPortal(
          <Experience
            invite={{ theme: t, fields: hasSkyMotion(t) ? skyExample : sample, rsvp: true, urls: {} }}
            onClose={() => setPreview(false)}
          />,
          document.body,
        )}
    </form>
  );
}

function Library({ data, reload }: { data: Catalog; reload: () => void }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function add(file: File) {
    setBusy(true);
    setMessage('Menyiapkan file…');
    try {
      await upload(file, 'reference', true, (p) => setMessage('Mengunggah ' + p + '%'));
      setMessage('Video tersimpan.');
      reload();
    } catch (e) {
      setMessage(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section className="is-box">
        <h2>Referensi privat</h2>
        <p>Hanya Super Admin. Video digunakan sebagai acuan desain dan tidak ditayangkan dalam katalog.</p>
        <label>
          Tambah MP4, MOV atau WebM hingga 128 MB
          <input
            disabled={busy}
            type="file"
            accept=".mp4,.webm,.mov"
            onChange={(e) => {
              if (e.target.files?.[0]) void add(e.target.files[0]);
              e.target.value = '';
            }}
          />
        </label>
        <p role="status">{message}</p>
      </section>
      <div className="is-tiles">
        {data.references.map((m) => (
          <form
            className="is-box"
            key={m.id}
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api(true, 'references/' + m.id, Object.fromEntries(new FormData(e.currentTarget)));
                setMessage('Catatan disimpan.');
                reload();
              } catch (e) {
                setMessage(errorText(e));
              }
            }}
          >
            <video src={media(m.url)} preload="metadata" playsInline controls />
            <b>{m.name}</b>
            <label>
              Catatan adegan
              <textarea rows={5} name="notes" defaultValue={m.notes || ''} maxLength={2500} />
            </label>
            <button>Simpan catatan</button>
          </form>
        ))}
      </div>
    </>
  );
}

function Payment({ o, admin, reload }: { o: Order; admin: boolean; reload: () => void }) {
  const [img, setImage] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [reference, setRef] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => {
    if (!admin && !o.demo && o.state === 'pending')
      void api<string>(false, 'orders/' + o.id + '/qr')
        .then(setImage)
        .catch((e) => setError(errorText(e)));
  }, [admin, o.demo, o.id, o.state]);
  async function act(action: string) {
    setPending(true);
    setError('');
    try {
      await api(admin, 'orders/' + o.id + '/payment', {
        action,
        reference: reference || null,
        note: note || null,
      });
      reload();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setPending(false);
    }
  }
  return (
    <fieldset disabled={pending} className="is-box">
      <h2>{labels[o.state]}</h2>
      <p>
        {o.number} · {o.theme.name} v{o.theme.version} · {price(o.theme.price)}
        {o.assisted ? ' + penyiapan ' + price(o.theme.assistance) : ''}
      </p>
      <h3>Total {price(o.total)}</h3>
      {o.note && <p>Catatan admin · {o.note}</p>}
      {o.demo ? <p>Simulasi lokal · Tidak ada pembayaran sungguhan.</p> : null}
      {!admin && o.state === 'pending' && (
        <>
          {img && (
            <>
              <p>Pindai QRIS atas nama {o.merchant}. Bayar sesuai total di atas lalu laporkan transaksi.</p>
              <a href={img} download={'QRIS-' + o.number}>
                <img src={img} alt="QRIS" />
                Unduh QRIS
              </a>
            </>
          )}
          {o.demo ? (
            <button className="is-main" onClick={() => void act('simulate')}>
              Aktifkan editor demo
            </button>
          ) : null}
          <label>
            Referensi pembayaran (opsional)
            <input value={reference} maxLength={100} onChange={(e) => setRef(e.target.value)} />
          </label>
          <button disabled={!img && !o.demo} onClick={() => void act('report')}>
            {o.demo ? 'Uji laporan ke Super Admin' : 'Saya sudah bayar'}
          </button>
        </>
      )}
      {admin && o.state === 'reported' && (
        <>
          <p>
            {o.account} · {o.merchant || 'Demo'} · Referensi pelanggan {o.reported_ref || 'belum diisi'}.
            Periksa transaksi berhasil di GoPay Merchant.
          </p>
          <label>
            Nomor transaksi unik
            <input value={reference} onChange={(e) => setRef(e.target.value)} />
          </label>
          <button className="is-main" disabled={!reference.trim()} onClick={() => void act('verify')}>
            Verifikasi dan aktifkan
          </button>
          <label>
            Alasan penolakan
            <input value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <button disabled={!note.trim()} onClick={() => void act('reject')}>
            Minta pembayaran ulang
          </button>
        </>
      )}
      {admin && o.state === 'paid' && (
        <button onClick={() => void act('retry')}>Coba aktivasi kembali</button>
      )}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}

export default function Studio({ admin = false }: { admin?: boolean }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState('Pesanan');
  const [data, setData] = useState<Catalog>();
  const [orders, setOrders] = useState<Order[]>();
  const [edit, setEdit] = useState<Theme>();
  const [selected, select] = useState(0);
  const [error, setError] = useState('');
  const reload = useCallback(() => {
    setError('');
    void api<Order[]>(admin, 'orders')
      .then(setOrders)
      .catch((e) => setError(errorText(e)));
    if (admin)
      void catalog(true)
        .then(setData)
        .catch((e) => setError(errorText(e)));
  }, [admin]);
  useEffect(() => {
    reload();
  }, [reload, id]);
  const order = orders?.find((o) => o.id === Number(id));
  useEffect(() => {
    if (order?.state === 'active' || tab !== 'Pesanan') return;
    const timer = setInterval(() => {
      if (!document.hidden) reload();
    }, 20000);
    return () => clearInterval(timer);
  }, [order?.state, tab, reload]);
  const themes = data?.themes || [];
  const choice = themes.find((t) => t.id === selected && t.active) || themes.find((t) => t.active);
  function duplicate(t: Theme) {
    setEdit({ ...t, id: 0, name: t.name + ' — Salinan', active: false, version: 1 });
  }
  return (
    <div className="is-desk">
      <div className="is-row">
        <h1>{admin ? 'Studio Undangan' : 'Undangan Saya'}</h1>
        <Link to="/undangan" target="_blank">
          Buka katalog ↗
        </Link>
        <button onClick={reload}>Segarkan</button>
      </div>
      {error && <p role="alert">{error}</p>}
      {id ? (
        <>
          <Link to={desk(admin)}>← Daftar pesanan</Link>
          {order ? (
            order.state === 'active' ? (
              admin && !order.assisted ? (
                <p>Proyek mandiri. Hanya pemilik yang dapat membuka editor.</p>
              ) : (
                <Editor key={order.id} order={order} admin={admin} />
              )
            ) : (
              <Payment key={order.id + order.state} o={order} admin={admin} reload={reload} />
            )
          ) : (
            <p>{orders ? 'Pesanan tidak tersedia.' : 'Memuat…'}</p>
          )}
        </>
      ) : (
        <>
          {admin && (
            <div className="is-row">
              {['Pesanan', 'Tema & harga', 'Buat untuk pelanggan', 'Video referensi'].map((x) => (
                <button
                  key={x}
                  aria-pressed={tab === x}
                  onClick={() => {
                    setTab(x);
                    setEdit(undefined);
                  }}
                >
                  {x}
                </button>
              ))}
              <Link to="/admin/rental" target="_blank">
                QRIS bersama ↗
              </Link>
            </div>
          )}
          {tab === 'Pesanan' && (
            <>
              {admin && (
                <p>
                  {orders?.filter((o) => o.state === 'reported').length || 0} pembayaran perlu diperiksa ·
                  QRIS dikelola di Rental PS → Pengaturan & QRIS.
                </p>
              )}
              {orders?.length === 0 && (
                <section className="is-box">
                  <h2>Belum ada undangan</h2>
                  <Link to="/undangan">Pilih tema untuk memulai →</Link>
                </section>
              )}
              {orders?.map((o) => (
                <section key={o.id} className="is-box">
                  <h3>
                    {o.theme.name} · {price(o.total)}
                  </h3>
                  <p>
                    {o.number} · {admin ? o.account + ' · ' : ''}
                    {o.assisted ? 'Dibantu admin' : 'Mandiri'} · {labels[o.state]} {o.demo ? ' · DEMO' : ''}
                  </p>
                  {(!admin || o.assisted || o.state !== 'active') && (
                    <Link to={desk(admin) + '/' + o.id}>
                      {o.state === 'active' ? 'Buka editor' : 'Lihat pesanan'} →
                    </Link>
                  )}
                </section>
              ))}
            </>
          )}
          {tab === 'Tema & harga' &&
            data &&
            (edit ? (
              <ThemeForm
                tracks={data?.tracks ?? []}
                initial={edit}
                done={() => {
                  setEdit(undefined);
                  reload();
                }}
              />
            ) : (
              <>
                <button
                  className="is-main"
                  onClick={() =>
                    setEdit({
                      id: 0,
                      slug: '',
                      name: '',
                      version: 1,
                      active: false,
                      design: 'sky',
                      color: '#552b3c',
                      font: 'script',
                      description: '',
                      sections: Object.keys(sections).join(','),
                      days: 365,
                      price: 100000,
                      assistance: 50000,
                    })
                  }
                >
                  + Tambah tema
                </button>
                <div className="is-tiles">
                  {themes.map((t) => (
                    <section className="is-box" key={t.id}>
                      <div className="is-thumb">
                        <Front theme={t} />
                      </div>
                      <h3>
                        {t.name} · v{t.version}
                      </h3>
                      <p>
                        {price(t.price)} · {t.active ? 'Terbit' : 'Arsip'}
                      </p>
                      <div className="is-row">
                        <button onClick={() => setEdit(t)}>Edit</button>
                        <button onClick={() => duplicate(t)}>Duplikasi</button>
                        {!!t.active && (
                          <Link to={themePath(t) + '/demo'} target="_blank">
                            Demo ↗
                          </Link>
                        )}
                      </div>
                    </section>
                  ))}
                </div>
              </>
            ))}
          {tab === 'Video referensi' && data && <Library data={data} reload={reload} />}
          {tab === 'Buat untuk pelanggan' && data && !choice && <p>Terbitkan tema terlebih dahulu.</p>}
          {tab === 'Buat untuk pelanggan' && choice && (
            <section className="is-box">
              <label>
                Tema
                <select value={choice.id} onChange={(e) => select(Number(e.target.value))}>
                  {themes
                    .filter((t) => t.active)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </select>
              </label>
              <Purchase
                key={choice.id}
                admin
                theme={choice}
                done={(n) => {
                  setTab('Pesanan');
                  reload();
                  navigate(desk(true) + '/' + n);
                }}
              />
            </section>
          )}
        </>
      )}
    </div>
  );
}
