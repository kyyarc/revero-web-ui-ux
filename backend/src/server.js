require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const routes = require('./routes');
const adminRoutes = require('./admin');
const { ensureAdmin, seedServices } = require('./seed');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const ROOT = path.join(__dirname, '..', '..'); // folder frontend (induk dari backend/)

if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);

// CSP dimatikan karena frontend memakai onclick inline, Google Fonts, dan gambar Unsplash
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.disable('x-powered-by');

if (process.env.CORS_ORIGIN) {
  const origins = process.env.CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean);
  app.use('/api', cors({ origin: origins, credentials: true }));
}

app.use(express.json({ limit: '50kb' }));
app.use(cookieParser());

// Hanya JSON untuk request yang mengubah data (pertahanan tambahan terhadap CSRF)
app.use('/api', (req, res, next) => {
  const hasBody = Number(req.headers['content-length']) > 0 || Boolean(req.headers['transfer-encoding']);
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && hasBody && !req.is('application/json')) {
    return res.status(415).json({ error: 'Content-Type harus application/json.' });
  }
  res.set('Cache-Control', 'no-store');
  next();
});

app.use('/api/admin', adminRoutes);
app.use('/api', routes);
app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint tidak ditemukan.' }));

// Sajikan frontend, tetapi jangan bocorkan kode/data backend atau repo
app.use((req, res, next) => {
  if (/^\/(backend|node_modules|\.git)(\/|$)/i.test(decodeURIComponent(req.path))) return res.status(404).end();
  next();
});
app.use(express.static(ROOT, { dotfiles: 'ignore', index: 'index.html' }));

app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON tidak valid.' });
  console.error(err);
  res.status(500).json({ error: 'Terjadi kesalahan pada server.' });
});

ensureAdmin();
seedServices();

app.listen(PORT, () => {
  console.log(`REVERO berjalan di http://localhost:${PORT}`);
});
