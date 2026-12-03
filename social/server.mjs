import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { rateLimit } from 'express-rate-limit';

const digest = value => createHash('sha256').update(value).digest('hex');
const codePattern = /^[a-f0-9]{16}$/;
const invitationLifetime = 30 * 60 * 1000;

function worldAddress(value) {
  if (typeof value !== 'string' || value.length > 259) return false;
  const [host, port, extra] = value.split(':');
  const labels = host.split('.');
  return extra === undefined && labels.length >= 2 &&
    /^[a-z]{2,63}$/i.test(labels.at(-1)) && !['local', 'localhost', 'internal', 'test', 'example', 'invalid'].includes(labels.at(-1).toLowerCase()) &&
    labels.every(label => /^(?!-)[a-z\d-]{1,63}(?<!-)$/i.test(label)) &&
    (port === undefined || (/^[1-9]\d{0,4}$/.test(port) && Number(port) <= 65535));
}

export function createSocialApp({ db, secureCookies = true, trustProxy = false, dist }) {
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS players (
      code TEXT PRIMARY KEY, name TEXT NOT NULL, session TEXT UNIQUE NOT NULL
    );
    CREATE TABLE IF NOT EXISTS friendships (
      first TEXT NOT NULL REFERENCES players(code), second TEXT NOT NULL REFERENCES players(code),
      sender TEXT NOT NULL REFERENCES players(code), accepted INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (first, second)
    );
    CREATE TABLE IF NOT EXISTS blocks (
      owner TEXT NOT NULL REFERENCES players(code), target TEXT NOT NULL REFERENCES players(code),
      PRIMARY KEY (owner, target)
    );
    CREATE TABLE IF NOT EXISTS invitations (
      sender TEXT NOT NULL REFERENCES players(code), recipient TEXT NOT NULL REFERENCES players(code),
      label TEXT NOT NULL, address TEXT NOT NULL, expires INTEGER NOT NULL,
      PRIMARY KEY (sender, recipient)
    );
    CREATE INDEX IF NOT EXISTS invitations_recipient ON invitations(recipient, expires);
    CREATE INDEX IF NOT EXISTS friendships_second ON friendships(second);
  `);

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', trustProxy);

  const sessionCookie = secureCookies ? '__Host-amy-social' : 'amy-social-dev';
  const playerBySession = db.prepare('SELECT code, name FROM players WHERE session = ?');
  const playerByCode = db.prepare('SELECT code FROM players WHERE code = ?');
  const relationship = db.prepare('SELECT sender, accepted FROM friendships WHERE first = ? AND second = ?');

  app.use('/api/social', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use('/api/social', rateLimit({ windowMs: 60_000, limit: 180, legacyHeaders: false }));
  app.use('/api/social', (req, res, next) => {
    // Cross-origin websites cannot add this header without an approved CORS preflight.
    if (req.method !== 'GET' && req.get('X-AmyClient') !== 'social') return res.sendStatus(403);
    const token = (req.get('Cookie') || '').split(';').map(part => part.trim())
      .find(part => part.startsWith(`${sessionCookie}=`))?.slice(sessionCookie.length + 1);
    if (token && /^[a-f0-9]{64}$/.test(token)) req.player = playerBySession.get(digest(token));
    next();
  });
  app.use('/api/social', express.json({ limit: '2kb' }));

  app.post('/api/social/profile', rateLimit({ windowMs: 60 * 60_000, limit: 12, legacyHeaders: false, skip: req => !!req.player }), (req, res) => {
    if (req.player) return res.status(409).json({ message: 'Profil już istnieje.' });
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!/^[\p{L}\p{N}_ -]{3,24}$/u.test(name)) {
      return res.status(400).json({ message: 'Wpisz nazwę liczącą od 3 do 24 znaków.' });
    }

    const code = randomBytes(8).toString('hex');
    const token = randomBytes(32).toString('hex');
    db.prepare('INSERT INTO players VALUES (?, ?, ?)').run(code, name, digest(token));
    res.cookie(sessionCookie, token, { path: '/', httpOnly: true, secure: secureCookies, sameSite: 'strict', maxAge: 365 * 24 * 60 * 60_000 });
    return res.status(201).json({ code, name });
  });

  app.get('/api/social', (req, res) => {
    if (!req.player) return res.json({ profile: null, friends: [], invitations: [], blocked: [] });
    const { code } = req.player;
    const friends = db.prepare(`
      SELECT players.code, players.name,
        CASE WHEN f.accepted = 1 THEN 'friend' WHEN f.sender = ? THEN 'outgoing' ELSE 'incoming' END AS status
      FROM friendships f JOIN players ON players.code = CASE WHEN f.first = ? THEN f.second ELSE f.first END
      WHERE f.first = ? OR f.second = ? ORDER BY players.name, players.code
    `).all(code, code, code, code);
    const invitations = db.prepare(`
      SELECT i.sender, p.name, i.label, i.address, i.expires FROM invitations i
      JOIN players p ON p.code = i.sender
      WHERE i.recipient = ? AND i.expires > ? ORDER BY i.expires DESC
    `).all(code, Date.now());
    const blocked = db.prepare(`
      SELECT p.code, p.name FROM blocks b JOIN players p ON p.code = b.target WHERE b.owner = ?
    `).all(code);
    return res.json({ profile: req.player, friends, invitations, blocked });
  });

  app.post('/api/social/action', (req, res) => {
    if (!req.player) return res.status(401).json({ message: 'Utwórz profil znajomych.' });
    const { code } = req.player;
    const { action, target, address, label } = req.body ?? {};
    if (typeof target !== 'string' || !codePattern.test(target) || target === code || !playerByCode.get(target)) {
      return res.status(400).json({ message: 'Nieprawidłowy kod znajomego.' });
    }

    const pair = [code, target].sort();
    const existing = relationship.get(...pair);
    const now = Date.now();

    switch (action) {
      case 'request': {
        if (existing) return res.status(409).json({ message: 'Ta osoba jest już na Twojej liście.' });
        const blocked = db.prepare('SELECT 1 FROM blocks WHERE (owner = ? AND target = ?) OR (owner = ? AND target = ?)').get(code, target, target, code);
        if (blocked) return res.status(403).json({ message: 'Ta osoba nie może otrzymać prośby.' });
        const { total } = db.prepare('SELECT COUNT(*) AS total FROM friendships WHERE first = ? OR second = ?').get(code, code);
        const incoming = db.prepare('SELECT COUNT(*) AS total FROM friendships WHERE (first = ? OR second = ?) AND sender != ? AND accepted = 0').get(target, target, target);
        if (total >= 100 || incoming.total >= 100) return res.status(429).json({ message: 'Osiągnięto limit listy znajomych.' });
        db.prepare('INSERT INTO friendships (first, second, sender) VALUES (?, ?, ?)').run(...pair, code);
        break;
      }
      case 'accept':
        if (!existing || existing.accepted || existing.sender !== target) {
          return res.status(409).json({ message: 'Brak przychodzącej prośby od tej osoby.' });
        }
        db.prepare('UPDATE friendships SET accepted = 1 WHERE first = ? AND second = ?').run(...pair);
        break;
      case 'remove':
      case 'block':
        db.exec('BEGIN');
        try {
          if (action === 'block') {
            db.prepare('INSERT OR IGNORE INTO blocks VALUES (?, ?)').run(code, target);
          }
          db.prepare('DELETE FROM friendships WHERE first = ? AND second = ?').run(...pair);
          db.prepare('DELETE FROM invitations WHERE (sender = ? AND recipient = ?) OR (sender = ? AND recipient = ?)').run(code, target, target, code);
          db.exec('COMMIT');
        } catch (error) {
          db.exec('ROLLBACK');
          throw error;
        }
        break;
      case 'unblock':
        db.prepare('DELETE FROM blocks WHERE owner = ? AND target = ?').run(code, target);
        break;
      case 'invite':
        if (!existing?.accepted) return res.status(403).json({ message: 'Możesz zapraszać zaakceptowanych znajomych.' });
        if (!worldAddress(address) || typeof label !== 'string' || !label.trim() || label.trim().length > 48) {
          return res.status(400).json({ message: 'Wpisz nazwę świata i adres domenowy serwera Minecraft (opcjonalnie z portem).' });
        }
        db.prepare('DELETE FROM invitations WHERE expires <= ?').run(now);
        db.prepare('INSERT OR REPLACE INTO invitations VALUES (?, ?, ?, ?, ?)').run(code, target, label.trim(), address, now + invitationLifetime);
        break;
      case 'dismiss':
        db.prepare('DELETE FROM invitations WHERE sender = ? AND recipient = ?').run(target, code);
        break;
      default:
        return res.status(400).json({ message: 'Nieznana akcja.' });
    }
    return res.sendStatus(204);
  });

  app.use('/api/social', (_req, res) => res.sendStatus(404));
  if (dist) app.use(express.static(dist));
  app.use((error, _req, res, _next) => {
    const status = error.status === 400 || error.status === 413 ? error.status : 500;
    res.status(status).json({ message: status === 500 ? 'Usługa społecznościowa jest niedostępna.' : 'Nieprawidłowe dane żądania.' });
  });
  return app;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const data = resolve(process.env.AMY_SOCIAL_DATA || 'data/social.sqlite');
  mkdirSync(dirname(data), { recursive: true, mode: 0o700 });
  const trustProxy = Number(process.env.AMY_SOCIAL_PROXY_HOPS || 0);
  if (!Number.isSafeInteger(trustProxy) || trustProxy < 0) throw new Error('Invalid proxy hop count');
  const local = process.env.AMY_SOCIAL_LOCAL === '1';
  const app = createSocialApp({ db: new DatabaseSync(data), secureCookies: !local, trustProxy, dist: resolve('dist') });
  const port = Number(process.env.PORT || 3000);
  app.listen(port, local ? '127.0.0.1' : '0.0.0.0', () => console.log(`AmyClient Social listening on port ${port}`));
}
