# Rental PS di Hellomspace

Halaman [booking](http://127.0.0.1:5173/layanan/rental-ps) dan [panel Rental PS](http://127.0.0.1:5173/admin/rental) memakai database Laravel yang sama. Panel memerlukan login Super Admin. Jam pada tabel jadwal memakai WIB. Kolom audit created_at dan updated_at tetap mengikuti waktu aplikasi.

## Pengoperasian lokal

Jalankan API dan Vite seperti pada [panduan lokal WCC](WCC_LOCAL.md). Rental tidak membutuhkan FFmpeg atau worker WCC. Dari direktori backend dengan konfigurasi database lokal jalankan perintah berikut bila menyiapkan instalasi baru.

~~~powershell
php artisan migrate --path=database/migrations/2026_12_22_000001_create_ps_rental_tables.php
php artisan migrate --path=database/migrations/2026_12_22_000003_create_rental_rewards.php
php artisan migrate --path=database/migrations/2026_12_22_000004_create_rental_stamp_grants.php
php artisan migrate --path=database/migrations/2026_12_22_000005_create_rental_events.php
php artisan db:seed --class=RentalDemoSeeder
php artisan rental:mail
~~~

Perintah terakhir hanya memeriksa antrean rental sekali. Untuk simulasi terus-menerus cukup jalankan tiap menit. Lingkungan local mencatat status simulated tanpa mengirim ke SMTP. Jadwal Laravel juga mendaftarkan perintah ini tiap menit. Pengujian integrasi menggunakan database SQLite dalam memori dan transport email dalam memori.

~~~powershell
php vendor/bin/phpunit tests/Feature/RentalTest.php
~~~

## Member dan voucher

Di [dashboard pribadi](http://127.0.0.1:5173/dashboard), buka **Lihat voucher** atau menu [Rental PS](http://127.0.0.1:5173/dashboard/rental). Tab **Usaha** tetap tersedia. Browser mengingat pilihan untuk tiap akun.

- Booking saat masuk otomatis terkait ke akun. Untuk transaksi tunai, admin bisa mengisi email akun member saat mencatat booking. Booking tamu dan transaksi lama tanpa ID member tidak ditautkan melalui kecocokan nama, nomor HP, atau email.
- Setiap sewa berbayar yang sudah selesai dengan pembayaran tunai atau QRIS terverifikasi menghasilkan satu stempel. Sesi gratis tidak menghasilkan stempel. Riwayat menampilkan 30 booking terbaru, sedangkan saldo memperhitungkan seluruh transaksi yang memenuhi syarat.
- Bawaan awalnya 3 stempel untuk bonus 30 menit pada sewa berbayar atau 5 stempel untuk gratis 60 menit. Setelah konfirmasi, stempel dipotong dan voucher tersedia selama 30 hari. Pilih **Gunakan** untuk memilih jadwal. Satu voucher berlaku untuk satu booking main di tempat. Jadwal mencakup menit hadiah dan jeda antarbooking.
- Voucher yang masih berlaku bisa dipakai kembali bila booking dibatalkan atau waktu tunggu pembayaran habis. Jika pelanggan tidak hadir dan admin menandainya, voucher dianggap sudah dipakai. Stempel tidak dikembalikan ketika voucher kedaluwarsa.
- Di **Super Admin → Rental PS → Member & voucher**, ubah syarat stempel, durasi, masa berlaku, atau status tiap penawaran. Perubahan hanya berlaku untuk klaim berikutnya. Gunakan **Hadiah langsung** dan email akun untuk mengirim voucher tanpa memotong stempel.

## Daftar member di Super Admin

Buka [Daftar member](http://127.0.0.1:5173/admin/rental?tab=members) dan cari nama, ID, atau email pelanggan. Daftar mencakup akun dengan booking, voucher, atau stempel manual. Untuk akun yang belum punya aktivitas rental, gunakan email lengkap.

- Pilih pelanggan untuk melihat saldo dan rinciannya. Saldo berasal dari sewa berbayar yang selesai ditambah stempel manual, dikurangi stempel yang sudah ditukar. Total belanja mencakup biaya sewa dan perpanjangan dari sesi selesai, tanpa deposit.
- **Riwayat voucher** mencatat sumber, tanggal, masa berlaku, status, dan kode booking terakhir jika ada. **Semua booking** mencakup juga pesanan batal, gratis, dan yang masih menunggu pembayaran.
- Pilih **Tambah stempel**, masukkan 1–100 stempel dan alasan, lalu pilih **Tinjau**. Periksa alamat email serta jumlah sebelum memilih **Ya, tambahkan**. Penambahan langsung tersedia untuk ditukar. **Stempel manual** mencatat admin, waktu WIB, jumlah, serta alasan internal. Penambahan tidak mengubah transaksi atau pendapatan.

## Event dan pendaftar

1. Buka [Event & peserta](http://127.0.0.1:5173/admin/rental?tab=events) sebagai Super Admin. Pilih **Buat event**. Isi nama, jadwal WIB, lokasi, deskripsi, aturan, hadiah, kuota dan biaya. Banner opsional berupa JPG, PNG atau WebP hingga 4 MB. Gambar 16:9 cocok untuk kartu dan halaman detail.
2. Simpan sebagai draf untuk menyembunyikan event. Buka pendaftaran agar tampil di [halaman event](http://127.0.0.1:5173/layanan/rental-ps?event=semua). Menutup pendaftaran mempertahankan halaman dan tiket. Event hilang dari daftar publik saat dimulai. Jika ada peserta aktif, harga terkunci dan kuota tidak boleh lebih kecil dari jumlah yang terisi.
3. Setiap akun atau nomor HP hanya boleh punya satu tiket aktif per event. Tiket gratis langsung terkonfirmasi. Member dapat membuka **Rental PS → Tiket event**. Tamu harus menyimpan tautan tiket pribadi. Nama dan nomor HP wajib, email opsional.
4. Event berbayar membutuhkan QRIS aktif dari pengaturan rental. Peserta harus membayar dan melaporkan nomor transaksi sebelum 30 menit atau waktu mulai, mana yang lebih dulu. Tiket yang menunggu verifikasi tetap menahan tempat. Pindai QRIS saja tidak memicu verifikasi. Untuk laporan terlambat, cek transaksi di aplikasi merchant dan hubungi peserta sebelum memproses ulang.
5. Di **Kelola peserta**, cocokkan nomor dan nominal transaksi dengan catatan merchant. Verifikasi atau tolak laporan, tandai hadir, atau batalkan tiket sesuai status. Untuk tiket berbayar yang sudah terkonfirmasi, kembalikan dana secara manual sebelum menekan **Catat refund**. Alasan ditampilkan pada tiket.
6. Event tidak memblokir konsol, menambah stempel, maupun membagikan hadiah otomatis. Gunakan **Unit & servis** untuk memblokir unit dan **Member & voucher** untuk memberikan hadiah jika diperlukan. Hubungi peserta langsung bila jadwal berubah.

## Skenario demo

- Coba unit bertanda DEMO dengan nama dan nomor contoh. Pesanan belum dibayar menahan unit selama 15 menit. Status ditentukan server. Gunakan tautan privat di layar pesanan untuk melihat status kembali.
- Tekan **Saya sudah bayar** di simulasi. Laporan muncul di **Perlu dicek**. Setelah 30 menit muncul pengingat jika belum selesai. Pemindaian QRIS statis tidak mengirim sinyal ke aplikasi. Admin mencocokkan transaksi di GoPay Merchant lalu memasukkan referensi unik.
- Mode **Bawa pulang** memesan per 24 jam dari waktu pengambilan. Mode **Main di tempat** juga memesan stasiun TV. Satu baris pengaturan toko dikunci dalam transaksi selama perubahan jadwal agar dua unit tidak bisa memesan TV yang sama.
- Di **Unit & servis**, buat unit baru untuk data asli. Isi harga 0 untuk menonaktifkan salah satu mode. Pakai nama stasiun sama untuk TV bersama. Foto unit dapat dilihat publik. QRIS dan bukti di penyimpanan privat. Unit DEMO tidak menampilkan QRIS asli.
- **Pengaturan & QRIS** mengatur jam, hari libur, jeda, syarat pembatalan, penerima email dan identitas merchant. Setelah memeriksa penerima, aktifkan gambar baru menggunakan kata sandi Super Admin. Pesanan lama mempertahankan versi QRIS dan harga sebelumnya.
- **Booking tunai** mencatat uang yang sudah diterima. Perpanjangan dicatat sebagai tambahan tunai. Refund dan pengembalian deposit merupakan pencatatan manual setelah dana dikembalikan. Tombol ganti tautan menonaktifkan tautan lama. Pastikan identitas pemesan sebelum menyerahkan tautan baru.

Sebelum penggunaan nyata, konfirmasikan tarif, alamat, jam layanan, aturan serah terima, nomor WhatsApp dan deposit. Untuk notifikasi aktif diperlukan penerima Super Admin terverifikasi, FRONTEND_URL yang sesuai, mailer dan penjadwal Laravel. Belum ada integrasi payment gateway atau pengiriman email eksternal pada pratinjau lokal.
