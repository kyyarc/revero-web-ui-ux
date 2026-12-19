const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite'); // bawaan Node.js 22.13+, tanpa instalasi tambahan

const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'revero.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const raw = new DatabaseSync(dbPath);
raw.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

const db = {
  exec: (sql) => raw.exec(sql),
  prepare: (sql) => raw.prepare(sql),
  // Bungkus fungsi dalam transaksi (COMMIT jika sukses, ROLLBACK jika error)
  transaction(fn) {
    return (...args) => {
      raw.exec('BEGIN');
      try {
        const result = fn(...args);
        raw.exec('COMMIT');
        return result;
      } catch (err) {
        try { raw.exec('ROLLBACK'); } catch (e) { /* sudah dibatalkan */ }
        throw err;
      }
    };
  },
  // true jika error karena melanggar UNIQUE/CHECK/FOREIGN KEY
  isConstraint(err) {
    return Boolean(err) && ((err.errcode & 0xff) === 19 || /constraint/i.test(String(err.message)));
  }
};

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '+62-0000-000-000',
  address TEXT NOT NULL DEFAULT '[Street, city, and postal code]',
  points INTEGER NOT NULL DEFAULT 0 CHECK (points >= 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  device TEXT NOT NULL,
  category TEXT NOT NULL,
  booked TEXT NOT NULL,
  estimate TEXT NOT NULL DEFAULT 'Pending diagnosis',
  status TEXT NOT NULL,
  bucket TEXT CHECK (bucket IN ('sent','process','arrived')),
  in_recent INTEGER NOT NULL DEFAULT 1,
  booking_json TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id, id DESC);

CREATE TABLE IF NOT EXISTS vouchers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  points_used INTEGER NOT NULL,
  claimed_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_vouchers_user ON vouchers(user_id, id DESC);
`);

db.exec(`
CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nama TEXT NOT NULL,
  kategori TEXT NOT NULL,
  harga INTEGER NOT NULL DEFAULT 0 CHECK (harga >= 0),
  deskripsi TEXT NOT NULL DEFAULT '',
  aktif INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`);

// Migrasi: kolom role untuk membedakan admin dan pelanggan (aman untuk database lama)
if (!db.prepare('PRAGMA table_info(users)').all().some((c) => c.name === 'role')) {
  db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'");
}

module.exports = db;
