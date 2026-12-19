const express = require('express');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const db = require('./db');
const { buildState, seedDemoData, formatDate, codeDatePart } = require('./state');
const { issueSession, clearSession, readUserId, requireAuth, signResetToken, verifyResetToken } = require('./auth');

const router = express.Router();

const CATEGORIES = ['Phone Service', 'Computer Service', 'TV Service'];
const REWARDS = { 'Service-fee voucher': 500, 'Pickup-fee voucher': 800 };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DUMMY_HASH = bcrypt.hashSync('dummy-password', 10);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.' }
});
const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Terlalu banyak permintaan. Coba lagi nanti.' }
});

// ---------- helper ----------
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const bad = (res, msg, status = 400) => res.status(status).json({ error: msg });
const wrap = (fn) => (req, res, next) => { try { fn(req, res, next); } catch (e) { next(e); } };

function validPassword(p) {
  return typeof p === 'string' && p.length >= 6 && p.length <= 200;
}

function randomDigits() {
  return Math.floor(1000 + Math.random() * 9000);
}

// ---------- layanan (publik, hanya yang aktif) ----------
router.get('/services', wrap((req, res) => {
  res.json({ items: db.prepare('SELECT id, nama, kategori, harga, deskripsi FROM services WHERE aktif = 1 ORDER BY kategori, nama').all() });
}));

// ---------- sesi ----------
router.get('/session', wrap((req, res) => {
  const id = readUserId(req);
  const state = id ? buildState(id) : null;
  if (!state) {
    if (id) clearSession(res);
    return res.json({ loggedIn: false });
  }
  res.json({ loggedIn: true, state });
}));

router.post('/auth/register', authLimiter, wrap((req, res) => {
  const name = str(req.body.name, 80);
  const email = str(req.body.email, 160).toLowerCase();
  const { password, rememberMe } = req.body;

  if (!name) return bad(res, 'Masukkan nama lengkap Anda.');
  if (!EMAIL_RE.test(email)) return bad(res, 'Format email tidak valid.');
  if (!validPassword(password)) return bad(res, 'Password minimal 6 karakter.');
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
    return bad(res, 'Email sudah terdaftar. Silakan login.', 409);
  }

  const hash = bcrypt.hashSync(password, 10);
  const info = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)').run(name, email, hash);
  const userId = Number(info.lastInsertRowid);
  if (process.env.SEED_DEMO_DATA !== 'false') seedDemoData(userId);

  issueSession(res, userId, Boolean(rememberMe));
  res.status(201).json({ state: buildState(userId) });
}));

router.post('/auth/login', authLimiter, wrap((req, res) => {
  const email = str(req.body.email, 160).toLowerCase();
  const { password, rememberMe } = req.body;
  const user = db.prepare('SELECT id, password_hash FROM users WHERE email = ?').get(email);

  // bandingkan hash selalu agar waktu respons tidak membocorkan keberadaan email
  const ok = bcrypt.compareSync(typeof password === 'string' ? password : '', user ? user.password_hash : DUMMY_HASH);
  if (!user || !ok) return bad(res, 'Email atau password salah.', 401);

  issueSession(res, user.id, Boolean(rememberMe));
  res.json({ state: buildState(user.id) });
}));

router.post('/auth/logout', wrap((req, res) => {
  clearSession(res);
  res.json({ ok: true });
}));

router.post('/auth/forgot-password', resetLimiter, wrap((req, res) => {
  const email = str(req.body.email, 160).toLowerCase();
  const user = db.prepare('SELECT id, password_hash FROM users WHERE email = ?').get(email);
  if (user) {
    const token = signResetToken(user);
    const base = process.env.APP_URL || `http://localhost:${process.env.PORT || 3000}`;
    // Belum ada layanan email: tautan dicetak di console server. Sambungkan SMTP di sini.
    console.log(`[reset password] ${email}: ${base}/login.html?mode=reset&token=${token}`);
  }
  res.json({ ok: true }); // respons sama, baik email terdaftar maupun tidak
}));

router.post('/auth/reset-password', resetLimiter, wrap((req, res) => {
  const { token, password } = req.body;
  if (!validPassword(password)) return bad(res, 'Password minimal 6 karakter.');
  const payload = typeof token === 'string' ? verifyResetToken(token) : null;
  const user = payload && db.prepare('SELECT id, password_hash FROM users WHERE id = ?').get(payload.sub);
  if (!user || user.password_hash.slice(-12) !== payload.fp) {
    return bad(res, 'Tautan reset tidak valid atau sudah kedaluwarsa.');
  }
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(bcrypt.hashSync(password, 10), user.id);
  res.json({ ok: true });
}));

router.post('/auth/change-password', requireAuth, authLimiter, wrap((req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (typeof currentPassword !== 'string' || !currentPassword) return bad(res, 'Masukkan password saat ini.');
  if (!validPassword(newPassword)) return bad(res, 'Password baru minimal 6 karakter.');
  const user = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.userId);
  if (!user || !bcrypt.compareSync(currentPassword, user.password_hash)) {
    return bad(res, 'Password saat ini salah.', 403);
  }
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(bcrypt.hashSync(newPassword, 10), req.userId);
  res.json({ ok: true });
}));

