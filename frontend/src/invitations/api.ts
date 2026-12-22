import { apiRequest, publicApiRequest, HELLOM_API_BASE } from '@/services/api/client';

export const styles = {
  sky: 'Fantasi 3D',
  palace: 'Jawa sinematik',
  seal: 'Surat klasik',
  meadow: 'Ilustrasi piknik',
  heritage: 'Batik & wayang',
};
export const sections = {
  quote: 'Pembuka',
  couple: 'Pasangan',
  events: 'Acara',
  story: 'Cerita',
  gallery: 'Galeri',
  gift: 'Hadiah',
  rsvp: 'RSVP',
};
export type Theme = {
  id: number;
  name: string;
  slug: string;
  design: keyof typeof styles;
  description: string;
  color: string;
  font: 'script' | 'serif';
  price: number;
  assistance: number;
  version: number;
  days: number;
  active: boolean;
  sections: string;
  cover?: string;
  cover_url?: string;
  soundtrack?: string | null;
  soundtrack_url?: string;
};
export type Fields = {
  bride?: string;
  groom?: string;
  brideParents?: string;
  groomParents?: string;
  date?: string;
  date2?: string;
  time?: string;
  time2?: string;
  zone?: string;
  venue?: string;
  venue2?: string;
  map?: string;
  map2?: string;
  quote?: string;
  story?: string;
  dress?: string;
  gift?: string;
  bank?: string;
  accountName?: string;
  portrait?: string;
  photos?: string[];
  music?: string;
};
export type Invite = {
  theme: Theme;
  fields: Fields;
  urls: Record<string, string>;
  guest?: string;
  rsvp: boolean;
  wishes?: { name: string; message: string }[];
};
export type Project = Invite & {
  revision: number;
  expires: string;
  slug: string;
  published: boolean;
  private: boolean;
  history: { revision: number; created_at: string }[];
  guests: { id: number; name: string }[];
  responses: {
    id: number;
    name: string;
    message: string;
    attendance: string;
    people: number;
    approved: boolean;
  }[];
};
export type Order = {
  id: number;
  number: string;
  theme: Theme;
  account: string;
  total: number;
  state: string;
  assisted: boolean;
  brief?: Fields & { contact?: string; instructions?: string };
  merchant?: string;
  reported_ref?: string;
  note?: string;
  demo: boolean;
};
export type Catalog = {
  themes: Theme[];
  tracks: { key: string; name: string; url: string }[];
  references: { id: number; url: string; name: string; notes: string }[];
  demo: boolean;
};
export const media = (path?: string) =>
  path ? new URL(path, new URL(HELLOM_API_BASE, location.origin)).href : undefined;
export const price = (n: number) => 'Rp' + Number(n).toLocaleString('id-ID');
export const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Koneksi terputus, coba lagi.');
export const themePath = (t: Theme) => '/undangan/tema/' + t.slug;
export const desk = (admin = false) => (admin ? '/admin/undangan' : '/dashboard/undangan');
export const catalog = (admin = false) =>
  admin ? apiRequest<Catalog>('/admin/invitations') : publicApiRequest<Catalog>('/public/wedding');
export const api = <T = unknown>(admin: boolean, path: string, body?: object, put = false) =>
  apiRequest<T>((admin ? '/admin' : '') + '/invitations/' + path, {
    method: put ? 'PUT' : body ? 'POST' : 'GET',
    body,
  });
export const eventRequest = <T>(slug: string, token: string, form?: object) =>
  publicApiRequest<T>('/public/wedding/events/' + slug + (form ? '/rsvp' : ''), {
    method: 'POST',
    body: { token, ...form },
  });
export async function upload(
  file: File,
  type: string,
  admin: boolean,
  progress: (n: number) => void,
  id?: number,
) {
  const max = type === 'reference' ? 128 : ['music', 'soundtrack'].includes(type) ? 12 : 5;
  if (!file.size || file.size > max * 1048576) throw Error('Pilih file maksimal ' + max + ' MB.');
  let result = { key: '', received: 0, url: '' };
  while (result.received < file.size) {
    const data = new FormData();
    data.set('type', type);
    data.set('name', file.name.slice(-180));
    data.set('bytes', String(file.size));
    data.set('offset', String(result.received));
    if (result.key) data.set('key', result.key);
    if (id) data.set('order', String(id));
    data.set('part', file.slice(result.received, result.received + 1048576), 'part.bin');
    result = await api<typeof result>(admin, 'upload', data);
    progress(Math.floor((result.received / file.size) * 100));
  }
  return result;
}
export const sample: Fields = {
  bride: 'Kirana',
  groom: 'Arga',
  brideParents: 'Bapak Bagas & Ibu Dewi',
  groomParents: 'Bapak Damar & Ibu Ratih',
  date: '2027-12-12',
  time: '08:00',
  time2: '11:00',
  zone: 'WIB',
  venue: 'Taman Wiyata, Lampung',
  venue2: 'Pendopo Wiyata, Lampung',
  dress: 'Cokelat, krem atau hitam',
  quote:
    'Di antara begitu banyak jalan, kami bersyukur dipertemukan dan diberi kesempatan untuk berjalan bersama.',
  story:
    '2019 · Di sebuah pameran buku, kami berdua meraih buku yang sama. Kami bergantian membacanya, lalu bertukar cerita setiap akhir pekan.\n\n2026 · Di toko buku yang sama, sebuah cincin terselip di antara halaman buku favorit kami.',
};
