const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const COOKIE = 'revero_token';
const ADMIN_COOKIE = 'revero_admin';
const cookieName = (scope) => (scope === 'admin' ? ADMIN_COOKIE : COOKIE);
const isProd = process.env.NODE_ENV === 'production';

let SECRET = process.env.JWT_SECRET;
if (!SECRET) {
  if (isProd) {
    console.error('JWT_SECRET wajib diisi di production.');
    process.exit(1);
  }
  SECRET = crypto.randomBytes(48).toString('hex');
  console.warn('[peringatan] JWT_SECRET belum diisi: memakai kunci acak sementara (sesi login hilang saat server restart).');
}

function cookieOptions(remember) {
  const opts = {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    path: '/'
  };
  if (remember) opts.maxAge = 30 * 24 * 60 * 60 * 1000;
  return opts;
}

function issueSession(res, userId, remember, scope = 'user') {
  const expiresIn = scope === 'admin' ? '8h' : remember ? '30d' : '1d';
  const token = jwt.sign({ sub: userId, scope }, SECRET, { expiresIn });
  res.cookie(cookieName(scope), token, cookieOptions(scope !== 'admin' && remember));
}

function clearSession(res, scope = 'user') {
  res.clearCookie(cookieName(scope), { ...cookieOptions(false), maxAge: undefined });
}

function readUserId(req, scope = 'user') {
  const token = req.cookies && req.cookies[cookieName(scope)];
  if (!token) return null;
  try {
    const payload = jwt.verify(token, SECRET);
    if ((payload.scope || 'user') !== scope) return null;
    return typeof payload.sub === 'number' ? payload.sub : null;
  } catch {
    return null;
  }
}

function requireAuth(req, res, next) {
  const id = readUserId(req);
  if (!id) return res.status(401).json({ error: 'Silakan login terlebih dahulu.' });
  req.userId = id;
  next();
}

function signResetToken(user) {
  return jwt.sign({ sub: user.id, purpose: 'reset', fp: user.password_hash.slice(-12) }, SECRET, { expiresIn: '30m' });
}

function verifyResetToken(token) {
  try {
    const p = jwt.verify(token, SECRET);
    return p.purpose === 'reset' ? p : null;
  } catch {
    return null;
  }
}

module.exports = { issueSession, clearSession, readUserId, requireAuth, signResetToken, verifyResetToken };
