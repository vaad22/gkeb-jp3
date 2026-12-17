# GKEB JP3 — PENDEKAR Elektrik JP3

Aplikasi Node.js/Express + SQLite untuk operasional Divisi Elektrik Jetty Produksi 3. Antarmuka asli hijau IMIP dipertahankan. Pembaruan ini menambahkan ringkasan grafik kehadiran berbasis catatan absensi yang tersimpan dan konfigurasi Docker Compose untuk aplikasi serta LibreTranslate.

## Modul yang tersedia

Dashboard; Data Karyawan; Absensi Harian; Pengajuan Cuti; Inventaris Barang; Transaksi Gudang; Peminjaman & Pengembalian; Perbaikan Peralatan; Service Motor Listrik; Perawatan Crane dengan hitung mundur; Data CCTV; Aset & Infrastruktur; Kritik & Saran; Kalender Libur; Pengaturan Operasional; Manajemen Akun; Jejak Audit.

## Grafik Dashboard

Grafik ringkasan bulan berjalan mengelompokkan status Hadir, Terlambat, Sakit, Izin, Cuti, dan Alpa. Grafik tren 7 hari menghitung catatan Hadir dan Terlambat per tanggal. Seluruh angka diambil dari endpoint data absensi SQLite; tidak menggunakan angka contoh. Catatan: satu baris absensi dihitung sebagai satu catatan, sehingga persentase merupakan proporsi catatan, bukan otomatis persentase roster/shift yang dijadwalkan.

## PENTING: backup sebelum migrasi

1. Hentikan aplikasi lama dengan `Ctrl+C` atau hentikan service/container lama.
2. Pastikan backup database dan folder foto yang sudah Anda miliki masih tersedia.
3. Untuk backup tambahan, salin `data/` dan `public/uploads/` saat aplikasi berhenti. Jangan menghapus file database lama.
4. Jangan pernah mengunggah `.env`, database operasional, atau foto karyawan ke repository publik.

## Menjalankan dengan Docker Desktop (Windows 11)

1. Ekstrak ZIP ke folder baru, misalnya `C:\GKEB-JP3`.
2. Buat file `.env` dengan menyalin `.env.example`. Isi `SESSION_SECRET` dengan string acak panjang dan `ADMIN_PASSWORD` dengan password kuat. Jangan kirim isi `.env` ke siapa pun.
3. Jika ingin mempertahankan database lama, salin database `gkeb-jp3.sqlite` ke folder `data/` sebelum container pertama kali dijalankan. Salin foto lama ke `public/uploads/inventory/` dan pertahankan path yang direferensikan data.
4. Buka PowerShell pada folder project, jalankan `docker compose up -d --build`.
5. Periksa `docker compose ps` dan `docker compose logs -f gkeb-jp3`.
6. Buka `http://localhost:3000`.
7. Setelah berhasil diuji, pastikan port 3000 tidak dibuka langsung ke internet. Gunakan reverse proxy HTTPS / Cloudflare Tunnel dengan pengaturan keamanan yang sesuai.

## Menjalankan tanpa Docker

Node.js 20 atau lebih baru diperlukan:

```powershell
npm.cmd ci
npm.cmd start
```

Buat `.env` sendiri berdasarkan `.env.example`. Untuk penggunaan lokal non-Docker, ubah `LIBRETRANSLATE_URL` ke alamat service LibreTranslate yang benar.

## Data persisten

- SQLite: `./data` → `/app/data`
- Upload: `./public/uploads` → `/app/public/uploads`
- Model LibreTranslate: named volume `libretranslate_models`

Jangan menjalankan dua instance aplikasi pada database SQLite yang sama secara bersamaan. Lakukan backup sebelum setiap pembaruan versi. Untuk mematikan container tanpa menghapus data: `docker compose down`. Jangan gunakan `docker compose down -v` kecuali memang ingin menghapus volume model terjemahan.
