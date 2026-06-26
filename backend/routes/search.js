const express = require('express');
const router = express.Router();
const { all } = require('../database/db');
const { authenticate } = require('../middleware/auth');

router.get('/', authenticate, async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q || q.length < 2) return res.json({ announcements: [], schedules: [], displays: [] });

    const pattern = `%${q}%`;

    const announcements = await all(
      'SELECT id, title, content, status, created_at FROM announcements WHERE title LIKE ? OR content LIKE ? ORDER BY created_at DESC LIMIT 10',
      [pattern, pattern]
    );

    const schedules = await all(
      'SELECT id, title, time, is_active FROM schedules WHERE title LIKE ? OR description LIKE ? ORDER BY created_at DESC LIMIT 10',
      [pattern, pattern]
    );

    const displays = await all(
      'SELECT id, name, location, status FROM displays WHERE name LIKE ? OR location LIKE ? ORDER BY created_at DESC LIMIT 10',
      [pattern, pattern]
    );

    res.json({ announcements, schedules, displays });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
