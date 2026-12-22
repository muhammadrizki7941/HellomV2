import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  api,
  catalog,
  errorText,
  media,
  upload,
  type Fields,
  type Order,
  type Project,
  type Theme,
} from './api';
import { Experience } from './Event';

const steps = ['Pasangan', 'Acara', 'Cerita & media', 'Hadiah', 'Terbit & versi', 'Tamu & RSVP'];
const joinUrl = (p: Project) => location.origin + '/undangan/acara/' + p.slug;
const attend: Record<string, string> = { yes: 'Hadir', no: 'Berhalangan', maybe: 'Belum pasti' };

function Guests({ p, update }: { p: Project & { orderId: number }; update: (project: Project) => void }) {
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const base = 'projects/' + p.orderId;
  async function action(path: string, data: object) {
    setPending(true);
    setError('');
    try {
      const result = await api<{ token?: string }>(false, base + '/' + path, data);
      if (result?.token) setLink(joinUrl(p) + '#t=' + result.token);
      else setLink('');
      const fresh = await api<Project>(false, base);
      update({ ...p, guests: fresh.guests, responses: fresh.responses });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setPending(false);
    }
  }
  function csv() {
    const rows = [
      ['Nama', 'Kehadiran', 'Jumlah', 'Ucapan'],
      ...p.responses.map((w) => [w.name, attend[w.attendance], String(w.people), w.message || '']),
    ];
    const text = rows
      .map((row) =>
        row.map((v) => '"' + (/^\s*[=+\-@]/.test(v) ? "'" : '') + v.replaceAll('"', '""') + '"').join(','),
      )
      .join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rsvp.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }
  return (
    <fieldset disabled={pending}>
      <h3>Tautan tamu</h3>
      <p>
        Tautan baru hanya ditampilkan sekali. Salin dan simpan sebelum meninggalkan halaman. Tautan bisa
        dibuka setelah undangan terbit.
      </p>
      <form
        className="is-row"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          void action('guests', Object.fromEntries(new FormData(form)));
          form.reset();
        }}
      >
        <input name="name" required maxLength={100} placeholder="Nama tamu" aria-label="Nama tamu" />
        <button>Buat tautan</button>
      </form>
      {link && (
        <label>
          Tautan privat
          <input readOnly value={link} onFocus={(e) => e.target.select()} />
          <button onClick={() => void navigator.clipboard.writeText(link)}>Salin tautan</button>
        </label>
      )}
      {p.guests.map((g) => (
        <div key={g.id} className="is-row">
          {g.name}
          <button
            onClick={() => {
              if (confirm('Cabut tautan tamu ini?')) void action('moderate', { id: g.id, action: 'revoke' });
            }}
          >
            Cabut tautan
          </button>
        </div>
      ))}
      <div className="is-row">
        <h3>
          {p.responses.length} jawaban ·{' '}
          {p.responses.filter((w) => w.attendance === 'yes').reduce((s, w) => s + w.people, 0)} orang hadir
        </h3>
        <button onClick={csv}>Ekspor CSV</button>
        <button
          onClick={() =>
            void api<Project>(false, base)
              .then((f) => update({ ...p, responses: f.responses, guests: f.guests }))
              .catch((e) => setError(errorText(e)))
          }
        >
          Segarkan
        </button>
      </div>
      {p.responses.map((w) => (
        <div className="is-box" key={w.id}>
          <b>
            {w.name} · {attend[w.attendance]} ({w.people})
          </b>
          <p>{w.message}</p>
          {w.message && (
            <button
              onClick={() => void action('moderate', { id: w.id, action: w.approved ? 'hide' : 'approve' })}
            >
              {w.approved ? 'Sembunyikan ucapan' : 'Tampilkan ucapan dan nama'}
            </button>
          )}
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}

export default function Editor({ order: o, admin }: { order: Order; admin: boolean }) {
  const [p, setP] = useState<Project>();
  const [f, setF] = useState<Fields>({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState(0);
  const [preview, setPreview] = useState(false);
  const [seen, setSeen] = useState(false);
  const [progress, setProgress] = useState<number>();
  const [latest, setLatest] = useState<Theme>();
  const path = 'projects/' + o.id;
  const load = useCallback(async () => {
    setError('');
    try {
      const data = await api<Project>(admin, path);
      setP(data);
      setF(data.fields);
      setDirty(false);
      setSeen(false);
    } catch (e) {
      setError(errorText(e));
    }
  }, [admin, path]);
  useEffect(() => {
    void load();
    void catalog()
      .then((c) => setLatest(c.themes.find((t) => t.slug === o.theme.slug)))
      .catch(() => {});
  }, [load, o.theme.slug]);
  const change = (values: Fields) => {
    setError('');
    setF((old) => ({ ...old, ...values }));
    setDirty(true);
    setSeen(false);
  };
  const save = useCallback(
    async (action = 'save', extra: object = {}) => {
      if (!p || saving) return;
      setSaving(true);
      setError('');
      if (action === 'save') setDirty(false);
      try {
        const result = await api<Project>(
          admin,
          path,
          { ...(action === 'save' ? f : {}), action, revision: p.revision, ...extra },
          true,
        );
        setP(result);
        if (action !== 'save') {
          setF(result.fields);
          setSeen(false);
        }
      } catch (e) {
        if (action === 'save') setDirty(true);
        setError(errorText(e));
      } finally {
        setSaving(false);
      }
    },
    [admin, p, path, f, saving],
  );
  useEffect(() => {
    if (!p || saving || error || progress !== undefined || !dirty) return;
    const timer = setTimeout(() => void save(), 1200);
    return () => clearTimeout(timer);
  }, [save, dirty, error, saving, f, p, progress]);
  const pending = dirty || saving || progress !== undefined;
  useEffect(() => {
    if (!pending) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [pending]);
  async function add(file: File, type: 'portrait' | 'photos' | 'music') {
    if (!p) return;
    setProgress(0);
    setError('');
    try {
      const result = await upload(file, type === 'music' ? 'music' : 'photo', admin, setProgress, o.id);
      setP({ ...p, urls: { ...p.urls, [result.key]: result.url } });
      change({ [type]: type === 'photos' ? [...(f.photos || []), result.key] : result.key });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setProgress(undefined);
    }
  }
  const input = (key: Exclude<keyof Fields, 'photos'>, name: string, type = 'text') => (
    <label>
      {name}
      {type === 'textarea' ? (
        <textarea
          rows={4}
          maxLength={key === 'story' ? 3000 : 1400}
          value={f[key] || ''}
          onChange={(e) => change({ [key]: e.target.value })}
        />
      ) : (
        <input
          type={type}
          maxLength={type === 'url' ? 1000 : 240}
          value={f[key] || ''}
          onChange={(e) => change({ [key]: e.target.value })}
        />
      )}
    </label>
  );
  const picker = (key: 'photos' | 'portrait' | 'music', label: string) => (
    <label>
      {label}
      <input
        type="file"
        accept={key === 'music' ? '.mp3,.m4a,.ogg' : '.jpeg,.jpg,.webp,.png'}
        disabled={saving || progress !== undefined}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void add(file, key);
          e.target.value = '';
        }}
      />
    </label>
  );
  if (!p) return <p>{error || 'Membuka draf…'}</p>;
  const ready = !pending && !error;
  return (
    <div className="is-box">
      <div className="is-row">
        <h2>
          {p.theme.name} · v{p.theme.version}
        </h2>
        <span role="status">
          {progress !== undefined
            ? 'Unggah ' + progress + '%'
            : saving
              ? 'Menyimpan…'
              : dirty
                ? 'Belum tersimpan'
                : 'Tersimpan · revisi ' + p.revision}
        </span>
        <button
          disabled={!ready}
          onClick={() => {
            setPreview(true);
            setSeen(true);
          }}
        >
          Pratinjau ponsel
        </button>
        {dirty && (
          <button disabled={saving || progress !== undefined} onClick={() => void save()}>
            Simpan
          </button>
        )}
      </div>
      {admin && (
        <p>
          Pesanan dibantu · {o.brief?.contact} · {o.brief?.instructions}. Pemilik dapat meninjau draf ini dari
          Undangan Saya dan menerbitkannya.
        </p>
      )}
      {error && (
        <div role="alert">
          {error}{' '}
          <button
            onClick={() => {
              if (!dirty || confirm('Muat ulang dan abaikan perubahan yang belum disimpan?')) void load();
            }}
          >
            Muat ulang
          </button>
        </div>
      )}
      <div className="is-row">
        {steps.slice(0, admin ? 5 : 6).map((s, i) => (
          <button key={s} aria-pressed={step === i} onClick={() => setStep(i)}>
            {i + 1}. {admin && i === 4 ? 'Riwayat' : s}
          </button>
        ))}
      </div>
      {step === 0 && (
        <div className="is-fields">
          {input('bride', 'Nama mempelai wanita')}
          {input('groom', 'Nama mempelai pria')}
          {input('brideParents', 'Orang tua mempelai wanita')}
          {input('groomParents', 'Orang tua mempelai pria')}
        </div>
      )}
      {step === 1 && (
        <div className="is-fields">
          <label>
            Zona waktu
            <select value={f.zone || ''} onChange={(e) => change({ zone: e.target.value })}>
              <option value="">Pilih zona</option>
              {['WIB', 'WITA', 'WIT'].map((z) => (
                <option key={z}>{z}</option>
              ))}
            </select>
          </label>
          {input('dress', 'Ketentuan busana (opsional)')}
          {input('date', 'Tanggal akad', 'date')}
          {input('time', 'Jam akad', 'time')}
          {input('venue', 'Lokasi akad')}
          {input('map', 'Tautan peta HTTPS', 'url')}
          {input('date2', 'Tanggal resepsi (jika berbeda)', 'date')}
          {input('time2', 'Jam resepsi (opsional)', 'time')}
          {input('venue2', 'Lokasi resepsi')}
          {input('map2', 'Peta resepsi HTTPS', 'url')}
        </div>
      )}
      {step === 2 && (
        <>
          {input('quote', 'Kutipan atau doa', 'textarea')}
          {input('story', 'Cerita pasangan', 'textarea')}
          {picker('portrait', 'Foto pasangan · maksimal 5 MB')}
          {f.portrait && (
            <div>
              <img src={media(p.urls[f.portrait])} alt="Pasangan" />
              <button onClick={() => change({ portrait: '' })}>Lepas foto</button>
            </div>
          )}
          {(f.photos?.length || 0) < 12 && picker('photos', 'Tambah foto galeri · maksimal 12 foto')}
          <div className="is-row">
            {f.photos?.map((k) => (
              <div key={k}>
                <img src={media(p.urls[k])} alt="Galeri" />
                <button onClick={() => change({ photos: f.photos?.filter((x) => x !== k) })}>Lepas</button>
              </div>
            ))}
          </div>
          {picker('music', 'Musik milik Anda · MP3, M4A atau OGG hingga 12 MB')}
          {!preview && (f.music || p.theme.soundtrack_url) && (
            <>
              <span>{f.music ? 'Musik pribadi' : 'Musik bawaan tema'}</span>
              <audio
                controls
                preload="none"
                src={media(f.music ? p.urls[f.music] : p.theme.soundtrack_url)}
              />
            </>
          )}
          {f.music && <button onClick={() => change({ music: '' })}>Lepas musik</button>}
        </>
      )}
      {step === 3 && (
        <>
          {input('gift', 'Pesan hadiah (opsional)')}
          {input('bank', 'Nomor rekening')}
          {input('accountName', 'Bank dan nama penerima')}
          <p>Detail hadiah akan terlihat oleh semua orang yang bisa membuka undangan.</p>
        </>
      )}
      {step === 4 && (
        <fieldset disabled={!ready}>
          {!admin && (
            <>
              <p>
                {p.published ? 'Terbit · perubahan draf perlu diterbitkan ulang' : 'Belum terbit'} · Aktif
                hingga {p.expires.slice(0, 10)}
              </p>
              <div className="is-row">
                <button onClick={() => void save('settings', { private: !p.private, rsvp: p.rsvp })}>
                  {p.private ? 'Akses khusus tamu · Buka umum' : 'Akses umum · Batasi ke tamu'}
                </button>
                <button onClick={() => void save('settings', { private: p.private, rsvp: !p.rsvp })}>
                  {p.rsvp ? 'Tutup RSVP' : 'Buka RSVP'}
                </button>
                {p.published && <button onClick={() => void save('hide')}>Sembunyikan undangan</button>}
              </div>
              {p.published && !p.private && (
                <a target="_blank" rel="noreferrer" href={joinUrl(p)}>
                  {joinUrl(p)}
                </a>
              )}
              {!seen && <p>Buka pratinjau terakhir untuk memeriksa nama, acara, dan pengaturan akses.</p>}
              <button
                className="is-main"
                disabled={!seen}
                onClick={() => {
                  if (
                    confirm(
                      'Setujui pratinjau ini dan terbitkan ' +
                        (p.private ? 'khusus tamu' : 'untuk umum') +
                        '?',
                    )
                  )
                    void save('publish', { approved: true });
                }}
              >
                Setujui & terbitkan
              </button>
              {latest && latest.version > p.theme.version && (
                <button onClick={() => void save('upgrade', { theme_version: latest.version })}>
                  Coba tema v{latest.version} di draf
                </button>
              )}
            </>
          )}
          <h3>Riwayat draf</h3>
          <p>Pemulihan membuat revisi baru. Versi terbit tetap berlaku.</p>
          {p.history.slice(1).map((h) => (
            <div className="is-row" key={h.revision}>
              v{h.revision} · {h.created_at} UTC{' '}
              <button onClick={() => void save('restore', { restore: h.revision })}>Pulihkan</button>
            </div>
          ))}
        </fieldset>
      )}
      {step === 5 && ready && <Guests p={{ ...p, orderId: o.id }} update={setP} />}
      {step < 4 && (
        <button className="is-main" disabled={pending} onClick={() => setStep(step + 1)}>
          Berikutnya →
        </button>
      )}
      {preview &&
        createPortal(
          <Experience invite={{ ...p, fields: f }} onClose={() => setPreview(false)} />,
          document.body,
        )}
    </div>
  );
}
