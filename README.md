# GKEB JP3 — AI Agent + FULL DOCKER

Paket ini mempertahankan desain asli PENDEKAR ELEKTRIK JP3: logo, warna, sidebar, topbar, navigasi, halaman modul, dan fitur inventaris foto. AI Assistant tampil sebagai panel mengambang sehingga tidak mengubah susunan halaman utama.

## Isi integrasi

### GKEB AI Agent
- Menggunakan OpenAI Responses API.
- Dapat digunakan semua pengguna yang sudah login (admin, supervisor, dan staff).
- Mendukung Bahasa Indonesia dan Mandarin Sederhana.
- Membaca database SQLite website: pencarian data, ringkasan jumlah data per modul, dan jadwal perawatan crane.
- Hanya memiliki fungsi baca; tidak bisa membuat, mengubah, menghapus, atau menyetujui record.
- Hasil pencarian menyaring password, token, nomor telepon, email, alamat, ID card, NIK, dan KTP.
- Riwayat pertanyaan dibatasi dan penggunaan AI dicatat pada jejak audit.

AI memerlukan API key OpenAI. Biaya penggunaan API terpisah dari langganan ChatGPT. Jangan pernah menaruh API key di JavaScript frontend atau mengirimkannya melalui chat.

### FULL DOCKER
Docker Compose menjalankan dua container:
1. `gkeb-jp3`: Node.js, Express, SQLite, frontend, AI Agent.
2. `libretranslate`: layanan terjemahan untuk alur Indonesia/Mandarin.

Folder yang dipersistenkan:
- `./data` — database SQLite `gkeb-jp3.sqlite`.
- `./public/uploads/inventory` — seluruh foto inventaris.

LibreTranslate hanya dapat diakses dari jaringan internal Docker; tidak dipublikasikan ke internet.

## Migrasi aman dari website lama

1. Matikan server website lama.
2. Buat backup utuh folder `data/`, `public/uploads/inventory/`, dan file `.env` lama. Simpan backup di lokasi terpisah.
3. Ekstrak source code versi ini ke folder proyek baru. Jangan menimpa backup.
4. Salin database lama `data/gkeb-jp3.sqlite` ke folder `data/` pada proyek baru.
5. Salin seluruh foto dari `public/uploads/inventory/` lama ke folder yang sama pada proyek baru.
6. Buat file `.env` dengan menyalin `.env.example`.
7. Isi `SESSION_SECRET` dengan secret acak minimal 32 karakter, `OPENAI_API_KEY` dengan API key milik Anda, dan `OPENAI_MODEL` dengan model yang tersedia pada akun API Anda.
8. Jika database lama sudah memiliki akun, akun lama tetap dipakai. `ADMIN_PASSWORD` hanya dipakai ketika membuat database baru yang belum memiliki pengguna.
9. Untuk server yang diakses melalui HTTPS, biarkan `COOKIE_SECURE=true`. Untuk uji lokal melalui HTTP saja, ubah menjadi `COOKIE_SECURE=false`.
10. Jalankan PowerShell pada folder proyek:

   ```powershell
   docker compose up -d --build
   docker compose ps
   docker compose logs -f gkeb-jp3
   ```

11. Buka `http://localhost:3000` untuk uji lokal. Jika diakses dari luar jaringan, pasang reverse proxy/tunnel HTTPS dan atur firewall.
12. Uji login, data lama, foto inventaris lama, upload foto baru, semua modul, AI Agent, dan terjemahan sebelum memindahkan trafik pengguna.

## Perintah Docker

- Jalankan: `docker compose up -d`
- Build ulang: `docker compose up -d --build`
- Lihat status: `docker compose ps`
- Lihat log: `docker compose logs -f`
- Hentikan container: `docker compose down`

**Jangan gunakan `docker compose down -v`** karena perintah tersebut dapat menghapus volume Docker seperti penyimpanan model LibreTranslate. Jangan menghapus folder `data/` atau `public/uploads/inventory/`.

## Keamanan dan catatan produksi

- Jangan commit `.env`, API key, database, atau foto inventaris ke GitHub.
- Gunakan HTTPS, firewall, dan kata sandi admin yang kuat.
- Ganti secret sesi sebelum layanan dipublikasikan.
- Session store bawaan Express masih bersifat memori; restart container akan mengeluarkan sesi pengguna. Untuk skala produksi yang lebih besar, gunakan session store persisten.
- Backup database dan folder foto secara berkala.
- Build Docker belum dianggap berhasil sampai diuji pada komputer/server tujuan.
- Terjemahan mesin dan jawaban AI harus diverifikasi sebelum dipakai sebagai keputusan keselamatan atau pekerjaan kelistrikan.
