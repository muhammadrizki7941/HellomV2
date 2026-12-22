# Wedding Content di lingkungan lokal

Buka [galeri](http://127.0.0.1:5173/layanan/wcc) atau [Wedding Content](http://127.0.0.1:5173/admin/showcase/wcc) setelah masuk sebagai Super Admin. Keduanya menggunakan API Laravel yang sama. Menu ini terpisah dari katalog portofolio umum.

## Menjalankan ulang

Gunakan konfigurasi database pengembangan lokal dengan tabel pengguna, token, audit dan antrean Laravel yang sudah tersedia. Jalankan tiap blok dari root proyek di terminal PowerShell terpisah. Pastikan FFmpeg tersedia di PATH atau isi WCC_FFMPEG dengan jalur absolut ke executable yang mendukung libx264, AAC dan WebP. API dan pekerja antrean sama-sama memerlukannya.

~~~powershell
$env:CORS_ALLOWED_ORIGINS="http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:3000,http://localhost:3000"
Set-Location backend
php artisan migrate --path=database/migrations/2026_12_21_000001_create_wcc_videos_table.php
Set-Location public
php -S 127.0.0.1:8000 ../server.php
~~~

~~~powershell
Set-Location backend
php artisan queue:work wcc --queue=wcc --sleep=2 --tries=1 --timeout=1080
~~~

~~~powershell
Set-Location frontend
$env:VITE_HELLOM_API_BASE="http://127.0.0.1:8000/api/v1/hellom"
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173 --strictPort
~~~

## Dari berkas ke galeri

1. Pilih koleksi dan satu atau lebih video MP4, MOV atau WebM. Batas awal 512 MiB per video dan durasi 1 detik sampai 5 menit. PHP perlu menerima bagian 1 MiB ditambah overhead multipart.
2. Jika koneksi terputus, pilih **Lanjutkan** dan pilih kembali file yang sama di browser asal. **Buang** hanya tersedia untuk unggahan belum selesai atau gagal.
3. Tunggu sampai status Draf. Jika berhenti pada Diproses, periksa pekerja antrean. Jika Gagal, periksa pesan, file dan FFmpeg sebelum memilih Proses ulang.
4. Buka **Edit & tinjau**. Periksa judul awal yang diambil dari nama file, atur koleksi, urutan dan sampul. Konfirmasi izin publikasi, pilih **Terbit** dan simpan. Pada browser yang mendukung BroadcastChannel, tab galeri lain di origin yang sama akan memuat ulang daftar secara otomatis.
5. Arsipkan karya untuk mencabut akses publik. Pratinjau khusus admin menggunakan tautan bertanda tangan yang berlaku satu jam. Muat ulang panel bila kedaluwarsa. Berkas yang telah diunduh pengunjung tetap berada di perangkat mereka.

Tabel wcc_videos menyimpan metadata. Berkas asli dan hasil olahan ada di backend/storage/app/private/wcc. Sampel DEMO hanya muncul di lingkungan local saat belum ada karya asli yang terbit. Sampel bersifat lokal dan tidak disertakan dalam repositori. Penyimpanan objek dan distribusi media produksi belum dikonfigurasi.

Jalankan pengujian integrasi dari backend dengan **php vendor/bin/phpunit tests/Feature/WccTest.php**. Pengujian memakai SQLite dalam memori dan penyimpanan simulasi. Pastikan pengujian FFmpeg tidak dilewati.
