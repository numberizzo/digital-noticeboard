// backend/database/db.js  — AI-upgraded version
const sqlite3 = require('sqlite3').verbose();
const bcrypt  = require('bcryptjs');
const path    = require('path');
const fs      = require('fs');

const DB_DIR  = path.join(__dirname);
const DB_PATH = path.join(DB_DIR, 'eduboard.db');
if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

const sqlite = new sqlite3.Database(DB_PATH, (err) => {
  if (err) { console.error('❌ Failed to open database:', err.message); process.exit(1); }
  console.log('✅ Connected to SQLite database at', DB_PATH);
});
sqlite.run('PRAGMA journal_mode=WAL');
sqlite.run('PRAGMA foreign_keys=ON');

// ── Universal helpers (promise + callback) ────────────────────────────────────
const run = (sql, params, cb) => {
  if (typeof params === 'function') { cb = params; params = []; }
  if (!Array.isArray(params)) params = params ? [params] : [];
  if (typeof cb === 'function') { sqlite.run(sql, params, function(err){ cb.call(this,err); }); return; }
  return new Promise((resolve,reject) => {
    sqlite.run(sql, params, function(err){ if(err) reject(err); else resolve({lastID:this.lastID,changes:this.changes}); });
  });
};
const get = (sql, params, cb) => {
  if (typeof params === 'function') { cb = params; params = []; }
  if (!Array.isArray(params)) params = params ? [params] : [];
  if (typeof cb === 'function') { sqlite.get(sql, params, (err,row) => cb(err,row)); return; }
  return new Promise((resolve,reject) => {
    sqlite.get(sql, params, (err,row) => { if(err) reject(err); else resolve(row); });
  });
};
const all = (sql, params, cb) => {
  if (typeof params === 'function') { cb = params; params = []; }
  if (!Array.isArray(params)) params = params ? [params] : [];
  if (typeof cb === 'function') { sqlite.all(sql, params, (err,rows) => cb(err,rows)); return; }
  return new Promise((resolve,reject) => {
    sqlite.all(sql, params, (err,rows) => { if(err) reject(err); else resolve(rows); });
  });
};

// ── Create tables ─────────────────────────────────────────────────────────────
async function createTables() {
  await run(`CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    full_name TEXT DEFAULT '',
    avatar TEXT DEFAULT '',
    role TEXT DEFAULT 'admin',
    last_login DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await run(`CREATE TABLE IF NOT EXISTS announcements (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    title        TEXT NOT NULL,
    content      TEXT NOT NULL,
    category     TEXT DEFAULT 'general',
    priority     TEXT DEFAULT 'normal',
    image_path   TEXT,
    video_path   TEXT,
    images_json  TEXT,
    videos_json  TEXT,
    is_active    INTEGER DEFAULT 1,
    is_pinned    INTEGER DEFAULT 0,
    view_count   INTEGER DEFAULT 0,
    expires_at   DATETIME,
    scheduled_at DATETIME,
    -- ── AI columns ──
    ai_summary   TEXT,
    ai_category  TEXT,
    ai_tts_text  TEXT,
    ai_tts_lang  TEXT DEFAULT 'en-US',
    translation_sw TEXT,
    translation_en TEXT,
    ai_processed INTEGER DEFAULT 0,
    created_by   INTEGER REFERENCES admins(id),
    created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await run(`CREATE TABLE IF NOT EXISTS voice_clips (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    audio_path TEXT NOT NULL,
    file_size INTEGER DEFAULT 0,
    play_count INTEGER DEFAULT 0,
    is_played INTEGER DEFAULT 0,
    created_by INTEGER REFERENCES admins(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_played DATETIME
  )`);

  await run(`CREATE TABLE IF NOT EXISTS schedules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    message TEXT DEFAULT '',
    alert_time TEXT NOT NULL,
    repeat_days TEXT DEFAULT 'Everyday',
    color TEXT DEFAULT '#3b82f6',
    is_active INTEGER DEFAULT 1,
    created_by INTEGER REFERENCES admins(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
}

// ── Migrations (safe ADD COLUMN) ──────────────────────────────────────────────
async function runMigrations() {
  const migrations = [
    `ALTER TABLE announcements ADD COLUMN images_json TEXT`,
    `ALTER TABLE announcements ADD COLUMN videos_json TEXT`,
    `ALTER TABLE announcements ADD COLUMN view_count INTEGER DEFAULT 0`,
    `ALTER TABLE announcements ADD COLUMN scheduled_at DATETIME`,
    // AI columns
    `ALTER TABLE announcements ADD COLUMN ai_summary TEXT`,
    `ALTER TABLE announcements ADD COLUMN ai_category TEXT`,
    `ALTER TABLE announcements ADD COLUMN ai_tts_text TEXT`,
    `ALTER TABLE announcements ADD COLUMN ai_tts_lang TEXT DEFAULT 'en-US'`,
    `ALTER TABLE announcements ADD COLUMN translation_sw TEXT`,
    `ALTER TABLE announcements ADD COLUMN translation_en TEXT`,
    `ALTER TABLE announcements ADD COLUMN ai_processed INTEGER DEFAULT 0`,
  ];
  for (const sql of migrations) {
    try { await run(sql); } catch (e) {
      if (!e.message.includes('duplicate column name')) console.warn('⚠️ Migration:', e.message);
    }
  }
}

// ── Seed admin ────────────────────────────────────────────────────────────────
async function seedAdmin() {
  const username = process.env.ADMIN_USERNAME || 'admin';
  const password = process.env.ADMIN_PASSWORD || 'admin123';
  const hash     = await bcrypt.hash(password, 10);
  const existing = await get(`SELECT id FROM admins WHERE username = ?`, [username]);
  if (!existing) {
    await run(`INSERT INTO admins (username,password,full_name,role) VALUES (?,?,'Administrator','admin')`, [username,hash]);
    console.log(`✅ Admin created: ${username}`);
  } else {
    await run(`UPDATE admins SET password = ? WHERE username = ?`, [hash,username]);
    console.log(`🔑 Admin password reset`);
  }
}

async function initDatabase() {
  try {
    await createTables(); console.log('✅ Tables ready');
    await runMigrations(); console.log('✅ Migrations complete');
    await seedAdmin(); console.log('✅ Database initialized');
  } catch (err) { console.error('❌ Database init failed:', err); process.exit(1); }
}

module.exports = { run, get, all, sqlite, initDatabase };
