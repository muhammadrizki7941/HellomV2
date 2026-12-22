import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Stamp,
  Ticket,
  UsersRound,
} from 'lucide-react';
import {
  adminPost,
  label,
  message,
  money,
  rentalHistory,
  rentalMembers,
  rewardName,
  type Dashboard,
  type DirectoryMember,
  type RentalHistory,
} from '@/services/api/rental';

const voucherStates = {
  available: 'Tersedia',
  reserved: 'Terikat booking',
  used: 'Terpakai',
  expired: 'Kedaluwarsa',
};
const histories = { vouchers: 'Riwayat voucher', stamps: 'Stempel manual', bookings: 'Semua booking' };
const date = (value: string) =>
  new Date(value.replace(' ', 'T') + '+07:00').toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }) + ' WIB';

function Pager({ page, pages, change }: { page: number; pages: number; change: (next: number) => void }) {
  if (pages < 2) return null;
  return (
    <div className="rd-row rd-pages">
      <button disabled={page <= 1} onClick={() => change(page - 1)} aria-label="Sebelumnya">
        <ChevronLeft size={16} />
      </button>
      Halaman {page} dari {pages}
      <button disabled={page >= pages} onClick={() => change(page + 1)} aria-label="Selanjutnya">
        <ChevronRight size={16} />
      </button>
    </div>
  );
}

type StampTotals = Pick<DirectoryMember, 'manual' | 'balance' | 'earned' | 'spent'>;
function StampForm({ member, onSaved }: { member: DirectoryMember; onSaved: (result: StampTotals) => void }) {
  const [draft, setDraft] = useState<{ amount: number; reason: string; request_key: string }>();
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const reason = String(form.get('reason') || '').trim();
    if (reason.length < 3) {
      setError('Isi alasan minimal 3 karakter.');
      return;
    }
    setError('');
    setDraft({ amount: Number(form.get('amount')), reason, request_key: crypto.randomUUID() });
  }
  async function confirm() {
    if (!draft || pending) return;
    setPending(true);
    setError('');
    try {
      const result = await adminPost<StampTotals>('members/' + member.id + '/stamps', draft);
      setNotice(
        draft.amount + ' stempel ditambahkan. Saldo setelah penambahan ' + result.balance + ' stempel.',
      );
      setOpen(false);
      setDraft(undefined);
      onSaved(result);
    } catch (e) {
      setError(message(e));
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="rd-grant">
      {!open && (
        <button
          className="rd-primary"
          onClick={() => {
            setNotice('');
            setOpen(true);
          }}
        >
          <Plus size={16} /> Tambah stempel
        </button>
      )}
      {open && (
        <form onSubmit={review}>
          <label>
            Jumlah stempel (1–100)
            <input
              disabled={!!draft}
              type="number"
              name="amount"
              min="1"
              max="100"
              required
              defaultValue="1"
            />
          </label>
          <label>
            Alasan untuk catatan admin
            <input
              disabled={!!draft}
              name="reason"
              required
              minLength={3}
              maxLength={255}
              placeholder="Misalnya bonus pelanggan setia"
            />
          </label>
          {!draft && <button className="rd-primary">Tinjau</button>}
          {draft && (
            <div className="rd-check">
              <p>
                Tambahkan <strong>{draft.amount} stempel</strong> ke akun{' '}
                <strong>
                  {member.name} · {member.email}
                </strong>
                ?
              </p>
              <p>{draft.reason}</p>
              <button className="rd-primary" disabled={pending} type="button" onClick={() => void confirm()}>
                {pending ? 'Menyimpan…' : 'Ya, tambahkan'}
              </button>
            </div>
          )}
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setDraft(undefined);
              setOpen(false);
              setError('');
            }}
          >
            Batal
          </button>
        </form>
      )}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

function HistoryRows({ data }: { data: RentalHistory }) {
  if (!data.total) return <p className="rd-empty">Belum ada catatan di bagian ini.</p>;
  if (data.history === 'stamps')
    return data.items.map((g) => (
      <article key={g.id} className="rd-entry">
        <Stamp size={19} />
        <div>
          <strong>
            +{g.amount} stempel · {g.reason}
          </strong>
          <p>
            {g.admin_name || 'Admin'} #{g.admin_id} · {date(g.granted_at)}
          </p>
        </div>
      </article>
    ));
  if (data.history === 'bookings')
    return data.items.map((b) => (
      <article key={b.id} className="rd-entry">
        <div>
          <strong>
            {b.number} · {b.unit_name}
            {b.demo ? ' · DEMO' : ''}
          </strong>
          <p>
            {date(b.starts)} · {label[b.payment]}
          </p>
        </div>
        <div>
          <strong>{money(b.total - b.deposit + b.extra)}</strong>
          <p>{label[b.status]}</p>
        </div>
      </article>
    ));
  return data.items.map((v) => (
    <article key={v.id} className="rd-entry">
      <Ticket size={19} />
      <div>
        <strong>
          {rewardName(v)} · {v.cost ? v.cost + ' stempel' : 'Hadiah admin'}
        </strong>
        <p>
          Diterima {date(v.claimed)} · Berlaku hingga {date(v.expires)}
        </p>
        {v.number && <p>Booking terakhir · {v.number}</p>}
      </div>
      <span className={'rd-vstatus rd-vstatus-' + v.status}>{voucherStates[v.status]}</span>
    </article>
  ));
}

