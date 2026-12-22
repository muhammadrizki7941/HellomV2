import { useEffect, useState, useSyncExternalStore, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Eye, EyeOff, Flower2, Play, SlidersHorizontal } from 'lucide-react';
import { ApiError, getSessionEventName, getSessionUser, getToken, setSession } from '@/services/api/client';
import { login, register, type HellomUser } from '@/services/api/auth';
import { usePageMeta } from '@/components/site/PageHero';
import { api, catalog, desk, errorText, price, sample, styles, themePath, type Theme } from './api';
import { Front } from './Event';
import './catalog.css';

function subscribeSession(onChange: () => void) {
  window.addEventListener(getSessionEventName(), onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(getSessionEventName(), onChange);
    window.removeEventListener('storage', onChange);
  };
}

export function Purchase({
  theme,
  admin = false,
  done,
}: {
  theme: Theme;
  admin?: boolean;
  done?: (id: number) => void;
}) {
  const { state } = useLocation();
  const navigate = useNavigate();
  const [names, setNames] = useState({ bride: state?.names?.bride || '', groom: state?.names?.groom || '' });
  const [assisted, setAssisted] = useState(admin);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [key] = useState(() => crypto.randomUUID());
  const token = useSyncExternalStore(subscribeSession, getToken);
  const guest = !admin && !token;
  const [signup, setSignup] = useState(true);
  const [visible, setVisible] = useState(false);
  function switchMode() {
    setSignup(!signup);
    setVisible(false);
    setError('');
  }
  async function buy(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    const field = (name: string) => String(form.get(name) ?? '').trim();
    const bride = field('bride'),
      groom = field('groom');
    if (!bride || !groom) return setError('Isi nama kedua mempelai.');
    if (assisted && !field('contact')) return setError('Isi kontak untuk dihubungi admin.');
    setBusy(true);
    setError('');
    try {
      if (guest) {
        const email = field('email').toLowerCase();
        const password = String(form.get('password') ?? '');
        const name = bride + ' & ' + groom;
        const session = signup
          ? await register({ email, password, name, organization_name: 'Undangan ' + name })
          : await login(email, password);
        setSession(session.token, session.user);
      }
      if (!admin) {
        const user = getSessionUser<HellomUser>();
        if (user?.must_change_password) {
          navigate('/auth/change-password');
          return;
        }
        if (user?.role === 'super_admin' || user?.pos_access?.is_cashier) {
          setError('Gunakan akun pelanggan untuk memesan undangan.');
          return;
        }
      }
      // Only order fields belong in the invitation brief. Credentials stay with auth.
      const result = await api<{ id: number }>(admin, 'orders', {
        bride,
        groom,
        ...(admin ? { account: field('account') } : {}),
        ...(assisted
          ? {
              contact: field('contact'),
              date: field('date'),
              venue: field('venue'),
              instructions: field('instructions'),
            }
          : {}),
        slug: theme.slug,
        version: theme.version,
        request_key: key,
        assisted,
      });
      if (done) done(result.id);
      else navigate(desk() + '/' + result.id, { replace: true });
    } catch (e) {
      if (e instanceof ApiError && e.code === 'INVALID_CREDENTIALS') {
        setError('Email atau kata sandi salah. Periksa kembali dan coba lagi.');
      } else if (guest && signup && e instanceof ApiError && e.fieldErrors.email) {
        setError('Periksa alamat email. Jika email ini sudah terdaftar, pilih Masuk untuk melanjutkan.');
      } else if (guest && getToken()) {
        setError('Kamu sudah masuk. Pesanan belum terkonfirmasi. ' + errorText(e));
      } else if (!guest && !admin && !getToken()) {
        setSignup(false);
        setError('Sesi berakhir. Masuk lagi untuk melanjutkan pesanan ini.');
      } else {
        setError(errorText(e));
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="ic-purchase" onSubmit={buy} aria-busy={busy}>
      <fieldset className="ic-fields" disabled={busy}>
        <div className="ic-names">
          {(['bride', 'groom'] as const).map((k, i) => (
            <label key={k}>
              {i ? 'Nama mempelai pria' : 'Nama mempelai wanita'}
              <input
                required
                autoComplete="off"
                name={k}
                maxLength={80}
                placeholder={sample[k]}
                value={names[k]}
                onChange={(e) => setNames({ ...names, [k]: e.target.value })}
              />
            </label>
          ))}
        </div>
        {!admin && (
          <>
            <Link
              className="ic-preview"
              state={{ names: { bride: names.bride || sample.bride, groom: names.groom || sample.groom } }}
              to={themePath(theme) + '/demo'}
            >
              <Play size={15} /> Coba dengan nama kami
            </Link>
            <div className="ic-options">
              <button type="button" aria-pressed={!assisted} onClick={() => setAssisted(false)}>
                Buat sendiri
              </button>
              <button type="button" aria-pressed={assisted} onClick={() => setAssisted(true)}>
                Dibantu admin
              </button>
            </div>
          </>
        )}
        {admin && (
          <label>
            Email akun pemesan
            <input name="account" required type="email" />
          </label>
        )}
        {assisted && (
          <>
            <label>
              Kontak untuk dihubungi
              <input name="contact" required maxLength={100} />
            </label>
            <label>
              Tanggal acara
              <input name="date" type="date" />
            </label>
            <label>
              Lokasi acara
              <input name="venue" maxLength={240} />
            </label>
            <label>
              Catatan untuk admin
              <textarea name="instructions" maxLength={1500} />
            </label>
          </>
        )}
        <div className="ic-price">
          <span>Tema · {theme.days} hari</span>
          <b>{price(theme.price)}</b>
        </div>
        {assisted && (
          <div className="ic-price">
            <span>Jasa penyiapan</span>
            <b>{price(theme.assistance)}</b>
          </div>
        )}
        <div className="ic-price">
          <strong>Total</strong>
          <strong>{price(theme.price + (assisted ? theme.assistance : 0))}</strong>
        </div>
        {guest && (
          <div className="ic-auth">
            <div className="ic-auth-header">
              <strong>{signup ? 'Buat akun' : 'Masuk ke akun'}</strong>
              <small>
                {signup ? 'Sudah punya akun?' : 'Belum punya akun?'}{' '}
                <button type="button" onClick={switchMode}>
                  {signup ? 'Masuk' : 'Buat akun'}
                </button>
              </small>
            </div>
            <small>
              {signup
                ? 'Setelah mendaftar, kamu langsung masuk ke dashboard untuk melanjutkan pembayaran.'
                : 'Gunakan akun Hellomspace untuk melanjutkan pesanan ini.'}
            </small>
            <label>
              Email
              <input
                type="email"
                name="email"
                autoComplete="username"
                autoCapitalize="none"
                placeholder="nama@email.com"
                maxLength={255}
                required
              />
            </label>
            <label>
              Kata sandi
              <span className="ic-password">
                <input
                  key={signup ? 'new' : 'current'}
                  type={visible ? 'text' : 'password'}
                  name="password"
                  autoComplete={signup ? 'new-password' : 'current-password'}
                  minLength={signup ? 8 : undefined}
                  placeholder={signup ? 'Minimal 8 karakter' : 'Kata sandi akunmu'}
                  required
                />
                <button
                  type="button"
                  aria-label={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            </label>
            {signup ? (
              <small>
                Dengan mendaftar, kamu menyetujui{' '}
                <Link to="/terms" target="_blank" rel="noreferrer">
                  Syarat &amp; Ketentuan
                </Link>{' '}
                Hellomspace.
              </small>
            ) : (
              <small>
                <Link to="/forgot-password" target="_blank" rel="noreferrer">
                  Lupa kata sandi?
                </Link>
              </small>
            )}
          </div>
        )}
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} className="ic-primary">
        {busy
          ? 'Menyimpan…'
          : admin
            ? 'Buat pesanan pelanggan'
            : !guest
              ? 'Lanjut ke pesanan'
              : signup
                ? 'Buat akun & lanjut pesan'
                : 'Masuk & lanjut pesan'}{' '}
        <ArrowRight size={18} />
      </button>
    </form>
  );
}

export default function InviteCatalog() {
  const { slug } = useParams();
  const [themes, setThemes] = useState<Theme[]>([]);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [category, setCategory] = useState('Semua');
  const [sort, setSort] = useState('default');
  const selected = themes.find((t) => t.slug === slug);
  usePageMeta(
    selected?.name || 'Undangan Digital',
    'Pilih tema dan buat undangan pernikahan digitalmu di Hellomspace.',
    selected ? themePath(selected) : '/undangan',
  );
  useEffect(() => {
    catalog()
      .then((v) => setThemes(v.themes))
      .catch((e) => setError(errorText(e)))
      .finally(() => setLoaded(true));
  }, []);
  const filtered = themes.filter(
    (t) =>
      category === 'Semua' ||
      (category === 'Adat Jawa'
        ? ['heritage', 'palace'].includes(t.design)
        : category === 'Ilustrasi'
          ? ['meadow', 'sky'].includes(t.design)
          : t.design === 'seal'),
  );
  if (sort !== 'default') filtered.sort((a, b) => (sort === 'asc' ? a.price - b.price : b.price - a.price));
  return (
    <div className="ic">
      {!slug ? (
        <>
          <div className="ic-heading">
            <div>
              <small>
                <Flower2 size={17} /> HELLOMSPACE &nbsp; / &nbsp; UNDANGAN DIGITAL
              </small>
              <h1>
                Undangan <em>pernikahan.</em>
              </h1>
              <p>Pilih tema, coba nama kalian, lalu buat sendiri atau minta bantuan kami.</p>
            </div>
            <Link
              className="ic-account"
              to={getToken() ? desk() : '/login'}
              onClick={() => {
                if (!getToken()) localStorage.setItem('hellom_intended_url', desk());
              }}
            >
              Undangan saya <ArrowUpRight size={18} />
            </Link>
          </div>
          <div className="ic-tools">
            <div>
              {['Semua', 'Adat Jawa', 'Ilustrasi', 'Klasik'].map((x) => (
                <button key={x} aria-pressed={category === x} onClick={() => setCategory(x)}>
                  {x}
                </button>
              ))}
            </div>
            <label>
              <SlidersHorizontal size={15} />
              <select aria-label="Urutkan tema" value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="default">Pilihan studio</option>
                <option value="asc">Harga terendah</option>
                <option value="desc">Harga tertinggi</option>
              </select>
            </label>
          </div>
          <div className="ic-grid">
            {filtered.map((t) => (
              <article key={t.id}>
                <Link className="ic-card" aria-label={'Demo ' + t.name} to={themePath(t) + '/demo'}>
                  <div className="ic-sheet">
                    <Front theme={t} />
                  </div>
                  <span>
                    <Play size={14} fill="currentColor" /> Lihat demo
                  </span>
                </Link>
                <Link to={themePath(t)} className="ic-title">
                  <div>
                    <small>{styles[t.design]}</small>
                    <h2>{t.name}</h2>
                  </div>
                  <ArrowUpRight />
                </Link>
                <p>
                  {price(t.price)} <span>· {t.days} hari</span>
                </p>
                <div className="ic-features">
                  Musik · Peta {t.sections.includes('rsvp') ? '· RSVP' : ''}{' '}
                  {t.sections.includes('gallery') ? '· Galeri' : ''}
                </div>
                <Link className="ic-choose" to={themePath(t)}>
                  Pilih tema <ArrowRight size={17} />
                </Link>
              </article>
            ))}
          </div>
        </>
      ) : (
        <>
          <Link to="/undangan" className="ic-return">
            ← Semua tema
          </Link>
          {selected && (
            <div className="ic-detail">
              <Link className="ic-card" to={themePath(selected) + '/demo'}>
                <div className="ic-sheet">
                  <Front theme={selected} />
                </div>
                <span>
                  <Play size={15} /> Putar demo
                </span>
              </Link>
              <div>
                <small>{styles[selected.design]}</small>
                <h1>{selected.name}</h1>
                <p>{selected.description}</p>
                <Purchase theme={selected} key={selected.id} />
              </div>
            </div>
          )}
        </>
      )}
      {error ? (
        <p role="alert">
          {error} <button onClick={() => location.reload()}>Coba lagi</button>
        </p>
      ) : !loaded ? (
        <p>Menyiapkan tema…</p>
      ) : (slug && !selected) || (!slug && !filtered.length) ? (
        <p>Tema belum tersedia.</p>
      ) : null}
    </div>
  );
}
