// API panel admin: CRUD Layanan, Pelanggan, Pesanan + statistik dashboard.
const express = require('express');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const db = require('./db');
const { issueSession, clearSession, readUserId } = require('./auth');
const { formatDate, codeDatePart } = require('./state');

const router = express.Router();

const CATEGORIES = ['Phone Service', 'Computer Service', 'TV Service'];
const STATUSES = ['Order received', 'Device inspection', 'In progress', 'Completed'];
const BUCKET = {
  'Order received': 'sent',
  'Device inspection': 'process',
  'In progress': 'process',
  Completed: 'arrived'
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DUMMY_HASH = bcrypt.hashSync('dummy-password', 10);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Terlalu banyak percobaan login. Coba lagi beberapa menit lagi.' }
});

// ---------- helper ----------
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const bad = (res, msg, status = 400) => res.status(status).json({ error: msg });
const wrap = (fn) => (req, res, next) => { try { fn(req, res, next); } catch (e) { next(e); } };
const like = (q) => `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;

function paging(req) {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
  return { page, limit };
}

// Query daftar dengan pencarian (LIKE), filter, dan pagination
function listQuery(req, { from, select, search, filterCol, base, order }) {
  const { page, limit } = paging(req);
  const q = str(req.query.q, 80);
  const filter = str(req.query.filter, 40);
  const where = base ? [base] : [];
  const params = [];
  if (q) {
    where.push('(' + search.map((c) => `${c} LIKE ? ESCAPE '\\'`).join(' OR ') + ')');
    search.forEach(() => params.push(like(q)));
  }
  if (filter && filterCol) {
    where.push(`${filterCol} = ?`);
    params.push(filter);
  }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = db.prepare(`SELECT COUNT(*) AS c FROM ${from} ${w}`).get(...params).c;
  const items = db.prepare(`SELECT ${select} FROM ${from} ${w} ORDER BY ${order} LIMIT ? OFFSET ?`)
    .all(...params, limit, (page - 1) * limit);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / limit)), limit };
}

// ---------- auth admin ----------
function requireAdmin(req, res, next) {
  const id = readUserId(req, 'admin');
  const admin = id && db.prepare("SELECT id, name, email FROM users WHERE id = ? AND role = 'admin'").get(id);
  if (!admin) return bad(res, 'Sesi admin berakhir. Silakan login kembali.', 401);
  req.admin = admin;
  next();
}

router.post('/login', loginLimiter, wrap((req, res) => {
  const email = str(req.body.email, 160).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const user = db.prepare('SELECT id, name, email, password_hash, role FROM users WHERE email = ?').get(email);
  const ok = bcrypt.compareSync(password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !ok || user.role !== 'admin') return bad(res, 'Email atau password admin salah.', 401);
  issueSession(res, user.id, false, 'admin');
  res.json({ admin: { name: user.name, email: user.email } });
}));

router.post('/logout', wrap((req, res) => {
  clearSession(res, 'admin');
  res.json({ ok: true });
}));

router.use(requireAdmin);

router.get('/me', (req, res) => res.json({ admin: { name: req.admin.name, email: req.admin.email } }));

router.get('/meta', (req, res) => res.json({ categories: CATEGORIES, statuses: STATUSES }));

// ---------- dashboard ----------
router.get('/stats', wrap((req, res) => {
  const count = (sql) => db.prepare(sql).get().c;
  const byStatus = {};
  STATUSES.forEach((s) => { byStatus[s] = 0; });
  db.prepare('SELECT status, COUNT(*) AS c FROM orders GROUP BY status').all()
    .forEach((r) => { byStatus[r.status] = r.c; });
  res.json({
    layanan: count('SELECT COUNT(*) AS c FROM services'),
    pelanggan: count("SELECT COUNT(*) AS c FROM users WHERE role = 'user'"),
    pesanan: count('SELECT COUNT(*) AS c FROM orders'),
    byStatus,
    terbaru: db.prepare(`SELECT o.code, u.name AS customer, o.device, o.status, o.booked
      FROM orders o JOIN users u ON u.id = o.user_id ORDER BY o.id DESC LIMIT 5`).all()
  });
}));

// =====================================================
// CRUD 1: LAYANAN
// =====================================================
function serviceInput(b) {
  const nama = str(b.nama, 100);
  const harga = Number(b.harga);
  if (!nama) return { error: 'Nama layanan wajib diisi.' };
  if (!CATEGORIES.includes(b.kategori)) return { error: 'Kategori tidak valid.' };
  if (!Number.isInteger(harga) || harga < 0 || harga > 1e9) return { error: 'Harga harus bilangan bulat 0 – 1.000.000.000.' };
  return { v: { nama, kategori: b.kategori, harga, deskripsi: str(b.deskripsi, 500), aktif: Number(b.aktif) === 0 ? 0 : 1 } };
}
const getService = (id) => db.prepare('SELECT id, nama, kategori, harga, deskripsi, aktif FROM services WHERE id = ?').get(id);

router.get('/layanan', wrap((req, res) => res.json(listQuery(req, {
  from: 'services', select: 'id, nama, kategori, harga, deskripsi, aktif',
  search: ['nama', 'deskripsi'], filterCol: 'kategori', order: 'id DESC'
}))));

router.post('/layanan', wrap((req, res) => {
  const { v, error } = serviceInput(req.body);
  if (error) return bad(res, error);
  const info = db.prepare('INSERT INTO services (nama, kategori, harga, deskripsi, aktif) VALUES (?, ?, ?, ?, ?)')
    .run(v.nama, v.kategori, v.harga, v.deskripsi, v.aktif);
  res.status(201).json({ item: getService(Number(info.lastInsertRowid)) });
}));

router.put('/layanan/:id', wrap((req, res) => {
  const id = Number(req.params.id);
  if (!getService(id)) return bad(res, 'Layanan tidak ditemukan.', 404);
  const { v, error } = serviceInput(req.body);
  if (error) return bad(res, error);
  db.prepare('UPDATE services SET nama = ?, kategori = ?, harga = ?, deskripsi = ?, aktif = ? WHERE id = ?')
    .run(v.nama, v.kategori, v.harga, v.deskripsi, v.aktif, id);
  res.json({ item: getService(id) });
}));

router.delete('/layanan/:id', wrap((req, res) => {
  const info = db.prepare('DELETE FROM services WHERE id = ?').run(Number(req.params.id));
  if (!info.changes) return bad(res, 'Layanan tidak ditemukan.', 404);
  res.json({ ok: true });
}));

// =====================================================
// CRUD 2: PELANGGAN
// =====================================================
const CUSTOMER_SELECT = `u.id, u.name AS nama, u.email, u.phone AS telepon, u.address AS alamat,
  u.points AS poin, (SELECT COUNT(*) FROM orders WHERE user_id = u.id) AS total_pesanan, u.created_at AS dibuat`;
const getCustomer = (id) => db.prepare(`SELECT ${CUSTOMER_SELECT} FROM users u WHERE u.id = ? AND u.role = 'user'`).get(id);

function customerInput(b, { passwordRequired }) {
  const nama = str(b.nama, 80);
  const email = str(b.email, 160).toLowerCase();
  const poin = b.poin === '' || b.poin == null ? 0 : Number(b.poin);
  const password = typeof b.password === 'string' ? b.password : '';
  if (!nama) return { error: 'Nama wajib diisi.' };
  if (!EMAIL_RE.test(email)) return { error: 'Format email tidak valid.' };
  if (!Number.isInteger(poin) || poin < 0 || poin > 1e7) return { error: 'Poin harus bilangan bulat ≥ 0.' };
  if ((passwordRequired || password) && (password.length < 6 || password.length > 200)) {
    return { error: 'Password minimal 6 karakter.' };
  }
  return { v: { nama, email, poin, password, telepon: str(b.telepon, 30), alamat: str(b.alamat, 300) } };
}

router.get('/pelanggan', wrap((req, res) => res.json(listQuery(req, {
  from: 'users u', select: CUSTOMER_SELECT, base: "u.role = 'user'",
  search: ['u.name', 'u.email', 'u.phone'], order: 'u.id DESC'
}))));

router.post('/pelanggan', wrap((req, res) => {
  const { v, error } = customerInput(req.body, { passwordRequired: true });
  if (error) return bad(res, error);
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(v.email)) return bad(res, 'Email sudah terdaftar.', 409);
  const info = db.prepare(`INSERT INTO users (name, email, password_hash, phone, address, points)
    VALUES (?, ?, ?, COALESCE(NULLIF(?, ''), '+62-0000-000-000'), COALESCE(NULLIF(?, ''), '[Street, city, and postal code]'), ?)`)
    .run(v.nama, v.email, bcrypt.hashSync(v.password, 10), v.telepon, v.alamat, v.poin);
  res.status(201).json({ item: getCustomer(Number(info.lastInsertRowid)) });
}));

router.put('/pelanggan/:id', wrap((req, res) => {
  const id = Number(req.params.id);
  if (!getCustomer(id)) return bad(res, 'Pelanggan tidak ditemukan.', 404);
  const { v, error } = customerInput(req.body, { passwordRequired: false });
  if (error) return bad(res, error);
  if (db.prepare('SELECT 1 FROM users WHERE email = ? AND id != ?').get(v.email, id)) {
    return bad(res, 'Email sudah dipakai akun lain.', 409);
  }
  db.transaction(() => {
    db.prepare('UPDATE users SET name = ?, email = ?, phone = ?, address = ?, points = ? WHERE id = ?')
      .run(v.nama, v.email, v.telepon, v.alamat, v.poin, id);
    if (v.password) db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(bcrypt.hashSync(v.password, 10), id);
  })();
  res.json({ item: getCustomer(id) });
}));

router.delete('/pelanggan/:id', wrap((req, res) => {
  // pesanan & voucher ikut terhapus (ON DELETE CASCADE)
  const info = db.prepare("DELETE FROM users WHERE id = ? AND role = 'user'").run(Number(req.params.id));
  if (!info.changes) return bad(res, 'Pelanggan tidak ditemukan.', 404);
  res.json({ ok: true });
}));

// =====================================================
// CRUD 3: PESANAN (status yang diubah admin tampil di akun pelanggan)
// =====================================================
const ORDER_SELECT = `o.id, o.code, o.user_id, u.name AS customer, o.device, o.category,
  o.status, o.estimate, o.booked, o.created_at`;
const ORDER_FROM = 'orders o JOIN users u ON u.id = o.user_id';
const getOrder = (id) => db.prepare(`SELECT ${ORDER_SELECT} FROM ${ORDER_FROM} WHERE o.id = ?`).get(id);

function orderInput(b) {
  const device = str(b.device, 120);
  const status = STATUSES.includes(b.status) ? b.status : 'Order received';
  if (!device) return { error: 'Nama perangkat wajib diisi.' };
  if (!CATEGORIES.includes(b.category)) return { error: 'Kategori tidak valid.' };
  if (b.status && !STATUSES.includes(b.status)) return { error: 'Status tidak valid.' };
  return { v: { device, category: b.category, status, estimate: str(b.estimate, 100) || 'Pending diagnosis' } };
}

router.get('/pesanan', wrap((req, res) => res.json(listQuery(req, {
  from: ORDER_FROM, select: ORDER_SELECT,
  search: ['o.code', 'o.device', 'u.name'], filterCol: 'o.status', order: 'o.id DESC'
}))));

router.post('/pesanan', wrap((req, res) => {
  const { v, error } = orderInput(req.body);
  if (error) return bad(res, error);
  const customer = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'user'").get(Number(req.body.user_id));
  if (!customer) return bad(res, 'Pilih pelanggan yang valid.');

  const insert = db.prepare(`INSERT INTO orders (user_id, code, device, category, booked, estimate, status, bucket, in_recent)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`);
  let newId = null;
  for (let i = 0; i < 8 && !newId; i++) {
    const code = `RV-${codeDatePart()}-${Math.floor(1000 + Math.random() * 9000)}`;
    try {
      newId = Number(insert.run(customer.id, code, v.device, v.category, formatDate(), v.estimate, v.status, BUCKET[v.status]).lastInsertRowid);
    } catch (e) {
      if (!db.isConstraint(e)) throw e; // kode bentrok: coba lagi
    }
  }
  if (!newId) return bad(res, 'Gagal membuat kode pesanan.', 500);
  res.status(201).json({ item: getOrder(newId) });
}));

router.put('/pesanan/:id', wrap((req, res) => {
  const id = Number(req.params.id);
  if (!getOrder(id)) return bad(res, 'Pesanan tidak ditemukan.', 404);
  const { v, error } = orderInput(req.body);
  if (error) return bad(res, error);
  db.prepare('UPDATE orders SET device = ?, category = ?, status = ?, estimate = ?, bucket = ? WHERE id = ?')
    .run(v.device, v.category, v.status, v.estimate, BUCKET[v.status], id);
  res.json({ item: getOrder(id) });
}));

router.delete('/pesanan/:id', wrap((req, res) => {
  const info = db.prepare('DELETE FROM orders WHERE id = ?').run(Number(req.params.id));
  if (!info.changes) return bad(res, 'Pesanan tidak ditemukan.', 404);
  res.json({ ok: true });
}));

module.exports = router;
