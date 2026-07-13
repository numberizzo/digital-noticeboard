const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'eduboard.db');
let db;

function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
  }
  return db;
}

function initDatabase() {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      full_name TEXT DEFAULT '',
      email TEXT DEFAULT '',
      avatar TEXT DEFAULT '',
      role TEXT DEFAULT 'admin',
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now')),
      last_login TEXT
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      category TEXT DEFAULT 'General',
      priority TEXT DEFAULT 'normal',
      status TEXT DEFAULT 'active',
      author TEXT DEFAULT '',
      image TEXT DEFAULT '',
      video TEXT DEFAULT '',
      voice_url TEXT DEFAULT '',
      views INTEGER DEFAULT 0,
      target_audience TEXT DEFAULT 'all',
      tags TEXT DEFAULT '',
      additional_info TEXT DEFAULT '',
      start_date TEXT,
      end_date TEXT,
      created_by INTEGER REFERENCES users(id),
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS voice_recordings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      filename TEXT,
      file_url TEXT,
      duration REAL DEFAULT 0,
      author TEXT DEFAULT '',
      is_active INTEGER DEFAULT 1,
      plays INTEGER DEFAULT 0,
      created_by INTEGER REFERENCES users(id),
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      time TEXT NOT NULL,
      alert_time TEXT,
      date TEXT,
      end_date TEXT,
      repeat_days TEXT DEFAULT 'Everyday',
      is_active INTEGER DEFAULT 1,
      description TEXT DEFAULT '',
      created_by INTEGER REFERENCES users(id),
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS displays (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      location TEXT DEFAULT '',
      status TEXT DEFAULT 'online',
      last_seen TEXT,
      orientation TEXT DEFAULT 'landscape',
      resolution TEXT DEFAULT '1920x1080',
      is_active INTEGER DEFAULT 1,
      dark_mode INTEGER DEFAULT 0,
      brightness INTEGER DEFAULT 100,
      volume INTEGER DEFAULT 50,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS university_settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      message TEXT NOT NULL,
      type TEXT DEFAULT 'info',
      icon TEXT DEFAULT 'bell',
      link TEXT DEFAULT '',
      is_read INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS activity_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      description TEXT NOT NULL,
      icon TEXT DEFAULT 'info-circle',
      color TEXT DEFAULT 'primary',
      admin_name TEXT DEFAULT '',
      admin_id INTEGER,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );
  `);

  const adminExists = db.prepare('SELECT id FROM users WHERE username = ?').get('admin');
  if (!adminExists) {
    const hash = bcrypt.hashSync('admin123', 10);
    db.prepare('INSERT INTO users (username, password, full_name, role) VALUES (?, ?, ?, ?)')
      .run('admin', hash, 'Super Admin', 'super_admin');
    console.log('👤  Default admin user created (admin / admin123)');
  }

  const displayExists = db.prepare('SELECT id FROM displays WHERE name = ?').get('Main Hall Display');
  if (!displayExists) {
    db.prepare('INSERT INTO displays (name, location, is_active) VALUES (?, ?, ?)')
      .run('Main Hall Display', 'Main Hall', 1);
    console.log('🖥️  Default display created');
  }

  // ── Seed demo data if database is empty ─────────────────────────────────────
  const annCount = db.prepare('SELECT COUNT(*) as cnt FROM announcements').get().cnt;
  if (annCount === 0) {
    const adminUser = db.prepare('SELECT id FROM users WHERE username = ?').get('admin');
    const adminId = adminUser ? adminUser.id : 1;

    const demoAnnouncements = [
      { title: 'Welcome to EduBoard', content: 'Welcome to the digital notice board system! This platform helps keep everyone informed with real-time announcements, schedules, and alerts.', category: 'General', priority: 'high', status: 'active', is_pinned: 1 },
      { title: 'Mid-Semester Break Schedule', content: 'The mid-semester break will begin next Monday. Classes will resume the following Wednesday. Please check the schedule for exact dates.', category: 'Academic', priority: 'normal', status: 'active', is_pinned: 0 },
      { title: 'Campus Safety Notice', content: 'All students and staff are reminded to carry their ID badges at all times. Visitors must register at the main reception.', category: 'Safety', priority: 'high', status: 'active', is_pinned: 0 },
      { title: 'Annual Science Fair', content: 'The Annual Science Fair will be held in the Main Hall on the last Friday of this month. All departments are encouraged to participate.', category: 'Events', priority: 'normal', status: 'active', is_pinned: 0 },
      { title: 'Library Hours Extended', content: 'The university library will remain open until 10 PM during the examination period. Weekend hours: 9 AM - 6 PM.', category: 'Academic', priority: 'normal', status: 'active', is_pinned: 0 },
    ];

    const insertAnn = db.prepare(
      'INSERT INTO announcements (title, content, category, priority, status, is_pinned, created_by, author) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const a of demoAnnouncements) {
      insertAnn.run(a.title, a.content, a.category, a.priority, a.status, a.is_pinned, adminId, 'System');
    }
    console.log(`📢  Seeded ${demoAnnouncements.length} demo announcements`);
  }

  const schedCount = db.prepare('SELECT COUNT(*) as cnt FROM schedules').get().cnt;
  if (schedCount === 0) {
    const adminUser = db.prepare('SELECT id FROM users WHERE username = ?').get('admin');
    const adminId = adminUser ? adminUser.id : 1;

    const demoSchedules = [
      { title: 'Morning Bell', time: '08:00', alert_time: '08:00', repeat_days: 'Weekdays', color: '#3b82f6', description: 'Start of classes' },
      { title: 'Break Time', time: '10:30', alert_time: '10:30', repeat_days: 'Weekdays', color: '#22c55e', description: 'Morning break' },
      { title: 'Lunch Break', time: '12:30', alert_time: '12:30', repeat_days: 'Weekdays', color: '#f59e0b', description: 'Lunch hour' },
      { title: 'Afternoon Bell', time: '14:00', alert_time: '14:00', repeat_days: 'Weekdays', color: '#8b5cf6', description: 'Afternoon session begins' },
      { title: 'End of Day', time: '16:00', alert_time: '16:00', repeat_days: 'Weekdays', color: '#ef4444', description: 'End of classes' },
    ];

    const insertSched = db.prepare(
      'INSERT INTO schedules (title, time, alert_time, repeat_days, color, description, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    for (const s of demoSchedules) {
      insertSched.run(s.title, s.time, s.alert_time, s.repeat_days, s.color, s.description, adminId);
    }
    console.log(`🔔  Seeded ${demoSchedules.length} demo schedules`);
  }

  const cols = db.prepare("PRAGMA table_info('users')").all().map(c => c.name);
  if (!cols.includes('phone')) db.exec("ALTER TABLE users ADD COLUMN phone TEXT DEFAULT ''");
  if (!cols.includes('bio')) db.exec("ALTER TABLE users ADD COLUMN bio TEXT DEFAULT ''");
  if (!cols.includes('gender')) db.exec("ALTER TABLE users ADD COLUMN gender TEXT DEFAULT ''");
  if (!cols.includes('department')) db.exec("ALTER TABLE users ADD COLUMN department TEXT DEFAULT ''");
  if (!cols.includes('position')) db.exec("ALTER TABLE users ADD COLUMN position TEXT DEFAULT ''");
  if (!cols.includes('notifications_enabled')) db.exec("ALTER TABLE users ADD COLUMN notifications_enabled INTEGER DEFAULT 1");

  const dispCols = db.prepare("PRAGMA table_info('displays')").all().map(c => c.name);
  if (!dispCols.includes('group_name')) db.exec("ALTER TABLE displays ADD COLUMN group_name TEXT DEFAULT 'Default'");
  if (!dispCols.includes('ip_address')) db.exec("ALTER TABLE displays ADD COLUMN ip_address TEXT DEFAULT ''");
  if (!dispCols.includes('orientation')) db.exec("ALTER TABLE displays ADD COLUMN orientation TEXT DEFAULT 'landscape'");
  if (!dispCols.includes('resolution')) db.exec("ALTER TABLE displays ADD COLUMN resolution TEXT DEFAULT '1920x1080'");
  if (!dispCols.includes('dark_mode')) db.exec("ALTER TABLE displays ADD COLUMN dark_mode INTEGER DEFAULT 0");
  if (!dispCols.includes('brightness')) db.exec("ALTER TABLE displays ADD COLUMN brightness INTEGER DEFAULT 100");
  if (!dispCols.includes('volume')) db.exec("ALTER TABLE displays ADD COLUMN volume INTEGER DEFAULT 50");
  if (!dispCols.includes('status')) db.exec("ALTER TABLE displays ADD COLUMN status TEXT DEFAULT 'online'");
  if (!dispCols.includes('last_seen')) db.exec("ALTER TABLE displays ADD COLUMN last_seen TEXT");

  // Force-add missing announcements columns (ignore "duplicate column" errors)
  const addCol = (colDef) => { try { db.exec(`ALTER TABLE announcements ADD COLUMN ${colDef}`); } catch(e) { /* column may already exist */ } };
  addCol("author TEXT DEFAULT ''");
  addCol("status TEXT DEFAULT 'active'");
  addCol("image TEXT DEFAULT ''");
  addCol("video TEXT DEFAULT ''");
  addCol("voice_url TEXT DEFAULT ''");
  addCol("target_audience TEXT DEFAULT 'all'");
  addCol("tags TEXT DEFAULT ''");
  addCol("additional_info TEXT DEFAULT ''");
  addCol("start_date TEXT");
  addCol("end_date TEXT");
  addCol("updated_at TEXT DEFAULT (datetime('now'))");
  addCol("images_json TEXT DEFAULT '[]'");
  addCol("is_pinned INTEGER DEFAULT 0");
  addCol("videos_json TEXT DEFAULT '[]'");
  addCol("translation_sw TEXT DEFAULT ''");
  addCol("ai_category TEXT DEFAULT ''");

  // Force-add missing voice_recordings columns
  const addVoiceCol = (colDef) => { try { db.exec(`ALTER TABLE voice_recordings ADD COLUMN ${colDef}`); } catch(e) {} };
  addVoiceCol("scheduled_at TEXT");

  // Force-add missing schedules columns
  const addSchedCol = (colDef) => { try { db.exec(`ALTER TABLE schedules ADD COLUMN ${colDef}`); } catch(e) {} };
  addSchedCol("color TEXT DEFAULT '#3b82f6'");
  addSchedCol("message TEXT DEFAULT ''");
  addSchedCol("time TEXT");
  addSchedCol("description TEXT DEFAULT ''");
  addSchedCol("date TEXT");
  addSchedCol("end_date TEXT");

  // Force-add missing activity_log columns
  const addActCol = (colDef) => { try { db.exec(`ALTER TABLE activity_log ADD COLUMN ${colDef}`); } catch(e) {} };
  addActCol("color TEXT DEFAULT 'primary'");

  // Force-add missing notifications columns
  const addNotifCol = (colDef) => { try { db.exec(`ALTER TABLE notifications ADD COLUMN ${colDef}`); } catch(e) {} };
  addNotifCol("link TEXT DEFAULT ''");
  addNotifCol("title TEXT DEFAULT ''");

  console.log('✅ Database initialized');
  return Promise.resolve();
}

function run(sql, params = []) {
  try {
    const d = getDb();
    const stmt = d.prepare(sql);
    const result = stmt.run(...params);
    return Promise.resolve({ lastID: result.lastInsertRowid, changes: result.changes });
  } catch (e) {
    return Promise.reject(e);
  }
}

function get(sql, params = []) {
  try {
    const d = getDb();
    const stmt = d.prepare(sql);
    return Promise.resolve(stmt.get(...params));
  } catch (e) {
    return Promise.reject(e);
  }
}

function all(sql, params = []) {
  try {
    const d = getDb();
    const stmt = d.prepare(sql);
    return Promise.resolve(stmt.all(...params));
  } catch (e) {
    return Promise.reject(e);
  }
}

module.exports = { initDatabase, run, get, all, getDb };
