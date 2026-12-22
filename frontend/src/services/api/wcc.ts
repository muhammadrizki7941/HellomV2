import { HELLOM_API_BASE, apiRequest, publicApiRequest } from './client';

export type Film = {
  slug: string;
  title: string;
  description: string | null;
  collection: string;
  is_featured: boolean;
  is_demo: boolean;
  sort_order: number;
  duration_ms: number;
  cover_ms: number;
  media: Partial<Record<'play' | 'lite' | 'poster' | 'preview', string>>;
};
export type StudioFilm = Film & {
  id: number;
  status: 'uploading' | 'processing' | 'failed' | 'ready' | 'published' | 'archived';
  consent: boolean;
  error: string | null;
  bytes: number;
  received: number;
};
export type Library = { items: StudioFilm[]; pages: number; collections: string[]; chunk: number; max: number };
type Gallery = { items: Film[]; next: string | null; collections: string[]; work: Film | null };

export const galleryPath = '/layanan/wcc';
export const workPath = (slug: string) => galleryPath + '/karya/' + slug;
export const mediaUrl = (path?: string) => path ? new URL(path, new URL(HELLOM_API_BASE, window.location.origin)).href : undefined;
export const getFilms = (collection: string, cursor = '', work = '') =>
  publicApiRequest<Gallery>('/public/wcc?' + new URLSearchParams({ collection, cursor, work }));
const base = '/admin/showcase/wcc';
export const library = (page: number, search: string) => apiRequest<Library>(base + '?' + new URLSearchParams({page: String(page), search}));
export const startFilm = (title: string, collection: string, bytes: number) =>
  apiRequest<StudioFilm>(base, { method:'POST', body:{ title, collection, bytes } });
export function sendPart(id: number, offset: number, part: Blob) {
  const body = new FormData();
  body.set('offset', String(offset));
  body.set('part', part, 'part.bin');
  return apiRequest<StudioFilm>(base + '/' + id + '/chunk', { method:'POST', body });
}
export const updateFilm = (film: StudioFilm) =>
  apiRequest<StudioFilm>(base + '/' + film.id, { method:'PUT', body:film });
export const retryFilm = (id: number) => apiRequest(base + '/' + id + '/retry', { method:'POST' });
export const discardFilm = (id: number) => apiRequest(base + '/' + id, { method:'DELETE' });
