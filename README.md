# GKEB JP3 — Bahasa Indonesia & Mandarin

Versi ini melengkapi kamus antarmuka Bahasa Mandarin Sederhana (简体中文), termasuk:
- nama modul dan menu;
- judul halaman dan deskripsi modul;
- label formulir, pilihan dropdown, tabel, tombol, placeholder;
- pesan sistem, konfirmasi, status jadwal, dan hitung mundur perawatan crane;
- footer dan label pilihan bahasa.

Pilihan bahasa disimpan pada browser. Data pengguna seperti nama, nomor aset, kode barang, tanggal, dan angka tidak diterjemahkan otomatis sebagai label antarmuka. Penerjemahan catatan pengguna tetap menggunakan backend LibreTranslate yang dikonfigurasi di server.

## Pemasangan pada Windows

1. Hentikan server GKEB JP3 yang sedang berjalan dengan `Ctrl+C`.
2. Buat salinan cadangan folder proyek lama, terutama `data/` dan `.env`.
3. Ekstrak ZIP ini ke folder baru.
4. Salin `.env` lama Anda ke folder proyek baru. Jangan mengganti password, `SESSION_SECRET`, atau pengaturan lain tanpa alasan.
5. Pastikan `.env` memuat baris:
   `LIBRETRANSLATE_URL=http://127.0.0.1:5000`
6. Untuk pengujian lokal melalui `http://localhost:3000`, gunakan `NODE_ENV=development`. Untuk server produksi gunakan HTTPS dan konfigurasi cookie/sesi produksi yang benar.
7. Salin folder `data/` dari proyek lama ke folder proyek baru jika berisi database `gkeb-jp3.sqlite`. Jangan menyalin hanya file `-wal` atau `-shm` tanpa file database utamanya.
8. Buka PowerShell di folder proyek baru dan jalankan:
   `npm.cmd install`
   lalu:
   `npm.cmd start`
9. Pastikan Docker Desktop dan container LibreTranslate tetap aktif.
10. Buka `http://localhost:3000`, pilih 中文, lalu periksa menu, formulir, tabel, notifikasi, dan Perawatan Crane.

## Catatan penting

- ZIP ini sengaja tidak menyertakan `.env` pribadi maupun `node_modules`.
- Jangan membagikan file `.env`; file tersebut dapat berisi password dan secret.
- Sebelum mengganti folder aplikasi, pastikan backup database sudah tersedia.
- Terjemahan mesin perlu diperiksa manusia sebelum digunakan sebagai laporan resmi pekerjaan keselamatan atau kelistrikan.


## Foto inventaris barang
- Pada menu Inventaris Barang, formulir tambah/edit menyediakan upload foto barang.
- Format yang diterima: JPG, PNG, WebP; ukuran maksimum 5 MB.
- Foto disimpan pada `public/uploads/inventory/` dan alamatnya dicatat pada data inventaris.
- Setelah mengekstrak versi ini, jalankan `npm.cmd install` untuk memasang dependensi upload, lalu `npm.cmd start`.
- Folder `public/uploads/` perlu ikut dicadangkan saat backup aplikasi.