// ---------- profil ----------
router.put('/profile', requireAuth, wrap((req, res) => {
  const name = str(req.body.name, 80);
  const email = str(req.body.email, 160).toLowerCase();
  const phone = str(req.body.phone, 30);
  const address = str(req.body.address, 300);

  if (!name) return bad(res, 'Nama tidak boleh kosong.');
  if (!EMAIL_RE.test(email)) return bad(res, 'Format email tidak valid.');
  const taken = db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').get(email, req.userId);
  if (taken) return bad(res, 'Email sudah dipakai akun lain.', 409);

  db.prepare('UPDATE users SET name = ?, email = ?, phone = ?, address = ? WHERE id = ?')
    .run(name, email, phone, address, req.userId);
  res.json({ state: buildState(req.userId) });
}));

// ---------- booking ----------
router.post('/bookings', requireAuth, wrap((req, res) => {
  const b = req.body || {};
  const category = CATEGORIES.includes(b.category) ? b.category : null;
  const device = str(b.device, 120);
  if (!category) return bad(res, 'Kategori servis tidak valid.');
  if (!device) return bad(res, 'Nama perangkat wajib diisi.');

  const user = db.prepare('SELECT name, email, phone, address FROM users WHERE id = ?').get(req.userId);
  const today = formatDate();
  const wizard = b.source !== 'modal';
  const prefDate = str(b.date, 40) || today;
  const prefTime = str(b.time, 20) || '10:00 WIB';
  const method = str(b.method, 60) || 'Visit the repair center';
  const problem = str(b.description, 1000) || 'Inspect device and assess repair scope.';

  const customerName = str(b.fullName, 80) || user.name;
  const customerEmail = str(b.email, 160) || user.email;
  const customerPhone = str(b.phone, 30) || user.phone;
  const customerAddress = str(b.address, 300) || user.address;

  const status = wizard ? 'Order received' : 'Device inspection';
  const booked = wizard ? prefDate : today;

  const insertOrder = db.prepare(`INSERT INTO orders
    (user_id, code, device, category, booked, estimate, status, bucket, in_recent, booking_json)
    VALUES (?, ?, ?, ?, ?, 'Pending diagnosis', ?, 'sent', 1, ?)`);

  let code = null;
  const create = db.transaction(() => {
    for (let i = 0; i < 8 && !code; i++) {
      const candidate = `RV-${codeDatePart()}-${randomDigits()}`;
      const suffix = candidate.replace(/^RV-/, '');
      const record = {
        orderId: candidate,
        estimateNo: `EST-${suffix}`,
        invoiceNo: `INV-${suffix}`,
        bookingDate: `${prefDate} · ${prefTime}`,
        estimateDate: prefDate,
        invoiceDate: prefDate,
        repairMethod: method,
        status,
        customerName,
        customerEmail,
        customerPhone,
        customerAddress,
        device,
        service: category,
        estimateWorkDesc: problem,
        finalWorkDesc: `${category} completed and tested.`
      };
      try {
        insertOrder.run(req.userId, candidate, device, category, booked, status, JSON.stringify(record));
        code = candidate;
      } catch (e) {
        if (!db.isConstraint(e)) throw e; // kode bentrok: coba lagi
      }
    }
    if (!code) throw new Error('Gagal membuat kode pesanan.');
    if (wizard) {
      // sama seperti frontend: data kontak booking disimpan ke profil (email login tidak diubah)
      db.prepare('UPDATE users SET name = ?, phone = ?, address = ? WHERE id = ?')
        .run(customerName, customerPhone, customerAddress, req.userId);
    }
  });
  create();

  res.status(201).json({ order: { code }, state: buildState(req.userId) });
}));

// ---------- loyalty ----------
router.post('/rewards/redeem', requireAuth, wrap((req, res) => {
  const title = str(req.body.title, 80);
  const cost = REWARDS[title];
  if (!cost) return bad(res, 'Hadiah tidak ditemukan.');

  const redeem = db.transaction(() => {
    const upd = db.prepare('UPDATE users SET points = points - ? WHERE id = ? AND points >= ?').run(cost, req.userId, cost);
    if (upd.changes === 0) return false;
    for (let i = 0; i < 8; i++) {
      try {
        db.prepare('INSERT INTO vouchers (user_id, title, code, points_used, claimed_at) VALUES (?, ?, ?, ?, ?)')
          .run(req.userId, title, `RVR-${cost}-${randomDigits()}`, cost, formatDate());
        return true;
      } catch (e) {
        if (!db.isConstraint(e)) throw e; // kode bentrok: coba lagi
      }
    }
    throw new Error('Gagal membuat kode voucher.');
  });
  if (!redeem()) return bad(res, 'Poin loyalty Anda belum mencukupi.', 400);

  const state = buildState(req.userId);
  res.status(201).json({ voucher: state.redeemedVouchers[0], state });
}));

module.exports = router;
