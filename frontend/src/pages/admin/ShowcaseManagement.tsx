import { useAdminDialog } from '@/components/admin/useAdminDialog';
import { Link } from 'react-router-dom';
import { useState, useEffect, useCallback } from 'react';
import {
  Plus, X, Save, AlertCircle, Film, Image, ExternalLink,
  GripVertical, Eye, EyeOff, Upload, Loader2, Star, Globe, Calendar, Play
} from 'lucide-react';
import {
  getAdminPortfolios, createAdminPortfolio, updateAdminPortfolio, deleteAdminPortfolio,
  getAdminClients, createAdminClient, updateAdminClient, deleteAdminClient,
  uploadShowcaseMedia,
  type ShowcasePortfolio, type ShowcaseClient,
} from '@/lib/hellomApi';

type Tab = 'portfolios' | 'clients';

const INITIAL_PORTFOLIO = {
  title: '',
  description: '',
  full_description: '',
  video_url: '',
  thumbnail_url: '',
  client_name: '',
  project_year: '',
  project_url: '',
  category: '',
  sort_order: 0,
  is_published: true,
  is_featured: false,
};

const INITIAL_CLIENT: Omit<ShowcaseClient, 'id' | 'created_at'> = {
  name: '', logo_url: '', website_url: '', sort_order: 0, is_published: true,
};

