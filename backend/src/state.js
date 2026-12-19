// Membentuk objek "appState" persis seperti yang dipakai frontend (script.js).
const db = require('./db');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function jakartaParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: 'numeric', day: 'numeric'
  }).formatToParts(date);
  const get = (t) => Number(parts.find((p) => p.type === t).value);
  return { y: get('year'), m: get('month'), d: get('day') };
}

function formatDate(date = new Date()) {
  const { y, m, d } = jakartaParts(date);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

function codeDatePart(date = new Date()) {
  const { y, m, d } = jakartaParts(date);
  return String(y).slice(2) + String(m).padStart(2, '0') + String(d).padStart(2, '0');
}

function buildState(userId) {
  const user = db.prepare('SELECT name, email, phone, address, points FROM users WHERE id = ?').get(userId);
  if (!user) return null;

  const orders = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC').all(userId);
  const bucketItem = (o) => ({
    device: o.device,
    estimate: `${o.bucket === 'sent' ? 'Device inspection' : o.status} • ${o.code}`
  });

  const bookingsByOrderId = {};
  let lastBooking;
  for (const o of orders) {
    if (!o.booking_json) continue;
    const rec = JSON.parse(o.booking_json);
    rec.status = o.status;
    bookingsByOrderId[o.code] = rec;
    if (!lastBooking) lastBooking = rec;
  }

  const vouchers = db.prepare('SELECT title, code, points_used, claimed_at FROM vouchers WHERE user_id = ? ORDER BY id DESC').all(userId);

  const state = {
    isLoggedIn: true,
    user: { name: user.name, email: user.email, address: user.address, phone: user.phone, points: user.points },
    recentOrders: orders.filter((o) => o.in_recent).map((o) => ({
      device: o.device, code: o.code, category: o.category,
      booked: o.booked, estimate: o.estimate, status: o.status
    })),
    orders: {
      sent: orders.filter((o) => o.bucket === 'sent').map(bucketItem),
      process: orders.filter((o) => o.bucket === 'process').map(bucketItem),
      arrived: orders.filter((o) => o.bucket === 'arrived').map(bucketItem)
    },
    redeemedVouchers: vouchers.map((v) => ({
      title: v.title, code: v.code, pointsUsed: v.points_used, claimedAt: v.claimed_at
    })),
    bookingsByOrderId
  };
  if (lastBooking) state.lastBooking = lastBooking;
  return state;
}

// Data contoh agar tampilan akun baru sama dengan prototipe frontend.
function seedDemoData(userId) {
  const insert = db.prepare(`INSERT INTO orders
    (user_id, code, device, category, booked, estimate, status, bucket, in_recent)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const demo = [
    ['RV-260328-0991', 'Samsung A32', 'Phone Service', '28 Mar 2026', 'See final invoice', 'Completed', 'arrived', 0],
    ['RV-260403-0990', 'Samsung A07', 'Phone Service', '3 Apr 2026', 'See final invoice', 'Completed', null, 1],
    ['RV-260408-1021', 'TLC N13', 'TV Service', '8 Apr 2026', 'Pending diagnosis', 'In progress', 'process', 1],
    ['RV-260409-1036', 'MacBook Pro M3', 'Computer Service', '9 Apr 2026', 'Pending diagnosis', 'In progress', 'process', 1],
    ['RV-260410-1042', 'iPhone 17 Pro', 'Phone Service', '10 Apr 2026', 'Pending diagnosis', 'Device inspection', 'process', 1]
  ];
  db.transaction(() => {
    for (const row of demo) insert.run(userId, ...row);
    db.prepare('UPDATE users SET points = 1886 WHERE id = ?').run(userId);
  })();
}

module.exports = { buildState, seedDemoData, formatDate, codeDatePart };
