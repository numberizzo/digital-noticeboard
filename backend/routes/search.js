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

    const results = [
      ...announcements.map(a => ({ type: 'Announcement', title: a.title, page: 'announcements', id: a.id })),
      ...schedules.map(s => ({ type: 'Schedule', title: s.title, page: 'schedules', id: s.id })),
      ...displays.map(d => ({ type: 'Display', title: d.name, page: 'displays', id: d.id }))
    ];
    res.json({ results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
