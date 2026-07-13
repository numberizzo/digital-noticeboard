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
    res.json({ announcements: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/all', async (req, res) => {
  try {
    const rows = await all('SELECT * FROM announcements ORDER BY created_at DESC');
    res.json({ announcements: rows });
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

const uploadFields = upload.fields([
  { name: 'images', maxCount: 10 },
  { name: 'videos', maxCount: 5 }
]);

router.post('/', authenticate, (req, res, next) => {
  uploadFields(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    next();
  });
}, async (req, res) => {
  try {
    const { title, content, category, priority, is_pinned, expires_at } = req.body;
    const imageFiles = req.files?.['images'] || [];
    const videoFiles = req.files?.['videos'] || [];

    const imageUrls = imageFiles.map(f => '/uploads/images/' + f.filename);
    const videoUrls = videoFiles.map(f => '/uploads/images/' + f.filename);
    const imagesJson = JSON.stringify(imageUrls);
    const videosJson = JSON.stringify(videoUrls);
    const firstImage = imageUrls[0] || '';
    const firstVideo = videoUrls[0] || '';

    const result = await run(
      'INSERT INTO announcements (title, content, category, priority, status, image, video, images_json, videos_json, is_pinned, start_date, end_date, created_by, author) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [title, content, category || 'general', priority || 'normal', 'active', firstImage, firstVideo, imagesJson, videosJson, is_pinned === '1' ? 1 : 0, null, expires_at || null, req.admin.id, req.admin.full_name || req.admin.username]
    );
    logActivity('create_notice', `Created notice: ${title}`, 'bullhorn', 'primary', req.admin.full_name || req.admin.username, req.admin.id);
    const announcement = await get('SELECT * FROM announcements WHERE id = ?', [result.lastID]);
    const broadcast = req.app.get('broadcast');
    if (broadcast) broadcast({ type: 'NEW_ANNOUNCEMENT', data: announcement });
    res.json(announcement);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', authenticate, (req, res, next) => {
  if (req.headers['content-type']?.includes('multipart/form-data')) {
    uploadFields(req, res, (err) => {
      if (err) return res.status(400).json({ error: err.message });
      next();
    });
  } else {
    next();
  }
}, async (req, res) => {
  try {
    const { title, content, category, priority, status, is_active, is_pinned, target_audience, tags, additional_info, start_date, end_date, kept_images, kept_videos } = req.body;
    const fields = [];
    const values = [];
    if (title !== undefined) { fields.push('title = ?'); values.push(title); }
    if (content !== undefined) { fields.push('content = ?'); values.push(content); }
    if (category !== undefined) { fields.push('category = ?'); values.push(category); }
    if (priority !== undefined) { fields.push('priority = ?'); values.push(priority); }
    if (status !== undefined) { fields.push('status = ?'); values.push(status); }
    if (is_active !== undefined) { fields.push('status = ?'); values.push(is_active ? 'active' : 'inactive'); }
    if (is_pinned !== undefined) { fields.push('is_pinned = ?'); values.push(is_pinned === '1' ? 1 : 0); }
    if (target_audience !== undefined) { fields.push('target_audience = ?'); values.push(target_audience); }
    if (tags !== undefined) { fields.push('tags = ?'); values.push(tags); }
    if (additional_info !== undefined) { fields.push('additional_info = ?'); values.push(additional_info); }
    if (start_date !== undefined) { fields.push('start_date = ?'); values.push(start_date); }
    if (end_date !== undefined) { fields.push('end_date = ?'); values.push(end_date); }

    // Handle media edit — combine kept + new uploads
    const imageFiles = req.files?.['images'] || [];
    const newImageUrls = imageFiles.map(f => '/uploads/images/' + f.filename);
    let keptImageUrls = [];
    if (kept_images) { try { keptImageUrls = JSON.parse(kept_images); } catch(e) {} }
    const allImageUrls = [...keptImageUrls, ...newImageUrls];
    if (allImageUrls.length) {
      fields.push('images_json = ?');
      values.push(JSON.stringify(allImageUrls));
      fields.push('image = ?');
      values.push(allImageUrls[0]);
    }

    const videoFiles = req.files?.['videos'] || [];
    const newVideoUrls = videoFiles.map(f => '/uploads/images/' + f.filename);
    let keptVideoUrls = [];
    if (kept_videos) { try { keptVideoUrls = JSON.parse(kept_videos); } catch(e) {} }
    const allVideoUrls = [...keptVideoUrls, ...newVideoUrls];
    if (allVideoUrls.length) {
      fields.push('videos_json = ?');
      values.push(JSON.stringify(allVideoUrls));
      fields.push('video = ?');
      values.push(allVideoUrls[0]);
    }

    if (fields.length === 0) return res.status(400).json({ error: 'No fields to update' });
    fields.push("updated_at = datetime('now')");
    values.push(req.params.id);
    await run(`UPDATE announcements SET ${fields.join(', ')} WHERE id = ?`, values);
    const broadcast = req.app.get('broadcast');
    if (broadcast) broadcast({ type: 'UPDATE_ANNOUNCEMENT', data: { id: req.params.id } });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', authenticate, async (req, res) => {
  try {
    const ann = await get('SELECT title FROM announcements WHERE id = ?', [req.params.id]);
    if (!ann) return res.status(404).json({ error: 'Announcement not found' });
    await run('DELETE FROM announcements WHERE id = ?', [req.params.id]);
    const broadcast = req.app.get('broadcast');
    if (broadcast) broadcast({ type: 'DELETE_ANNOUNCEMENT', data: { id: req.params.id } });
    logActivity('delete_notice', `Deleted notice: ${ann.title}`, 'trash', 'danger', req.admin.full_name || req.admin.username, req.admin.id);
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
