const bcrypt = require('bcryptjs');
const db = require('./db');

// Membuat akun admin pertama. Isi ADMIN_EMAIL & ADMIN_PASSWORD di .env.
function ensureAdmin() {
  const isProd = process.env.NODE_ENV === 'production';
  let email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  let password = process.env.ADMIN_PASSWORD || '';

  if (!email || !password) {
    if (isProd) {
      console.warn('[admin] ADMIN_EMAIL/ADMIN_PASSWORD belum diisi: akun admin tidak dibuat.');
      return;
    }
    email = 'admin@revero.local';
    password = 'admin12345';
  }

  const exists = db.prepare('SELECT id, role FROM users WHERE email = ?').get(email);
  if (exists) {
    if (exists.role !== 'admin') db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(exists.id);
    return;
  }
  db.prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')")
    .run('Administrator', email, bcrypt.hashSync(password, 10));
  console.log(`[admin] Akun admin dibuat: ${email}${process.env.ADMIN_EMAIL ? '' : ' / admin12345 (ganti lewat .env!)'}`);
}

// Data layanan contoh (hanya jika tabel masih kosong)
function seedServices() {
  if (process.env.SEED_DEMO_DATA === 'false') return;
  if (db.prepare('SELECT COUNT(*) AS c FROM services').get().c > 0) return;
  const ins = db.prepare('INSERT INTO services (nama, kategori, harga, deskripsi) VALUES (?, ?, ?, ?)');
  const rows = [
    ['Ganti layar', 'Phone Service', 620000, 'Penggantian layar retak atau mati total'],
    ['Ganti baterai', 'Phone Service', 250000, 'Baterai cepat habis atau menggembung'],
    ['Instal ulang sistem', 'Computer Service', 150000, 'Instal ulang OS dan driver'],
    ['Servis overheating', 'Computer Service', 200000, 'Pembersihan kipas dan penggantian thermal paste'],
    ['Perbaikan panel TV', 'TV Service', 450000, 'Layar bergaris, gelap, atau tanpa gambar'],
    ['Ganti backlight TV', 'TV Service', 380000, 'Gambar redup atau tidak menyala']
  ];
  db.transaction(() => rows.forEach((r) => ins.run(...r)))();
}

module.exports = { ensureAdmin, seedServices };
