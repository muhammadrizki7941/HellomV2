# Undangan digital Hellomspace

## Mencoba di komputer lokal

- [Katalog](http://127.0.0.1:5173/undangan) memuat tema aktif. Pilih tema, coba dua nama dan buka demo. Lagu pilihan admin mulai diputar setelah tamu membuka undangan. Formulir RSVP demo tidak menyimpan jawaban.
- Di halaman tema, pembeli baru mengisi email dan kata sandi minimal delapan karakter. Nama pasangan menjadi nama tampilan akun dan nama organisasi diawali “Undangan”. Pilih **Buat akun & lanjut pesan** untuk langsung membuka pesanan di dashboard. Pemilik akun lama bisa memilih **Masuk** di formulir yang sama. Pembayaran tetap dilakukan terpisah setelah pesanan dibuat.
- [Undangan Saya](http://127.0.0.1:5173/dashboard/undangan) memerlukan akun pemesan. Buat pesanan mandiri atau pilih bantuan admin. Selama QRIS kosong di lingkungan lokal, gunakan **Aktifkan editor demo** atau **Uji laporan ke Super Admin**. Jangan transfer uang untuk pengujian.
- [Studio Undangan](http://127.0.0.1:5173/admin/undangan) memerlukan akun Super Admin. Tab **Tema & harga** mengatur harga, biaya bantuan, masa aktif, urutan bagian, sampul, huruf dan warna. Duplikasi mulai sebagai arsip. Tema bisa memakai lima desain yang tersedia. Jenis animasi baru memerlukan pengembangan di frontend.
- Tab **Buat untuk pelanggan** memakai email akun pelanggan yang sudah terdaftar. Admin dapat mengedit draf pesanan berbantuan. Pemilik meninjau dan menerbitkan sendiri. Versi yang sudah terbit tetap terlihat sampai pemilik memperbarui atau menyembunyikannya.
- Untuk tautan pribadi, aktifkan mode privat lalu buat tautan per tamu dan simpan saat pertama kali tampil. Di komputer lokal, tautan 127.0.0.1 hanya bisa dicoba dari komputer yang sama. Ucapan wajib disetujui pemilik sebelum tampil.
- Tab **Video referensi** menyimpan salinan video dan catatan adegan secara lokal. Unggahan referensi tidak muncul di katalog. Video baru tidak otomatis diubah menjadi tema. Jangan menyebarkan URL media sementara yang berlaku satu jam.

## Acuan visual awal

| Tema | Adegan utama | Harga contoh |
| --- | --- | ---: |
| Langit Asmara | Gerbang bunga, merpati, awan dan kincir, akad dan resepsi terpisah | Rp189.000 |
| Pendopo Senja | Potret Jawa, tirai, pendopo malam dan cahaya keemasan | Rp219.000 |
| Surat Mawar | Dua rekaman amplop bersegel, kertas mawar dan vila | Rp129.000 |
| Piknik Berdua | Merpati, piknik, halaman buku dan jadwal bernuansa merah muda | Rp159.000 |
| Puspa Jawi | Joglo, gunungan, doa bernuansa marun dan wayang | Rp179.000 |

Masa aktif contoh 365 hari sejak aktivasi. Biaya bantuan contoh Rp50.000 per pesanan. Perubahan tema tidak mengubah nominal pesanan lama.

## Langit Asmara di localhost

[Demo Langit Asmara](http://127.0.0.1:5173/undangan/tema/langit-asmara/demo) memakai gerakan kamera dari video acuan yang diberikan pemilik. Adegan tetap berupa video 720 × 1280 dengan 1.800 frame. Teks contoh di latar dibersihkan sebelum nama, tanggal, doa dan lokasi dari editor ditampilkan di atasnya. Tokoh dan lanskap pada sumber masih menjadi bagian dari video. Foto unggahan tampil sebagai lapisan terpisah. Film yang disajikan aplikasi tidak menyertakan rekaman suara sumber.

Tekan **Buka Undangan**. Saat video diputar, tombol panah membawa penonton ke awal transisi. Saat dijeda, panah menampilkan bagian yang sudah terbaca. **Detail & RSVP** membuka data lengkap sesuai urutan bagian yang disetel admin dan menghentikan pemutaran sementara. Dengan preferensi pengurangan gerak, undangan membuka rangkaian gambar diam dan tamu masih bisa memilih putar.

| Detik pengujian | Tampilan |
| --- | --- |
| 4 | Gerbang bunga dan nama |
| 10,7 | Doa di antara tebing |
| 23 | Pasangan dan nama orang tua |
| 35 | Akad di pulau rumah |
| 46 | Resepsi di pulau kincir |
| 58 | Penutup dan seluruh pulau |

Untuk menyiapkan ulang aset lokal, jalankan `node scripts/render-langit-asmara.mjs "lokasi-video-acuan.mp4"` dari akar proyek. FFmpeg harus tersedia melalui PATH atau variabel `WCC_FFMPEG`. Skrip hanya menerima rekaman yang cocok dengan urutan frame tersebut. Hasil disimpan di `backend/storage/app/private/invites/langit-asmara`. Endpoint pratinjau menerima permintaan loopback di lingkungan lokal dan pengujian saja. Berkas sumber dan render privat tetap di luar Git. Rilis memakai salinan tanpa audio di frontend/public/invite-films/v1. Periksa izin atas musik, potret dan visual sebelum menyiapkan versi publik.

## Empat demo lanjutan di localhost

| Demo | Cara memeriksa |
| --- | --- |
| [Pendopo Senja](http://127.0.0.1:5173/undangan/tema/pendopo-senja/demo) | Buka sampul. Ikuti kupu-kupu menuju pelaminan selama 16 detik atau pilih **Lewati**. Lanjutkan ke potret, informasi acara dan RSVP. |
| [Surat Mawar](http://127.0.0.1:5173/undangan/tema/surat-mawar/demo) | Tekan segel untuk membuka amplop. Setelah kilatan cahaya, ikuti perpindahan dari ilustrasi angsa sampai segel **RSVP**. Ketuk segel kedua untuk menampilkan formulir. |
| [Piknik Berdua](http://127.0.0.1:5173/undangan/tema/piknik-berdua/demo) | Jeda dan gunakan panah. Periksa tulisan di kartu merpati, potret, jadwal di bunga dan tautan lokasi di buku. |
| [Puspa Jawi](http://127.0.0.1:5173/undangan/tema/puspa-jawi/demo) | Periksa tujuh adegan dari joglo sampai penutup. Periksa juga nama keluarga dan jadwal pada detik 39,8 dan 47. |

Surat Mawar memakai 195 frame pembuka dari rekaman ponsel. Inisial pasangan mengikuti posisi segel berdasarkan waktu video. Pendopo Senja memakai pembuka dari rekaman tablet, dilanjutkan dengan potret, gunungan dan kartu acara. Kedua rekaman memperlihatkan gulir vertikal setelah pembuka. Di aplikasi, perpindahan antarbagian memakai perspektif maju sesuai permintaan pemilik. Geser mendatar atau gunakan panah. Pemutaran otomatis berhenti saat RSVP. Data yang panjang tetap dapat digulir di dalam bagiannya.

Untuk menyiapkan kembali pembuka Surat Mawar dan ilustrasi kedua tema, jalankan `node scripts/render-letter-motion.mjs "surat-mawar-1080p.mp4" "pendopo-senja.mp4"` dari akar proyek dengan kedua file acuan asli dan FFmpeg. Skrip menulis gambar dan film ke `frontend/public/invite-films/v1` serta posisi inisial ke `frontend/src/invitations/seal-track.json`. Berkas ini sudah disiapkan untuk build biasa. Foto pada rekaman Pendopo Senja menjadi contoh bawaan jika belum ada foto pelanggan. Ganti dengan foto pelanggan dan periksa izin media sebelum terbit.

Untuk menyiapkan ulang video lokal, jalankan `node scripts/render-invitation-scenes.mjs "lokasi-video-acuan.mp4"` dari akar proyek untuk masing-masing rekaman asli Pendopo Senja, Piknik Berdua dan Puspa Jawi. Gunakan FFmpeg seperti pada Langit Asmara. Skrip memilih pengolahan sesuai sidik berkas dan membuat video serta gambar diam di `backend/storage/app/private/invites/<slug>`. Jika titik gerak di `frontend/src/invitations/picnicTrack.mjs` berubah, buat ulang video Piknik Berdua supaya posisi teks dan gambar tetap sama.

Pendopo Senja memakai bagian pembuka rekaman tablet yang dipotong dan diluruskan. Piknik Berdua dan Puspa Jawi memakai film dengan teks personal di atasnya. Urutan adegan, ilustrasi, tanda pembuat dan doa bawaan film masih melekat pada sumber. **Detail & RSVP** menampilkan data lengkap dan urutan bagian dari editor. Foto serta kutipan pelanggan tampil di bagian detail. Pastikan hak penggunaan materi sebelum menyiapkan versi publik.

## Rilis film dan musik tema

- Jalankan migrasi tambahan dari backend sebelum mengaktifkan kode baru dengan `php artisan migrate --path=database/migrations/2026_12_23_000001_add_soundtrack_to_invitation_themes.php`. Migrasi menambahkan kolom nullable pada themes di koneksi invites.
- Di Studio Undangan → Tema & harga → Edit → Musik tema, unggah MP3, M4A atau OGG hingga 12 MB. Dengarkan, pilih lagu, lalu simpan versi. Lagu yang diunggah tersedia di pustaka super admin walau tema belum disimpan. Memilih tanpa musik menghapus kaitannya. Undangan lama menerima perubahan setelah dimuat ulang. Lagu proyek selalu diprioritaskan.
- Sertakan folder frontend/public/invite-films/v1 dalam build. Video MP4 tanpa audio dan poster WebP dapat dibaca publik setelah rilis. Pastikan izin visual, potret dan musik sebelum publikasi. Periksa respons HTTP 206 untuk permintaan Range agar tombol antarbab bisa melakukan seek. Jangan memindahkan video referensi atau proyek dari area privat.
- Untuk memperbarui film, ambil hanya scene-*.webp dan remux journey.mp4 yang sudah dirender menggunakan `ffmpeg -i input.mp4 -map 0:v:0 -c:v copy -an -map_metadata -1 -movflags +faststart journey.mp4`. Uji dengan `node --test tests/invitationMotion.test.mjs` dari frontend.

## Konfigurasi pengembang

Gunakan MySQL lokal. Basis data utama menyimpan akun, pesanan dan pengaturan QRIS bersama Rental PS. Koneksi Laravel `invites` memakai database terpisah `hellom_invites` untuk tema, proyek, versi, metadata media, tamu dan jawaban. Parameter opsional di lingkungan backend adalah `INVITES_DB_HOST`, `INVITES_DB_PORT`, `INVITES_DB_DATABASE`, `INVITES_DB_USERNAME` dan `INVITES_DB_PASSWORD`. Berkas berada di disk lokal privat pada direktori `invites`. Cadangkan kedua basis data dan berkas secara bersamaan.

Pada instalasi lokal baru, buat database kosong tersebut dan pastikan migrasi inti serta Rental PS sudah dijalankan. Dari direktori backend jalankan perintah berikut.

```powershell
php artisan migrate --path=database/migrations/2026_12_22_000002_create_invitation_tables.php
php artisan migrate --path=database/migrations/2026_12_23_000001_add_soundtrack_to_invitation_themes.php
php artisan db:seed --class=InvitationSeeder
php artisan serve --host=127.0.0.1 --port=8000
```

Di terminal frontend jalankan `npm run dev -- --host 127.0.0.1 --port 5173`. Pastikan origin dan API lokal sudah sesuai konfigurasi proyek. Seeder hanya menyediakan tema di lingkungan lokal dan pengujian. Video privat tidak disertakan dalam seeder.

QRIS memakai pengaturan Rental PS. Saat QRIS terpasang, pelanggan melaporkan pembayaran dan admin mencocokkannya dengan transaksi merchant. Pemindaian QR tidak mengonfirmasi pembayaran otomatis. Nomor transaksi tidak dapat digunakan ulang. Jika aktivasi terputus setelah pembayaran tercatat, gunakan **Coba aktivasi kembali** atau `php artisan invites:reconcile`. Perintah ini juga terdaftar setiap menit jika scheduler Laravel dijalankan.

Uji dari backend dengan `php vendor/bin/phpunit tests/Feature/InvitationTest.php`. Tes memakai dua koneksi SQLite dalam memori dan penyimpanan sementara. Sebelum pemakaian nyata, periksa harga, masa aktif, hak penggunaan media, konfigurasi merchant, batas unggahan, pencadangan serta pemulihan data.
