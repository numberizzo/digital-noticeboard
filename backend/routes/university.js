const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { run, get, all } = require('../database/db');
const { authenticate, isSuperAdmin } = require('../middleware/auth');

const broadcast = (() => {
  let fn;
  return {
    set: (f) => fn = f,
    send: (m) => fn && fn(m)
  };
})();

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '..', 'uploads', 'branding');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

router.get('/', authenticate, async (req, res) => {
  try {
    const rows = await all('SELECT * FROM university_settings');
    const settings = {};
    rows.forEach(r => { settings[r.key] = r.value; });
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/public', async (req, res) => {
  try {
    const rows = await all('SELECT * FROM university_settings');
    const settings = {};
    const allowed = ['university_name', 'university_motto', 'university_logo', 'primary_color', 'secondary_color', 'accent_color', 'bg_color', 'favicon', 'dark_mode', 'slide_duration', 'weather_city', 'show_weather', 'show_qr', 'tv_mode'];
    rows.forEach(r => {
      if (allowed.includes(r.key)) settings[r.key] = r.value;
    });
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/', authenticate, async (req, res) => {
  try {
    const updates = req.body;
    const allowed = ['university_name', 'university_motto', 'university_logo', 'university_address', 'primary_color', 'secondary_color', 'accent_color', 'favicon', 'email', 'phone', 'website', 'timezone', 'language', 'date_format', 'time_format', 'week_start', 'academic_year', 'semester', 'contact_info', 'bg_color', 'slide_duration', 'weather_city', 'dark_mode', 'tv_mode', 'show_weather', 'show_qr'];

    for (const [key, value] of Object.entries(updates)) {
      if (!allowed.includes(key)) continue;
      const existing = await get('SELECT key FROM university_settings WHERE key = ?', [key]);
      if (existing) {
        await run('UPDATE university_settings SET value = ? WHERE key = ?', [String(value), key]);
      } else {
        await run('INSERT INTO university_settings (key, value) VALUES (?, ?)', [key, String(value)]);
      }
    }

    broadcast.send({ type: 'UNIVERSITY_UPDATE', data: updates });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/upload', authenticate, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  res.json({ url: `/uploads/branding/${req.file.filename}` });
});

router.post('/set-logo', authenticate, async (req, res) => {
  try {
    const { url } = req.body;
    const existing = await get('SELECT key FROM university_settings WHERE key = ?', ['university_logo']);
    if (existing) {
      await run('UPDATE university_settings SET value = ? WHERE key = ?', [url, 'university_logo']);
    } else {
      await run('INSERT INTO university_settings (key, value) VALUES (?, ?)', ['university_logo', url]);
    }
    broadcast.send({ type: 'UNIVERSITY_UPDATE', data: { university_logo: url } });
    res.json({ success: true, url });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/set-favicon', authenticate, async (req, res) => {
  try {
    const { url } = req.body;
    const existing = await get('SELECT key FROM university_settings WHERE key = ?', ['favicon']);
    if (existing) {
      await run('UPDATE university_settings SET value = ? WHERE key = ?', [url, 'favicon']);
    } else {
      await run('INSERT INTO university_settings (key, value) VALUES (?, ?)', ['favicon', url]);
    }
    broadcast.send({ type: 'UNIVERSITY_UPDATE', data: { favicon: url } });
    res.json({ success: true, url });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
module.exports.setBroadcast = broadcast.set;