function Profile({
  initial,
  back,
  refreshed,
}: {
  initial: DirectoryMember;
  back: () => void;
  refreshed: Dashboard;
}) {
  const [history, setHistory] = useState<RentalHistory['history']>('vouchers');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<RentalHistory>();
  const [m, setMember] = useState(initial);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    rentalHistory(initial.id, history, page)
      .then((r) => {
        if (live) {
          setData(r);
          setMember(r.member);
          setError('');
        }
      })
      .catch((e) => {
        if (live) setError(message(e));
      });
    return () => {
      live = false;
    };
  }, [initial.id, history, page, revision, refreshed]);
  function show(section: RentalHistory['history'], next = 1) {
    setData(undefined);
    setError('');
    setHistory(section);
    setPage(next);
  }
  return (
    <section className="rd-directory">
      <div className="rd-row">
        <button onClick={back}>
          <ArrowLeft size={16} />
          Daftar member
        </button>
        <small>Member #{m.id}</small>
      </div>
      <div>
        <h2>{m.name}</h2>
        <p>{m.email}</p>
      </div>
      <div className="rd-stats">
        <div>
          <span>Saldo stempel</span>
          <strong>{m.balance}</strong>
          <small>
            {m.earned} dari sewa + {m.manual} manual − {m.spent} ditukar
          </small>
        </div>
        <div>
          <span>Transaksi selesai</span>
          <strong>{m.earned}</strong>
          <small>Dari {m.bookings} booking</small>
        </div>
        <div>
          <span>Total belanja</span>
          <strong>{money(m.revenue)}</strong>
          <small>Termasuk perpanjangan, tanpa deposit</small>
        </div>
        <div>
          <span>Voucher diterima</span>
          <strong>{m.issued}</strong>
          <small>Penukaran dan hadiah</small>
        </div>
      </div>
      <StampForm
        member={m}
        onSaved={(totals) => {
          setMember((current) => ({ ...current, ...totals }));
          show('stamps');
          setRevision((v) => v + 1);
        }}
      />
      <div className="rd-row">
        {(Object.keys(histories) as Array<keyof typeof histories>).map((key) => (
          <button
            key={key}
            aria-pressed={history === key}
            onClick={() => {
              if (history !== key) show(key);
            }}
          >
            {histories[key]}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert">
          {error} <button onClick={() => setRevision((v) => v + 1)}>Coba lagi</button>
        </p>
      )}
      {data ? (
        <div>
          <HistoryRows data={data} />
          <Pager page={page} pages={data.pages} change={(p) => show(history, p)} />
        </div>
      ) : (
        !error && <p>Memuat riwayat…</p>
      )}
    </section>
  );
}

export default function RentalDirectory({ refreshed }: { refreshed: Dashboard }) {
  const [term, setTerm] = useState('');
  const [query, setQuery] = useState({ q: '', page: 1 });
  const [selected, setSelected] = useState<DirectoryMember>();
  const [data, setData] = useState<Awaited<ReturnType<typeof rentalMembers>>>();
  const [error, setError] = useState('');
  useEffect(() => {
    if (selected) return;
    let live = true;
    rentalMembers(query.q, query.page)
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
  }, [query, selected, refreshed]);
  function find(q: string, page = 1) {
    setData(undefined);
    setError('');
    setQuery({ q, page });
  }
  if (selected)
    return (
      <Profile
        initial={selected}
        refreshed={refreshed}
        back={() => {
          setData(undefined);
          setSelected(undefined);
        }}
      />
    );
  return (
    <section className="rd-directory">
      <div>
        <h2>
          <UsersRound size={21} /> Daftar member {data && <small>· {data.total}</small>}
        </h2>
        <p>
          Member dengan aktivitas rental, stempel, atau voucher. Cari email lengkap untuk memberi stempel
          pertama ke akun baru.
        </p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          find(term.trim());
        }}
      >
        <input
          type="search"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          aria-label="Cari member"
          maxLength={255}
          placeholder="Nama, email, atau ID member"
        />
        <button className="rd-primary">
          <Search size={16} /> Cari
        </button>
        {query.q && (
          <button
            type="button"
            onClick={() => {
              setTerm('');
              find('');
            }}
          >
            Reset
          </button>
        )}
      </form>
      {error && (
        <p role="alert">
          {error} <button onClick={() => find(query.q, query.page)}>Coba lagi</button>
        </p>
      )}
      {!data && !error && <p>Memuat member…</p>}
      {data &&
        (!data.items.length ? (
          <p className="rd-empty">
            {query.q
              ? 'Member tidak ditemukan. Cek email akun pelanggan.'
              : 'Belum ada aktivitas member. Cari email akun untuk mulai menambahkan stempel.'}
          </p>
        ) : (
          <>
            <div className="rd-people">
              <div className="rd-person rd-columns">
                <span>Member</span>
                <span>Transaksi</span>
                <span>Total belanja</span>
                <span>Stempel</span>
                <span>Voucher</span>
              </div>
              {data.items.map((m) => (
                <button className="rd-person" key={m.id} onClick={() => setSelected(m)}>
                  <span>
                    <strong>{m.name}</strong>
                    <small>
                      #{m.id} · {m.email}
                    </small>
                  </span>
                  <span>
                    <small>Transaksi</small>
                    {m.earned}
                  </span>
                  <span>
                    <small>Belanja</small>
                    {money(m.revenue)}
                  </span>
                  <span>
                    <small>Stempel</small>
                    <b>{m.balance}</b>
                  </span>
                  <span>
                    <small>Voucher</small>
                    {m.issued}
                  </span>
                  <ArrowUpRight size={17} />
                </button>
              ))}
            </div>
            <p>
              Transaksi dihitung dari sewa berbayar yang selesai. Total belanja mencakup perpanjangan dan
              tidak termasuk deposit. Pilih member untuk melihat riwayat atau menambah stempel.
            </p>
            <Pager page={query.page} pages={data.pages} change={(p) => find(query.q, p)} />
          </>
        ))}
    </section>
  );
}