export default function ShowcaseManagement() {
  const [tab, setTab] = useState<Tab>('portfolios');
  const [portfolios, setPortfolios] = useState<ShowcasePortfolio[]>([]);
  const [clients, setClients] = useState<ShowcaseClient[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  // Portfolio modal
  const [portfolioModalOpen, setPortfolioModalOpen] = useState(false);
  const [editingPortfolioId, setEditingPortfolioId] = useState<number | null>(null);
  const [portfolioForm, setPortfolioForm] = useState(INITIAL_PORTFOLIO);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadingThumb, setUploadingThumb] = useState(false);

  // Client modal
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const portfolioDialogRef = useAdminDialog(portfolioModalOpen, () => { setPortfolioModalOpen(false); setEditingPortfolioId(null); setPortfolioForm(INITIAL_PORTFOLIO); });
  const clientDialogRef = useAdminDialog(clientModalOpen, () => { setClientModalOpen(false); setEditingClientId(null); setClientForm(INITIAL_CLIENT); });
  const [editingClientId, setEditingClientId] = useState<number | null>(null);
  const [clientForm, setClientForm] = useState(INITIAL_CLIENT);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const loadPortfolios = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await getAdminPortfolios();
      setPortfolios(res.items);
    } catch (e) {
      setErrorMessage(e instanceof Error ? e.message : 'Gagal memuat portofolio');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadClients = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await getAdminClients();
      setClients(res.items);
    } catch (e) {
      setErrorMessage(e instanceof Error ? e.message : 'Gagal memuat klien');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPortfolios();
    void loadClients();
  }, [loadPortfolios, loadClients]);

  /* ─── File Upload Helper ─── */
  const handleFileUpload = async (
    file: File,
    setUploading: (v: boolean) => void,
    onUrl: (url: string) => void,
  ) => {
    setUploading(true);
    setErrorMessage(null);
    try {
      const res = await uploadShowcaseMedia(file);
      onUrl(res.url);
      setInfoMessage(`File "${file.name}" uploaded.`);
    } catch (e) {
      setErrorMessage(e instanceof Error ? e.message : 'Unggah gagal');
    } finally {
      setUploading(false);
    }
  };

  /* ─── Portfolio CRUD ─── */
  const openPortfolioModal = (item?: ShowcasePortfolio) => {
    if (item) {
      setEditingPortfolioId(item.id as number);
      setPortfolioForm({
        title: (item.title as string) || '',
        description: (item.description as string) || '',
        full_description: (item.full_description as string) || '',
        video_url: (item.video_url as string) || '',
        thumbnail_url: (item.thumbnail_url as string) || '',
        client_name: (item.client_name as string) || '',
        project_year: (item.project_year as string) || '',
        project_url: (item.project_url as string) || '',
        category: (item.category as string) || '',
        sort_order: (item.sort_order as number) || 0,
        is_published: Boolean(item.is_published),
        is_featured: Boolean(item.is_featured),
      });
    } else {
      setEditingPortfolioId(null);
      setPortfolioForm(INITIAL_PORTFOLIO);
    }
    setPortfolioModalOpen(true);
  };

  const savePortfolio = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    try {
      if (editingPortfolioId) {
        await updateAdminPortfolio(editingPortfolioId, portfolioForm);
        setInfoMessage('Portfolio updated.');
      } else {
        await createAdminPortfolio(portfolioForm);
        setInfoMessage('Portfolio created.');
      }
      setPortfolioModalOpen(false);
      setEditingPortfolioId(null);
      setPortfolioForm(INITIAL_PORTFOLIO);
      await loadPortfolios();
    } catch (e) {
      setErrorMessage(e instanceof Error ? e.message : 'Gagal menyimpan');
    }
  };

  const removePortfolio = async (id: number) => {
    if (!confirm('Delete this portfolio item?')) return;
    setErrorMessage(null);
    try {
      await deleteAdminPortfolio(id);
      setInfoMessage('Portfolio deleted.');
      await loadPortfolios();
    } catch (e) {
      setErrorMessage(e instanceof Error ? e.message : 'Gagal menghapus');
    }
  };

  /* ─── Client CRUD ─── */
  const openClientModal = (item?: ShowcaseClient) => {
    if (item) {
      setEditingClientId(item.id);
      setClientForm({
        name: item.name, logo_url: item.logo_url, website_url: item.website_url || '',
        sort_order: item.sort_order, is_published: item.is_published,
      });
    } else {
      setEditingClientId(null);
      setClientForm(INITIAL_CLIENT);
    }
    setClientModalOpen(true);
  };

  const saveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    try {
      if (editingClientId) {
        await updateAdminClient(editingClientId, clientForm);
        setInfoMessage('Client updated.');
      } else {
        await createAdminClient(clientForm);
        setInfoMessage('Client created.');
      }
      setClientModalOpen(false);
      setEditingClientId(null);
      setClientForm(INITIAL_CLIENT);
      await loadClients();
    } catch (e) {
      setErrorMessage(e instanceof Error ? e.message : 'Gagal menyimpan');
    }
  };

  const removeClient = async (id: number) => {
    if (!confirm('Delete this client?')) return;
    setErrorMessage(null);
    try {
      await deleteAdminClient(id);
      setInfoMessage('Client deleted.');
      await loadClients();
    } catch (e) {
      setErrorMessage(e instanceof Error ? e.message : 'Gagal menghapus');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Showcase</h1>
          <Link to="/admin/showcase/wcc" className="my-3 inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-3 font-semibold text-white"><Film size={17} /> Kelola video Wedding Content</Link>
          <p className="text-zinc-500">Manage portfolio videos and trusted client logos displayed on the landing page.</p>
        </div>
      </div>

      {/* Banners */}
      {errorMessage && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-100 text-sm text-red-600 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" /> {errorMessage}
        </div>
      )}
      {infoMessage && (
        <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-200 text-sm text-zinc-700">{infoMessage}</div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 bg-zinc-100 p-1 rounded-lg w-fit">
        <button onClick={() => setTab('portfolios')} className={`px-4 py-2 text-sm font-medium rounded-md transition-colors flex items-center gap-2 ${tab === 'portfolios' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}>
          <Film className="w-4 h-4" /> Portfolio ({portfolios.length})
        </button>
        <button onClick={() => setTab('clients')} className={`px-4 py-2 text-sm font-medium rounded-md transition-colors flex items-center gap-2 ${tab === 'clients' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}>
          <Image className="w-4 h-4" /> Trusted Clients ({clients.length})
        </button>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-12 text-zinc-400">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      )}

      {/* ─── Portfolios Tab ─── */}
      {tab === 'portfolios' && !loading && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => openPortfolioModal()} className="px-4 py-2 bg-zinc-900 text-white text-sm font-bold rounded-lg hover:bg-zinc-800 transition-colors flex items-center gap-2">
              <Plus className="w-4 h-4" /> Add Portfolio
            </button>
          </div>

          {portfolios.length === 0 ? (
            <div className="text-center py-16 text-zinc-400">
              <Film className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p className="font-medium">No portfolio items yet.</p>
              <p className="text-sm">Upload your first portfolio video to showcase on the landing page.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {portfolios.map(p => (
                <div key={p.id as number} className="bg-white rounded-xl border border-zinc-200 shadow-sm overflow-hidden group">
                  {/* Thumbnail / Video preview */}
                  <div className="relative aspect-video bg-zinc-100">
                    {(p.thumbnail_url as string) ? (
                      <img src={p.thumbnail_url as string} alt={p.title as string} className="w-full h-full object-cover" />
                    ) : (p.video_url as string) ? (
                      <video src={p.video_url as string} className="w-full h-full object-cover" muted preload="metadata" />
                    ) : (
                      <div className="flex items-center justify-center h-full text-zinc-400"><Film className="w-8 h-8" /></div>
                    )}
                    {(p.video_url as string) && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-10 h-10 bg-black/50 rounded-full flex items-center justify-center backdrop-blur-sm">
                          <Play className="w-4 h-4 text-white fill-white ml-0.5" />
                        </div>
                      </div>
                    )}
                    <div className="absolute top-2 right-2 flex flex-col gap-1 items-end">
                      {(p.is_featured as boolean)
                        ? <span className="px-2 py-0.5 bg-yellow-400 text-black text-[10px] font-bold rounded-full flex items-center gap-1"><Star className="w-3 h-3" /> Unggulan</span>
                        : <span className="px-2 py-0.5 bg-zinc-800 text-zinc-300 text-[10px] font-bold rounded-full">Bukan unggulan</span>
                      }
                      {(p.is_published as boolean)
                        ? <span className="px-2 py-0.5 bg-green-500 text-white text-[10px] font-bold rounded-full flex items-center gap-1"><Eye className="w-3 h-3" /> Live</span>
                        : <span className="px-2 py-0.5 bg-zinc-500 text-white text-[10px] font-bold rounded-full flex items-center gap-1"><EyeOff className="w-3 h-3" /> Draf</span>
                      }
                    </div>
                  </div>
                  <div className="p-4">
                    <h3 className="font-bold text-zinc-900 truncate">{p.title as string}</h3>
                    {(p.client_name as string) && <p className="text-xs text-zinc-500 mt-1">Klien: {p.client_name as string}</p>}
                    <div className="flex items-center gap-2 mt-2 flex-wrap">
                      {(p.category as string) && <span className="px-2 py-0.5 text-[10px] font-medium bg-yellow-100 text-yellow-700 rounded-full">{p.category as string}</span>}
                      {(p.project_year as string) && <span className="px-2 py-0.5 text-[10px] font-medium bg-zinc-100 text-zinc-600 rounded-full flex items-center gap-1"><Calendar className="w-2.5 h-2.5" />{p.project_year as string}</span>}
                      {(p.project_url as string) && <a href={p.project_url as string} target="_blank" rel="noopener noreferrer" className="px-2 py-0.5 text-[10px] font-medium bg-blue-50 text-blue-600 rounded-full flex items-center gap-1 hover:bg-blue-100"><Globe className="w-2.5 h-2.5" />Website</a>}
                    </div>
                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-zinc-100">
                      <span className="text-xs text-zinc-400 flex items-center gap-1"><GripVertical className="w-3 h-3" /> #{p.sort_order as number}</span>
                      <div className="flex gap-2">
                        <button onClick={() => openPortfolioModal(p)} className="text-xs text-zinc-500 hover:text-zinc-900 font-medium">Ubah</button>
                        <button onClick={() => removePortfolio(p.id as number)} className="text-xs text-red-500 hover:text-red-700 font-medium">Hapus</button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ─── Clients Tab ─── */}
      {tab === 'clients' && !loading && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => openClientModal()} className="px-4 py-2 bg-zinc-900 text-white text-sm font-bold rounded-lg hover:bg-zinc-800 transition-colors flex items-center gap-2">
              <Plus className="w-4 h-4" /> Add Client
            </button>
          </div>

          {clients.length === 0 ? (
            <div className="text-center py-16 text-zinc-400">
              <Image className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p className="font-medium">No trusted clients yet.</p>
              <p className="text-sm">Add client logos to display on the landing page.</p>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-zinc-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-zinc-50 border-b border-zinc-200">
                    <tr>
                      <th className="px-6 py-4 font-medium text-zinc-500 uppercase tracking-wider text-xs">Logo</th>
                      <th className="px-6 py-4 font-medium text-zinc-500 uppercase tracking-wider text-xs">Nama</th>
                      <th className="px-6 py-4 font-medium text-zinc-500 uppercase tracking-wider text-xs">Website</th>
                      <th className="px-6 py-4 font-medium text-zinc-500 uppercase tracking-wider text-xs">Urutan</th>
                      <th className="px-6 py-4 font-medium text-zinc-500 uppercase tracking-wider text-xs">Status</th>
                      <th className="px-6 py-4 font-medium text-zinc-500 uppercase tracking-wider text-xs text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {clients.map(c => (
                      <tr key={c.id} className="hover:bg-zinc-50 transition-colors">
                        <td className="px-6 py-4">
                          {c.logo_url
                            ? <img src={c.logo_url} alt={c.name} className="h-10 w-auto object-contain rounded" />
                            : <div className="w-10 h-10 bg-zinc-200 rounded flex items-center justify-center text-zinc-500 font-bold">{c.name.charAt(0)}</div>
                          }
                        </td>
                        <td className="px-6 py-4 font-medium text-zinc-900">{c.name}</td>
                        <td className="px-6 py-4">
                          {c.website_url ? (
                            <a href={c.website_url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex items-center gap-1 text-xs">
                              <ExternalLink className="w-3 h-3" /> {c.website_url.replace(/^https?:\/\//, '').slice(0, 30)}
                            </a>
                          ) : <span className="text-zinc-400">-</span>}
                        </td>
                        <td className="px-6 py-4 text-zinc-500">{c.sort_order}</td>
                        <td className="px-6 py-4">
                          {c.is_published
                            ? <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs font-medium rounded-full">Terbit</span>
                            : <span className="px-2 py-0.5 bg-zinc-100 text-zinc-500 text-xs font-medium rounded-full">Draf</span>
                          }
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex justify-end gap-2">
                            <button onClick={() => openClientModal(c)} className="text-xs text-zinc-500 hover:text-zinc-900 font-medium">Ubah</button>
                            <button onClick={() => removeClient(c.id)} className="text-xs text-red-500 hover:text-red-700 font-medium">Hapus</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── Portfolio Modal ─── */}
      {portfolioModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div ref={portfolioDialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Formulir portfolio" className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between sticky top-0 bg-white z-10">
              <h2 className="text-xl font-bold text-zinc-900">{editingPortfolioId ? 'Edit Portfolio' : 'Add Portfolio'}</h2>
              <button aria-label="Tutup" onClick={() => { setPortfolioModalOpen(false); setEditingPortfolioId(null); setPortfolioForm(INITIAL_PORTFOLIO); }} className="p-2 hover:bg-zinc-100 rounded-lg text-zinc-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={savePortfolio} className="p-6 space-y-5">
              {/* Title */}
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Title *</label>
                <input type="text" required value={portfolioForm.title} onChange={e => setPortfolioForm(f => ({ ...f, title: e.target.value }))}
                  className="w-full px-3 py-2 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 outline-none" />
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Deskripsi</label>
                <textarea rows={3} value={portfolioForm.description} onChange={e => setPortfolioForm(f => ({ ...f, description: e.target.value }))}
                  className="w-full px-3 py-2 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 outline-none" />
              </div>

              {/* Video Upload */}
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Video *</label>
                {portfolioForm.video_url && (
                  <video src={portfolioForm.video_url} controls className="w-full rounded-lg mb-2 max-h-48 bg-black" />
                )}
                <label className="flex items-center gap-2 px-4 py-2 border border-dashed border-zinc-300 rounded-lg cursor-pointer hover:border-zinc-400 transition-colors text-sm text-zinc-600">
                  {uploadingVideo ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  {uploadingVideo ? 'Mengunggah…' : 'Unggah video (mp4, webm, mov — maks 20 MB)'}
                  <input type="file" accept="video/mp4,video/webm,video/quicktime" className="hidden" disabled={uploadingVideo}
                    onChange={e => { const f = e.target.files?.[0]; if (f) handleFileUpload(f, setUploadingVideo, url => setPortfolioForm(prev => ({ ...prev, video_url: url }))); }} />
                </label>
                {!portfolioForm.video_url && (
                  <input type="url" placeholder="Atau tempel URL video" value={portfolioForm.video_url} onChange={e => setPortfolioForm(f => ({ ...f, video_url: e.target.value }))}
                    className="w-full px-3 py-2 border border-zinc-300 rounded-lg text-sm mt-2 focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 outline-none" />
                )}
              </div>

              {/* Thumbnail Upload */}
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Thumbnail</label>
                {portfolioForm.thumbnail_url && (
                  <img src={portfolioForm.thumbnail_url} alt="Thumbnail" className="w-32 h-20 object-cover rounded-lg mb-2 border" />
                )}
                <label className="flex items-center gap-2 px-4 py-2 border border-dashed border-zinc-300 rounded-lg cursor-pointer hover:border-zinc-400 transition-colors text-sm text-zinc-600">
                  {uploadingThumb ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  {uploadingThumb ? 'Mengunggah…' : 'Unggah thumbnail'}
                  <input type="file" accept="image/*" className="hidden" disabled={uploadingThumb}
                    onChange={e => { const f = e.target.files?.[0]; if (f) handleFileUpload(f, setUploadingThumb, url => setPortfolioForm(prev => ({ ...prev, thumbnail_url: url }))); }} />
                </label>
              </div>

              {/* Client name + Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">Nama klien</label>
                  <input type="text" value={portfolioForm.client_name} onChange={e => setPortfolioForm(f => ({ ...f, client_name: e.target.value }))}
                    className="w-full px-3 py-2 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">Kategori</label>
                  <input type="text" placeholder="e.g. Landing Page, POS, E-Commerce" value={portfolioForm.category} onChange={e => setPortfolioForm(f => ({ ...f, category: e.target.value }))}
                    className="w-full px-3 py-2 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 outline-none" />
                </div>
              </div>

              {/* Project URL + Year */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">
                    <Globe className="w-3.5 h-3.5 inline mr-1" />Website / Project URL
                  </label>
                  <input type="url" placeholder="https://example.com" value={portfolioForm.project_url} onChange={e => setPortfolioForm(f => ({ ...f, project_url: e.target.value }))}
                    className="w-full px-3 py-2 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">
                    <Calendar className="w-3.5 h-3.5 inline mr-1" />Project Year
                  </label>
                  <input type="text" placeholder="2024" maxLength={4} value={portfolioForm.project_year} onChange={e => setPortfolioForm(f => ({ ...f, project_year: e.target.value }))}
                    className="w-full px-3 py-2 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 outline-none" />
                </div>
              </div>

              {/* Full Description */}
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Full Description (opsional)</label>
                <textarea rows={4} placeholder="Deskripsi lengkap proyek, teknologi yang dipakai, hasil yang dicapai, dll." value={portfolioForm.full_description} onChange={e => setPortfolioForm(f => ({ ...f, full_description: e.target.value }))}
                  className="w-full px-3 py-2 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 outline-none" />
              </div>

              {/* Sort + Publish + Featured */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">Urutan</label>
                  <input type="number" value={portfolioForm.sort_order} onChange={e => setPortfolioForm(f => ({ ...f, sort_order: parseInt(e.target.value) || 0 }))}
                    className="w-full px-3 py-2 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 outline-none" />
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={portfolioForm.is_published} onChange={e => setPortfolioForm(f => ({ ...f, is_published: e.target.checked }))}
                      className="w-4 h-4 rounded border-zinc-300 text-yellow-500 focus:ring-yellow-400" />
                    <span className="text-sm font-medium text-zinc-700">Terbit</span>
                  </label>
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={portfolioForm.is_featured} onChange={e => setPortfolioForm(f => ({ ...f, is_featured: e.target.checked }))}
                      className="w-4 h-4 rounded border-zinc-300 text-yellow-500 focus:ring-yellow-400" />
                    <span className="text-sm font-medium text-zinc-700 flex items-center gap-1"><Star className="w-3.5 h-3.5 text-yellow-500" /> Unggulan</span>
                  </label>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-yellow-50 border border-yellow-200 text-xs text-yellow-800 flex items-start gap-2">
                <Star className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 text-yellow-600" />
                <span><strong>Unggulan</strong> wajib diaktifkan agar portfolio tampil di halaman landing publik. Item yang tidak Featured hanya tersimpan sebagai arsip.</span>
              </div>

              {/* Actions */}
              <div className="pt-4 border-t border-zinc-100 flex justify-end gap-3">
                <button type="button" onClick={() => { setPortfolioModalOpen(false); setEditingPortfolioId(null); setPortfolioForm(INITIAL_PORTFOLIO); }}
                  className="px-4 py-2 text-sm font-medium text-zinc-500 hover:bg-zinc-100 rounded-lg transition-colors">Batal</button>
                <button type="submit" className="px-6 py-2 bg-zinc-900 text-white text-sm font-bold rounded-lg hover:bg-zinc-800 transition-colors flex items-center gap-2">
                  <Save className="w-4 h-4" /> {editingPortfolioId ? 'Save Changes' : 'Buat'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── Client Modal ─── */}
      {clientModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div ref={clientDialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Formulir klien" className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between sticky top-0 bg-white z-10">
              <h2 className="text-xl font-bold text-zinc-900">{editingClientId ? 'Edit Client' : 'Add Client'}</h2>
              <button aria-label="Tutup" onClick={() => { setClientModalOpen(false); setEditingClientId(null); setClientForm(INITIAL_CLIENT); }} className="p-2 hover:bg-zinc-100 rounded-lg text-zinc-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={saveClient} className="p-6 space-y-5">
              {/* Name */}
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Company Name *</label>
                <input type="text" required value={clientForm.name} onChange={e => setClientForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full px-3 py-2 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 outline-none" />
              </div>

              {/* Logo Upload */}
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Logo *</label>
                {clientForm.logo_url && (
                  <img src={clientForm.logo_url} alt="Logo" className="h-12 w-auto object-contain rounded border p-1 mb-2" />
                )}
                <label className="flex items-center gap-2 px-4 py-2 border border-dashed border-zinc-300 rounded-lg cursor-pointer hover:border-zinc-400 transition-colors text-sm text-zinc-600">
                  {uploadingLogo ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  {uploadingLogo ? 'Mengunggah…' : 'Unggah logo (jpg, png, svg, webp)'}
                  <input type="file" accept="image/*" className="hidden" disabled={uploadingLogo}
                    onChange={e => { const f = e.target.files?.[0]; if (f) handleFileUpload(f, setUploadingLogo, url => setClientForm(prev => ({ ...prev, logo_url: url }))); }} />
                </label>
              </div>

              {/* Website */}
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">URL situs</label>
                <input type="url" placeholder="https://example.com" value={clientForm.website_url ?? ''} onChange={e => setClientForm(f => ({ ...f, website_url: e.target.value }))}
                  className="w-full px-3 py-2 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 outline-none" />
              </div>

              {/* Sort + Publish */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">Urutan</label>
                  <input type="number" value={clientForm.sort_order} onChange={e => setClientForm(f => ({ ...f, sort_order: parseInt(e.target.value) || 0 }))}
                    className="w-full px-3 py-2 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 outline-none" />
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={clientForm.is_published} onChange={e => setClientForm(f => ({ ...f, is_published: e.target.checked }))}
                      className="w-4 h-4 rounded border-zinc-300 text-yellow-500 focus:ring-yellow-400" />
                    <span className="text-sm font-medium text-zinc-700">Terbit</span>
                  </label>
                </div>
              </div>

              {/* Actions */}
              <div className="pt-4 border-t border-zinc-100 flex justify-end gap-3">
                <button type="button" onClick={() => { setClientModalOpen(false); setEditingClientId(null); setClientForm(INITIAL_CLIENT); }}
                  className="px-4 py-2 text-sm font-medium text-zinc-500 hover:bg-zinc-100 rounded-lg transition-colors">Batal</button>
                <button type="submit" className="px-6 py-2 bg-zinc-900 text-white text-sm font-bold rounded-lg hover:bg-zinc-800 transition-colors flex items-center gap-2">
                  <Save className="w-4 h-4" /> {editingClientId ? 'Save Changes' : 'Buat'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
