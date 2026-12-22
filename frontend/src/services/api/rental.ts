import { apiRequest, publicApiRequest, HELLOM_API_BASE } from './client';

export type Mode = 'onsite' | 'home';
export type Unit = {
  id: number;
  name: string;
  station: string | null;
  photo: string | null;
  equipment: string;
  pads: number;
  demo: boolean;
};
export type Slot = Unit & {
  gift_minutes: number;
  available: boolean;
  rate: number;
  duration: number;
  total: number;
  deposit: number;
  alternatives: string[];
};
export type Availability = {
  starts: string;
  ends: string;
  opens: number;
  closes: number;
  terms: string;
  today: string;
  now: string;
  units: Slot[];
  payment_ready: boolean;
};
export type Receipt = {
  gift_minutes: number;
  number: string;
  unit_name: string;
  station: string | null;
  mode: Mode | 'service';
  status: string;
  payment: string;
  starts: string;
  ends: string;
  total: number;
  extra: number;
  rate: number;
  duration: number;
  deposit: number;
  remaining: number;
  hold_until: string | null;
  reported: string | null;
  demo: boolean;
  terms: string;
  qr: string | null;
  merchant: string | null;
  deposit_returned: boolean;
};
export type Booking = Receipt & {
  member_id: number | null;
  id: number;
  unit_id: number;
  name: string;
  phone: string;
  email: string;
  reference: string;
  verified_ref: string;
  note: string;
  paid_at: string;
  proof: boolean;
  late: boolean;
  overdue: boolean;
  release_at: string;
  affected?: { number: string; starts: string } | null;
  notices: { event: string; status: string; attempts: number }[];
};
export type Inventory = Unit & {
  active: boolean;
  code: string;
  hourly: number;
  daily: number;
  deposit: number;
};
export type Settings = {
  opens: number;
  closes: number;
  buffer: number;
  terms: string;
  holidays: string | null;
  merchant: string | null;
  qr: string | null;
  notify_new: boolean;
  recipient: number | null;
};
export type Dashboard = {
  rewards: Reward[];
  settings: Settings;
  units: Inventory[];
  bookings: Booking[];
  recipients: { id: number; email: string }[];
  now: string;
  date: string;
  local: boolean;
};

export const rentalPath = '/layanan/rental-ps';
export const money = (n: number) => 'Rp' + n.toLocaleString('id-ID');
export const dateTime = (v: string) =>
  new Date(v.replace(' ', 'T') + '+07:00').toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
    hour12: false,
  });
export const message = (e: unknown) =>
  e instanceof Error ? e.message : 'Tidak dapat memuat data. Coba lagi.';
export const tokenKey = () =>
  crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '');
export const statusUrl = (key: string) => window.location.origin + rentalPath + '#pesanan=' + key;
export const photo = (unit: Unit) =>
  HELLOM_API_BASE + '/public/rental/photo/' + unit.id + '?v=' + encodeURIComponent(unit.photo || '');
export const label: Record<string, string> = {
  voucher: 'Voucher gratis',
  held: 'Menunggu pembayaran',
  review: 'Menunggu verifikasi',
  confirmed: 'Terkonfirmasi',
  conflict: 'Perlu penjadwalan ulang',
  expired: 'Waktu booking habis',
  playing: 'Sedang dipakai',
  returned: 'Dikembalikan',
  cancelled: 'Dibatalkan',
  noshow: 'Tidak hadir',
  block: 'Servis / tutup',
  waiting: 'Belum dibayar',
  reported: 'Pembayaran dilaporkan',
  cash: 'Tunai diterima',
  verified: 'Terverifikasi',
  rejected: 'Ditolak',
  clarify: 'Perlu klarifikasi',
  refunded: 'Dana dikembalikan',
  none: '—',
};
export type Reward = {
  id: number;
  kind: 'free' | 'bonus';
  minutes: number;
  cost: number;
  days: number;
  active: boolean;
  version: number;
};
export type Voucher = Pick<Reward, 'id' | 'kind' | 'minutes' | 'cost'> & { expires: string };
export type MemberBooking = Pick<
  Booking,
  | 'id'
  | 'number'
  | 'starts'
  | 'ends'
  | 'unit_name'
  | 'status'
  | 'payment'
  | 'mode'
  | 'extra'
  | 'total'
  | 'gift_minutes'
  | 'demo'
