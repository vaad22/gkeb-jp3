# Migrasi Docker penuh GKEB JP3 (Windows 11)

## Yang dipertahankan
- Database SQLite lama: folder `data/` (termasuk `gkeb-jp3.sqlite`).
- Foto inventaris: `public/uploads/inventory/`.
- Source code aplikasi dan seluruh modul yang sudah ada.

Jangan hapus atau timpa dua folder data tersebut ketika migrasi.

## 1. Cadangkan data terlebih dahulu
1. Hentikan aplikasi lama dengan `Ctrl+C`.
2. Salin seluruh folder proyek ke lokasi cadangan.
3. Pastikan salinan berisi `data/gkeb-jp3.sqlite`, folder `public/uploads/inventory/`, dan file `.env` lama.
4. Simpan cadangan di luar folder proyek yang akan dijalankan Docker.

## 2. Siapkan file konfigurasi
1. Pastikan file `Dockerfile`, `docker-compose.yml`, `.dockerignore`, dan `docker.env.example` tersedia di folder utama.
2. Salin `docker.env.example` menjadi `.env`.
3. Isi `SESSION_SECRET` dengan nilai acak panjang dan `ADMIN_PASSWORD` dengan password unik yang kuat.
4. Jika database lama sudah berisi akun, akun lama tetap digunakan; kredensial administrator awal hanya dipakai saat database masih kosong.
5. Jangan pernah mengunggah `.env` atau membagikan isinya.

## 3. Pastikan data lama berada di lokasi yang benar
Struktur minimal:
```
gkeb-jp3/
  data/
    gkeb-jp3.sqlite
  public/
    uploads/
      inventory/
  Dockerfile
  docker-compose.yml
  .env
  package.json
  server.js
```
Jika database lama berada di folder lain, jangan menebak atau memindahkannya sebelum memastikan lokasi dan cadangannya.

## 4. Jalankan Docker
Buka PowerShell di folder proyek:
```powershell
docker compose config
docker compose build
docker compose up -d
docker compose ps
```
Build pertama dapat memerlukan waktu karena image dan bahasa terjemahan perlu diunduh.

## 5. Uji aplikasi
Buka `http://localhost:3000`.
Periksa login, dashboard, data karyawan, inventaris, foto inventaris, transaksi gudang, perawatan crane, akun pengguna, dan jejak audit.
Untuk pemeriksaan layanan:
```powershell
Invoke-RestMethod http://localhost:3000/api/health
docker compose logs --tail=100 app
docker compose logs --tail=100 libretranslate
```

## 6. Perintah pengelolaan
```powershell
docker compose stop
docker compose start
docker compose restart
docker compose logs -f app
docker compose down
``
`docker compose down` tidak menghapus folder database atau volume bahasa. Jangan gunakan `docker compose down -v` kecuali memang ingin menghapus volume LibreTranslate.

## Catatan penting
- SQLite dan foto inventaris dipasang sebagai bind mount agar tetap berada di folder proyek Windows.
- LibreTranslate diakses melalui nama layanan `libretranslate`, bukan `127.0.0.1` dari dalam container aplikasi.
- Bahasa Indonesia dan Mandarin memakai bahasa Inggris sebagai bahasa perantara sesuai implementasi aplikasi.
- Sebelum membuka akses internet publik, wajib pasang HTTPS/reverse proxy, firewall, password kuat, dan strategi backup terjadwal. Jangan meneruskan port 3000 langsung ke internet.
- Jangan menyalin file database saat aplikasi aktif tanpa prosedur backup SQLite yang benar.
