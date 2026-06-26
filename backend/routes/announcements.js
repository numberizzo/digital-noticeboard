const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { run, get, all } = require('../database/db');
const { authenticate } = require('../middleware/auth');
const { logActivity } = require('./activity');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '..', 'uploads', 'images');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

router.get('/', async (req, res) => {
  try {
    const { category, status, priority, limit, offset } = req.query;
    let sql = 'SELECT * FROM announcements WHERE 1=1';
    const params = [];
    if (category) { sql += ' AND category = ?'; params.push(category); }
    if (status) { sql += ' AND status = ?'; params.push(status); }
    if (priority) { sql += ' AND priority = ?'; params.push(priority); }
    sql += ' ORDER BY created_at DESC';
    if (limit) { sql += ' LIMIT ?'; params.push(parseInt(limit)); }
    if (offset) { sql += ' OFFSET ?'; params.push(parseInt(offset)); }
    const rows = await all(sql, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/active', async (req, res) => {
  try {
    const now = new Date().toISOString();
    const rows = await all(
      `SELECT * FROM announcements WHERE status = 'active' AND (start_date IS NULL OR start_date <= ?) AND (end_date IS NULL OR end_date >= ?) ORDER BY priority DESC, created_at DESC`,
      [now, now]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const row = await get('SELECT * FROM announcements WHERE id = ?', [req.params.id]);
    if (!row) return res.status(404).json({ error: 'Not found' });
    await run('UPDATE announcements SET views = views + 1 WHERE id = ?', [req.params.id]);
    row.views = (row.views || 0) + 1;
    res.json(row);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authenticate, async (req, res) => {
  try {
    const { title, content, category, priority, status, image, video, target_audience, tags, additional_info, start_date, end_date } = req.body;
    const result = await run(
      'INSERT INTO announcements (title, content, category, priority, status, image, video, target_audience, tags, additional_info, start_date, end_date, created_by, author) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [title, content, category || 'General', priority || 'normal', status || 'active', image || '', video || '', target_audience || 'all', tags || '', additional_info || '', start_date || null, end_date || null, req.admin.id, req.admin.full_name || req.admin.username]
    );
    logActivity('create_notice', `Created notice: ${title}`, 'bullhorn', 'primary', req.admin.full_name || req.admin.username, req.admin.id);
    const announcement = await get('SELECT * FROM announcements WHERE id = ?', [result.lastID]);
    res.json(announcement);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', authenticate, async (req, res) => {
  try {
    const { title, content, category, priority, status, image, video, target_audience, tags, additional_info, start_date, end_date } = req.body;
    const fields = [];
    const values = [];
    if (title !== undefined) { fields.push('title = ?'); values.push(title); }
    if (content !== undefined) { fields.push('content = ?'); values.push(content); }
    if (category !== undefined) { fields.push('category = ?'); values.push(category); }
    if (priority !== undefined) { fields.push('priority = ?'); values.push(priority); }
    if (status !== undefined) { fields.push('status = ?'); values.push(status); }
    if (image !== undefined) { fields.push('image = ?'); values.push(image); }
    if (video !== undefined) { fields.push('video = ?'); values.push(video); }
    if (target_audience !== undefined) { fields.push('target_audience = ?'); values.push(target_audience); }
    if (tags !== undefined) { fields.push('tags = ?'); values.push(tags); }
    if (additional_info !== undefined) { fields.push('additional_info = ?'); values.push(additional_info); }
    if (start_date !== undefined) { fields.push('start_date = ?'); values.push(start_date); }
    if (end_date !== undefined) { fields.push('end_date = ?'); values.push(end_date); }
    fields.push('updated_at = datetime("now")');
    values.push(req.params.id);
    await run(`UPDATE announcements SET ${fields.join(', ')} WHERE id = ?`, values);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', authenticate, async (req, res) => {
  try {
    const ann = await get('SELECT title FROM announcements WHERE id = ?', [req.params.id]);
    await run('DELETE FROM announcements WHERE id = ?', [req.params.id]);
    logActivity('delete_notice', `Deleted notice: ${ann ? ann.title : 'Unknown'}`, 'trash', 'danger', req.admin.full_name || req.admin.username, req.admin.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/upload', authenticate, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  res.json({ url: `/uploads/images/${req.file.filename}` });
});

module.exports = router;
