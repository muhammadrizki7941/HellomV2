import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Film, RefreshCw, Upload, X } from 'lucide-react';
import {
  discardFilm, galleryPath, library, mediaUrl, retryFilm, sendPart, startFilm, updateFilm, workPath,
  type Library, type StudioFilm,
} from '@/services/api/wcc';
import './wcc-studio.css';

const labels = { uploading:'Mengunggah', processing:'Diproses', failed:'Gagal', ready:'Draf', published:'Terbit', archived:'Arsip' };
const message = (error: unknown) => error instanceof Error ? error.message : 'Operasi belum berhasil. Coba lagi.';
const fingerprint = (file: File) => JSON.stringify([file.name, file.size, file.lastModified]);
const progress = (v: StudioFilm) => Math.floor(v.received * 100 / v.bytes);
const resumeKey = (id: number) => 'wcc-upload-' + id;

function Editor({ initial, close, done }: { initial: StudioFilm; close: () => void; done: () => void }) {
  const [film, setFilm] = useState(initial);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  async function save() {
    setSaving(true);
    try {
      await updateFilm(film);
      if ((initial.status === 'published' || film.status === 'published') && 'BroadcastChannel' in window) {
        const channel = new BroadcastChannel('hellom-wcc');
        channel.postMessage('refresh');
        channel.close();
      }
      done();
    }
    catch (e) { setError(message(e)); setSaving(false); }
  }
  return (
    <dialog ref={dialog} className="studio-editor" aria-label="Edit video" onCancel={e => { e.preventDefault(); if (!saving) close(); }}>
      <form onSubmit={e => { e.preventDefault(); void save(); }}>
        <div>
          <video controls playsInline ref={player} poster={mediaUrl(film.media.poster)} src={mediaUrl(film.media.play)} />
          <button type="button" onClick={() => setFilm({...film, cover_ms:Math.min(Math.round((player.current?.currentTime || 0)*1000), film.duration_ms - 200)})}>Jadikan frame ini sampul</button>
          <small>Sampul pada {(film.cover_ms/1000).toFixed(2)} detik</small>
        </div>
        <div>
          <header><h2>Detail karya</h2><button type="button" onClick={close} disabled={saving} aria-label="Tutup"><X size={18}/></button></header>
          <label>Judul<input required maxLength={120} value={film.title} onChange={e => setFilm({...film,title:e.target.value})} /></label>
          <label>Koleksi<input list="wcc-collections" required maxLength={80} value={film.collection} onChange={e => setFilm({...film,collection:e.target.value})} /></label>
          <label>Deskripsi<textarea rows={3} maxLength={1500} value={film.description || ''} onChange={e => setFilm({...film,description:e.target.value})} /></label>
          <label>Urutan (angka kecil lebih dulu)<input type="number" min="0" max="99999" required value={film.sort_order} onChange={e => setFilm({...film,sort_order:Number(e.target.value)})} /></label>
          <label className="studio-check"><input type="checkbox" checked={film.is_featured} onChange={e => setFilm({...film,is_featured:e.target.checked})} />Utamakan di galeri</label>
          <label className="studio-check"><input type="checkbox" checked={film.consent} onChange={e => setFilm({...film,consent:e.target.checked,status: !e.target.checked && film.status === 'published' ? 'archived' : film.status})} />Izin publikasi klien sudah diperoleh</label>
          <label>Status<select value={film.status} onChange={e => setFilm({...film,status:e.target.value as StudioFilm['status']})}>
            <option value="ready">Draf</option><option disabled={!film.consent} value="published">Terbit</option><option value="archived">Arsip</option>
          </select></label>
          {film.is_demo && <small>Demo hanya tampil di galeri lokal selama belum ada karya asli yang terbit.</small>}
          {error && <p role="alert">{error}</p>}
          <button type="submit" className="studio-primary" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan perubahan'}</button>
        </div>
      </form>
    </dialog>
  );
}

