# REVERO Backend (Node.js + Express + SQLite)

Butuh Node.js **22.13 ke atas** (database SQLite sudah bawaan Node, tidak perlu pasang apa-apa lagi).
Peringatan "ExperimentalWarning: SQLite" saat start itu normal dan aman diabaikan.

Backend untuk frontend `revero-web-ui-ux`. Server ini juga menyajikan file frontend,
jadi cukup satu perintah untuk menjalankan semuanya.

## Menjalankan
```bash
cd backend
npm install
cp .env.example .env     # lalu isi JWT_SECRET
npm start                # http://localhost:3000
```

## Endpoint
| Method | Path | Keterangan |
|---|---|---|
| GET | /api/session | Status login + seluruh data akun (profil, pesanan, poin, voucher) |
| POST | /api/auth/register | `{name, email, password, rememberMe}` |
| POST | /api/auth/login | `{email, password, rememberMe}` |
| POST | /api/auth/logout | Hapus sesi |
| POST | /api/auth/forgot-password | `{email}`; tautan reset dicetak di console server (belum ada SMTP) |
| POST | /api/auth/reset-password | `{token, password}` (belum ada form di frontend) |
| POST | /api/auth/change-password | `{currentPassword, newPassword}` |
| PUT | /api/profile | `{name, email, phone, address}` |
| POST | /api/bookings | Buat pesanan servis baru |
| POST | /api/rewards/redeem | `{title}` tukar poin dengan voucher |

## Panel Admin (AdminLTE + Bootstrap)
Buka `http://localhost:3000/admin/login.html`. Akun admin dibuat otomatis saat server pertama jalan:
isi `ADMIN_EMAIL` dan `ADMIN_PASSWORD` di `.env` (jika kosong di mode development: `admin@revero.local` / `admin12345`, segera ganti).

| Halaman | CRUD | Tabel berpencarian |
|---|---|---|
| `admin/layanan.html` | Tambah / ubah / hapus layanan | cari nama/deskripsi, filter kategori |
| `admin/pelanggan.html` | Tambah / ubah / hapus pelanggan | cari nama/email/telepon |
| `admin/pesanan.html` | Tambah / ubah / hapus pesanan, ubah status | cari kode/perangkat/pelanggan, filter status |

Status pesanan yang diubah admin langsung terlihat di akun pelanggan (dashboard, orders, tracker).

API admin (`/api/admin/...`, cookie sesi terpisah): `POST /login`, `POST /logout`, `GET /me`, `GET /stats`,
dan `GET|POST /layanan`, `PUT|DELETE /layanan/:id` (sama untuk `/pelanggan` dan `/pesanan`).
Daftar mendukung `?q=` (cari), `?filter=`, `?page=`, `?limit=`. Layanan aktif juga tersedia publik di `GET /api/services`.

## Keamanan
Password di-hash (bcrypt), sesi memakai cookie httpOnly + SameSite=Lax (JWT), rate limit di
endpoint auth, query SQL berparameter, poin dipotong atomik di server, dan folder `backend/`
tidak ikut disajikan sebagai file statis. Untuk production: isi `JWT_SECRET`, pakai HTTPS,
`COOKIE_SECURE=true`, dan `SEED_DEMO_DATA=false`.

## Catatan
- `SEED_DEMO_DATA=true` mengisi akun baru dengan pesanan & 1886 poin contoh agar tampilan sama dengan prototipe.
- Login Google/Facebook belum tersedia (butuh OAuth). Tombolnya kini menampilkan pemberitahuan.
- Panel admin memuat AdminLTE/Bootstrap/jQuery dari CDN, jadi butuh internet saat dibuka.
