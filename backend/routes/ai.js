const express = require('express');
const router = express.Router();
const { run, get, all } = require('../database/db');
const { authenticate } = require('../middleware/auth');

router.get('/settings', authenticate, async (req, res) => {
  try {
    const rows = await all('SELECT * FROM ai_settings');
    const settings = {};
    rows.forEach(r => { settings[r.key] = r.value; });
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/settings', authenticate, async (req, res) => {
  try {
    const updates = req.body;
    for (const [key, value] of Object.entries(updates)) {
      const existing = await get('SELECT key FROM ai_settings WHERE key = ?', [key]);
      if (existing) {
        await run('UPDATE ai_settings SET value = ? WHERE key = ?', [String(value), key]);
      } else {
        await run('INSERT INTO ai_settings (key, value) VALUES (?, ?)', [key, String(value)]);
      }
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
