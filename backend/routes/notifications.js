const express = require('express');
const router = express.Router();
const { run, get, all } = require('../database/db');
const { authenticate } = require('../middleware/auth');

router.get('/', authenticate, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    const rows = await all('SELECT * FROM notifications ORDER BY created_at DESC LIMIT ?', [limit]);
    res.json({ notifications: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/unread', authenticate, async (req, res) => {
  try {
    const rows = await all('SELECT * FROM notifications WHERE is_read = 0 ORDER BY created_at DESC LIMIT 10');
    const count = rows.length;
    res.json({ notifications: rows, count });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/read', authenticate, async (req, res) => {
  try {
    await run('UPDATE notifications SET is_read = 1 WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/read-all', authenticate, async (req, res) => {
  try {
    await run('UPDATE notifications SET is_read = 1');
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
