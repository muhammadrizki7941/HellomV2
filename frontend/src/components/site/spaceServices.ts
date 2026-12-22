export const spaceServices = [
  { name: 'tech', title: 'Aplikasi & Website', path: '/aplikasi', action: 'Lihat aplikasi' },
  { name: 'film', title: 'Hellom WCC', path: '/layanan/wcc', action: 'Lihat video' },
  { name: 'letter', title: 'Undangan Digital', path: '/undangan', action: 'Pilih tema' },
  { name: 'pad', title: 'Rental PS', path: '/layanan/rental-ps', action: 'Cek jadwal' },
  { name: 'box', title: 'Produk Digital', path: '/produk', action: 'Buka katalog' },
] as const;

export type ObjectName = (typeof spaceServices)[number]['name'];
