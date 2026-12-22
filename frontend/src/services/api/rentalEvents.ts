import { apiRequest, publicApiRequest, HELLOM_API_BASE } from './client';
import { rentalPath } from './rental';

export type GameEvent = {
  id: number;
  title: string;
  description: string;
  rules: string | null;
  prizes: string | null;
  starts: string;
  location: string;
  fee: number;
  capacity: number;
  taken: number;
  banner: string | null;
  state: 'open' | 'draft' | 'closed';
  version: number;
  past: boolean;
};
export type ManagedEvent = GameEvent & { reviews: number };
export const eventState = { draft: 'Draf', open: 'Terbuka', closed: 'Ditutup' };
export const entryState = {
  waiting: 'Menunggu pembayaran',
  expired: 'Batas bayar lewat',
  review: 'Menunggu verifikasi',
  confirmed: 'Terkonfirmasi',
  attended: 'Hadir',
  cancelled: 'Dibatalkan',
  rejected: 'Pembayaran ditolak',
  refunded: 'Dana dikembalikan',
};
export type MyEntry = {
  id: number;
  event_id: number;
  number: string;
  title: string;
  starts: string;
  status: keyof typeof entryState;
};
export type EventReceipt = Omit<MyEntry, 'id' | 'event_id'> &
  Pick<GameEvent, 'location' | 'fee' | 'rules' | 'prizes'> & {
    entry_id?: number;
    merchant: string | null;
    qr: string | null;
    hold_until: string | null;
    note: string | null;
  };
export type Participant = Pick<MyEntry, 'id' | 'number' | 'status'> & {
  name: string;
  phone: string;
  email: string | null;
  fee: number;
  registered: string;
  reported: string | null;
  reference: string | null;
  verified_ref: string | null;
  note: string | null;
  merchant: string | null;
  hold_until: string | null;
};
export type RegistrationPage = {
  taken: number;
  reviews: number;
  total: number;
  pages: number;
  items: Participant[];
};
export const eventDate = (v: string) =>
  new Date(v.replace(' ', 'T') + '+07:00').toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }) + ' WIB';
export const eventsPath = rentalPath + '?event=semua';
export const eventPath = (id: number) => rentalPath + '?event=' + id;
export const eventBanner = (e: GameEvent) =>
  HELLOM_API_BASE + '/public/rental/events/' + e.id + '/banner?v=' + encodeURIComponent(e.banner || '');
export const publicEvents = () => publicApiRequest<GameEvent[]>('/public/rental/events');
export const myEvents = () => apiRequest<MyEntry[]>('/rental/events');
export const registerEvent = (id: number, member: boolean, body: object) =>
  (member ? apiRequest : publicApiRequest)<EventReceipt>(
    (member ? '' : '/public') + '/rental/events/' + id + '/join',
    { method: 'POST', body },
  );
export const getEntry = (token: string, entry: number, reference?: string) =>
  entry
    ? apiRequest<EventReceipt>(
        '/rental/entries/' + entry + (reference ? '/report' : ''),
        reference ? { method: 'POST', body: { reference } } : {},
      )
    : publicApiRequest<EventReceipt>('/public/rental/events/' + (reference ? 'report' : 'ticket'), {
        method: 'POST',
        body: { token, reference },
      });
export const adminEvents = () => apiRequest<ManagedEvent[]>('/admin/rental/events');
export const previewBanner = (id: number) => apiRequest<string>('/admin/rental/events/' + id + '/banner');
export const registrations = (id: number, q: string, filter: string, page: number) =>
  apiRequest<RegistrationPage>(
    '/admin/rental/events/' + id + '/participants?' + new URLSearchParams({ q, filter, page: String(page) }),
  );
