const express = require('express');
const router = express.Router();
const { run, get, all } = require('../database/db');
const { authenticate } = require('../middleware/auth');

router.get('/', authenticate, async (req, res) => {
  try {
    const rows = await all('SELECT * FROM displays ORDER BY created_at DESC');
    res.json({ displays: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/active', async (req, res) => {
  try {
    const rows = await all('SELECT * FROM displays WHERE is_active = 1');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authenticate, async (req, res) => {
  try {
    const { name, location, orientation, resolution, group_name, ip_address } = req.body;
    const result = await run(
      'INSERT INTO displays (name, location, orientation, resolution, group_name, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
      [name || 'New Display', location || '', orientation || 'landscape', resolution || '1920x1080', group_name || 'Default', ip_address || '']
    );
    res.json({ success: true, id: result.lastID });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', authenticate, async (req, res) => {
  try {
    const { name, location, is_active, orientation, resolution, dark_mode, brightness, volume } = req.body;
    const fields = [];
    const values = [];
    if (name !== undefined) { fields.push('name = ?'); values.push(name); }
    if (location !== undefined) { fields.push('location = ?'); values.push(location); }
    if (is_active !== undefined) { fields.push('is_active = ?'); values.push(is_active); }
    if (orientation !== undefined) { fields.push('orientation = ?'); values.push(orientation); }
    if (resolution !== undefined) { fields.push('resolution = ?'); values.push(resolution); }
    if (dark_mode !== undefined) { fields.push('dark_mode = ?'); values.push(dark_mode); }
    if (brightness !== undefined) { fields.push('brightness = ?'); values.push(brightness); }
    if (volume !== undefined) { fields.push('volume = ?'); values.push(volume); }
    if (fields.length === 0) return res.status(400).json({ error: 'No fields to update' });
    values.push(req.params.id);
    await run(`UPDATE displays SET ${fields.join(', ')} WHERE id = ?`, values);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', authenticate, async (req, res) => {
  try {
    await run('DELETE FROM displays WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