export default function WccStudio() {
  const [data, setData] = useState<Library>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [collection, setCollection] = useState('Akad');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState<StudioFilm | null>(null);
  const [uploading, setUploading] = useState(false);
  const [current, setCurrent] = useState<StudioFilm | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const paused = useRef(false);
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const seq = ++generation.current;
    try {
      const result = await library(page,query);
      if (seq === generation.current) setData(result);
    } catch (e) { if (seq === generation.current) setError(message(e)); }
  }, [page,query]);

  useEffect(() => {
    paused.current = false;
    return () => { paused.current = true; };
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (!data?.items.some(film => film.status === 'processing') || uploading) return;
    const id = window.setInterval(() => void refresh(), 5000);
    return () => clearInterval(id);
  }, [data,uploading,refresh]);

  async function upload(files: File[], resume?: StudioFilm) {
    if (!data || !files.length || uploading) return;
    setNotice(''); setError(''); setUploading(true); paused.current = false;
    const errors: string[] = [];
    let complete = 0;
    for (const file of files) {
      if (paused.current) break;
      try {
        if (file.size < 1 || file.size > data.max || !/\.(mp4|mov|webm)$/i.test(file.name)) throw new Error('Format atau ukuran tidak sesuai.');
        if (resume && (resume.bytes !== file.size || localStorage.getItem(resumeKey(resume.id)) !== fingerprint(file))) {
          throw new Error('Pilih file asli di browser yang digunakan untuk mengunggah.');
        }
        let film = resume ?? await startFilm(file.name.replace(/\.[^.]+$/, '').slice(0,120) || 'Video', collection.trim(), file.size);
        localStorage.setItem(resumeKey(film.id),fingerprint(file));
        setCurrent(film);
        while (film.status === 'uploading' && !paused.current) {
          const chunk = file.slice(film.received,film.received + data.chunk);
          film = await sendPart(film.id,film.received,chunk);
          setCurrent(film);
        }
        if (film.status !== 'uploading') {
          complete++;
          localStorage.removeItem(resumeKey(film.id));
        }
      } catch (e) { errors.push(file.name + ' — ' + message(e)); }
    }
    setUploading(false); setCurrent(null); setPage(1); setQuery(''); setSearch('');
    setNotice(paused.current ? 'Unggahan dijeda. Gunakan Lanjutkan dengan file yang sama.' : complete + ' video masuk antrean. Buka draf setelah diproses.');
    setError(errors.join(' • ')); void refresh();
  }

  async function manage(film: StudioFilm, discard: boolean) {
    if (discard && !window.confirm('Buang berkas belum selesai “' + film.title + '”?')) return;
    setError('');
    try {
      if (discard) { await discardFilm(film.id); localStorage.removeItem(resumeKey(film.id)); }
      else await retryFilm(film.id);
      await refresh();
    } catch (e) { setError(message(e)); }
  }

  return (
    <div className="studio">
      <header><div><small>SHOWCASE / WCC</small><h1>Wedding Content</h1></div>
        <Link to={galleryPath} target="_blank">Lihat galeri <ArrowUpRight size={16} /></Link></header>
      <section className="studio-upload">
        <div><h2>Unggah video portrait</h2><p>MP4, MOV atau WebM · maksimal 512 MB dan 5 menit per video. Pilih beberapa file sekaligus.</p></div>
        <label>Koleksi awal<input value={collection} maxLength={80} list="wcc-collections" disabled={uploading} onChange={e => setCollection(e.target.value)} /></label>
        <datalist id="wcc-collections">{Array.from(new Set(['Akad','Resepsi','Lamaran','Persiapan',...(data?.collections ?? [])])).map(c => <option value={c} key={c}/>)}</datalist>
        <input type="file" hidden ref={picker} multiple accept=".mov,.mp4,.webm" onChange={e => { void upload(Array.from(e.target.files ?? [])); e.target.value=''; }} />
        <button className="studio-primary" disabled={!data || uploading || !collection.trim()} onClick={() => picker.current?.click()}><Upload size={17}/> Pilih video</button>
      </section>
      {current && <div className="studio-progress">{current.title} · {progress(current)}% <progress value={current.received} max={current.bytes}/><button onClick={() => { paused.current=true; }}>Jeda</button></div>}
      <p role="status">{notice}</p>{error && <p role="alert">{error}</p>}
      <form className="studio-search" onSubmit={e => {e.preventDefault(); setPage(1); setQuery(search.trim());}}>
        <input aria-label="Cari judul" placeholder="Cari judul video" value={search} onChange={e => setSearch(e.target.value)} maxLength={120} />
        <button>Cari</button><button type="button" aria-label="Muat ulang" onClick={() => {setError(''); void refresh();}}><RefreshCw size={16}/></button>
      </form>
      {data && !data.items.length && <p>Tidak ada video.</p>}
      <div className="studio-list">
        {data?.items.map(film => <article key={film.id}>
          {film.media.poster ? <img src={mediaUrl(film.media.poster)} alt="" loading="lazy"/> : <Film size={38}/>}
          <div><small>{film.is_demo ? 'DEMO · ' : ''}{film.collection} · {labels[film.status]} {film.is_featured && '★'}</small>
            <h3>{film.title}</h3>
            {film.error && <p role="alert">{film.error}</p>}
            {film.status === 'uploading' && <small>{progress(film)}%</small>}
          </div>
          <div className="studio-actions">
            {film.status === 'published' && !film.is_demo && <Link to={workPath(film.slug)} target="_blank">Lihat</Link>}
            {film.status === 'uploading' && !uploading && <label>Lanjutkan<input type="file" hidden accept=".mov,.mp4,.webm" onChange={e => {void upload(Array.from(e.target.files ?? []),film);e.target.value='';}} /></label>}
            {film.status === 'failed' && <button onClick={() => void manage(film,false)}>Proses ulang</button>}
            {['uploading','failed'].includes(film.status) && !uploading && <button onClick={() => void manage(film,true)}>Buang</button>}
            {film.media.play && <button onClick={() => setEditing(film)}>Edit & tinjau</button>}
          </div>
        </article>)}
      </div>
      {data && (page > 1 || data.pages > 1) && <footer><button disabled={page===1} onClick={() => setPage(page-1)}>Sebelumnya</button> {page} / {data.pages} <button disabled={page>=data.pages} onClick={() => setPage(page+1)}>Berikutnya</button></footer>}
      {editing && <Editor initial={editing} close={() => setEditing(null)} done={() => {setEditing(null);setNotice('Perubahan disimpan.');setError('');void refresh();}}/>}
    </div>
  );
}