>;
export type RentalMember = {
  balance: number;
  earned: number;
  vouchers: Voucher[];
  offers: Reward[];
  bookings: MemberBooking[];
};
export const memberPath = '/dashboard/rental';
export const memberSummary = () => apiRequest<RentalMember>('/rental');
export const rewardName = (r: Pick<Reward, 'kind' | 'minutes'>) =>
  (r.kind === 'free' ? 'Gratis main ' : 'Bonus ') + r.minutes + ' menit';
export const memberReceipt = (id: number, body?: FormData) =>
  apiRequest<Receipt>('/rental/bookings/' + id + (body ? '/report' : ''), {
    method: body ? 'POST' : 'GET',
    body,
  });
export const bookMember = (body: object) => apiRequest<Receipt>('/rental/book', { method: 'POST', body });
export const claimReward = (reward: Reward, key: string) =>
  apiRequest<{ id: number }>('/rental/claim', {
    method: 'POST',
    body: { reward_id: reward.id, version: reward.version, request_key: key },
  });
export const slots = (mode: Mode, duration: number, starts: string, voucher?: number) => {
  const query = new URLSearchParams({ mode, duration: String(duration), starts });
  if (voucher) {
    query.set('voucher_id', String(voucher));
    return apiRequest<Availability>('/rental/availability?' + query);
  }
  return publicApiRequest<Availability>('/public/rental/availability?' + query);
};
export const guest = (path: string, body: object) =>
  publicApiRequest<Receipt>('/public/rental/' + path, { method: 'POST', body });
export const adminPost = <T = unknown>(path: string, body: object) =>
  apiRequest<T>('/admin/rental/' + path, { method: 'POST', body });
export const proof = (id: number) => apiRequest<string>('/admin/rental/' + id + '/proof');
export const dashboard = (date: string, search: string) =>
  apiRequest<Dashboard>('/admin/rental?' + new URLSearchParams({ date, search }));

export type DirectoryMember = {
  id: number;
  name: string;
  email: string;
  bookings: number;
  revenue: number;
  earned: number;
  manual: number;
  spent: number;
  balance: number;
  issued: number;
};
type Page<T> = { items: T[]; pages: number; total: number };
type VoucherEntry = Voucher & {
  claimed: string;
  status: 'available' | 'expired' | 'reserved' | 'used';
  number: string | null;
};
type StampEntry = {
  id: number;
  amount: number;
  reason: string;
  granted_at: string;
  admin_id: number;
  admin_name: string | null;
};
type OrderEntry = Pick<
  Booking,
  'id' | 'number' | 'unit_name' | 'status' | 'starts' | 'payment' | 'total' | 'deposit' | 'extra' | 'demo'
>;
export type RentalHistory = { member: DirectoryMember } & (
  | ({ history: 'vouchers' } & Page<VoucherEntry>)
  | ({ history: 'stamps' } & Page<StampEntry>)
  | ({ history: 'bookings' } & Page<OrderEntry>)
);
export const rentalMembers = (q: string, page: number) =>
  apiRequest<Page<DirectoryMember>>(
    '/admin/rental/members?' + new URLSearchParams({ q, page: String(page) }),
  );
export const rentalHistory = (id: number, history: RentalHistory['history'], page: number) =>
  apiRequest<RentalHistory>(
    '/admin/rental/members/' + id + '?' + new URLSearchParams({ history, page: String(page) }),
  );
