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
    const dir = path.join(__dirname, '..', 'uploads', 'audio');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 20 * 1024 * 1024 } });

router.get('/', async (req, res) => {
  try {
    const rows = await all('SELECT * FROM voice_recordings WHERE is_active = 1 ORDER BY created_at DESC');
    res.json({ clips: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const voiceUpload = upload.single('audio');

router.post('/', authenticate, (req, res, next) => {
  voiceUpload(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    next();
  });
}, async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No audio file uploaded' });
    const { title, scheduled_at } = req.body;
    const fileUrl = `/uploads/audio/${req.file.filename}`;
    const result = await run(
      'INSERT INTO voice_recordings (title, filename, file_url, author, created_by) VALUES (?, ?, ?, ?, ?)',
      [title || req.file.originalname, req.file.filename, fileUrl, req.admin.full_name || req.admin.username, req.admin.id]
    );
    logActivity('upload_voice', `Uploaded voice recording: ${title || req.file.originalname}`, 'mic', 'info', req.admin.full_name || req.admin.username, req.admin.id);
    const recording = await get('SELECT * FROM voice_recordings WHERE id = ?', [result.lastID]);
    res.json(recording);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/upload', authenticate, (req, res, next) => {
  voiceUpload(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    next();
  });
}, async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No audio file uploaded' });
    const { title } = req.body;
    const fileUrl = `/uploads/audio/${req.file.filename}`;
    const result = await run(
      'INSERT INTO voice_recordings (title, filename, file_url, author, created_by) VALUES (?, ?, ?, ?, ?)',
      [title || req.file.originalname, req.file.filename, fileUrl, req.admin.full_name || req.admin.username, req.admin.id]
    );
    logActivity('upload_voice', `Uploaded voice recording: ${title || req.file.originalname}`, 'mic', 'info', req.admin.full_name || req.admin.username, req.admin.id);
    const recording = await get('SELECT * FROM voice_recordings WHERE id = ?', [result.lastID]);
    res.json(recording);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/broadcast', authenticate, async (req, res) => {
  try {
    const recording = await get('SELECT * FROM voice_recordings WHERE id = ?', [req.params.id]);
    if (!recording) return res.status(404).json({ error: 'Recording not found' });
    await run('UPDATE voice_recordings SET plays = plays + 1 WHERE id = ?', [req.params.id]);
    const broadcast = req.app.get('broadcast');
    if (broadcast) broadcast({ type: 'voice_broadcast', data: recording });
    logActivity('broadcast_voice', `Broadcasted voice: ${recording.title}`, 'volume-up', 'warning', req.admin.full_name || req.admin.username, req.admin.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/tts', authenticate, async (req, res) => {
  try {
    const { text, lang, rate, pitch, volume, repeat } = req.body;
    if (!text) return res.status(400).json({ error: 'Text is required' });
    const broadcast = req.app.get('broadcast');
    if (broadcast) broadcast({ type: 'tts', data: { text, lang: lang || 'en', rate: rate || 1, pitch: pitch || 1, volume: volume || 1, repeat: repeat || 1 } });
    logActivity('broadcast_tts', `TTS broadcast: ${text.substring(0, 50)}`, 'volume-up', 'info', req.admin.full_name || req.admin.username, req.admin.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/emergency/dismiss', authenticate, async (req, res) => {
  try {
    const broadcast = req.app.get('broadcast');
    if (broadcast) broadcast({ type: 'emergency_dismiss' });
    logActivity('dismiss_emergency', 'Emergency alert dismissed', 'check-circle', 'success', req.admin.full_name || req.admin.username, req.admin.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/emergency', authenticate, async (req, res) => {
  try {
    const { message, severity, voice_alert, repeat } = req.body;
    if (!message) return res.status(400).json({ error: 'Message is required' });
    try { await run('INSERT INTO notifications (message, type, icon) VALUES (?, ?, ?)', [message, 'emergency', 'exclamation-triangle']); } catch(e) {}
    logActivity('trigger_emergency', `Emergency alert: ${message.substring(0, 50)}`, 'exclamation-triangle', 'danger', req.admin.full_name || req.admin.username, req.admin.id);
    const broadcast = req.app.get('broadcast');
    if (broadcast) broadcast({ type: 'emergency', data: { message, severity: severity || 'critical', voice_alert: voice_alert || false, repeat: repeat || 3 } });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', authenticate, async (req, res) => {
  try {
    const recording = await get('SELECT * FROM voice_recordings WHERE id = ?', [req.params.id]);
    if (recording && recording.filename) {
      const filePath = path.join(__dirname, '..', 'uploads', 'audio', recording.filename);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
    await run('DELETE FROM voice_recordings WHERE id = ?', [req.params.id]);
    logActivity('delete_voice', `Deleted voice recording: ${recording ? recording.title : 'Unknown'}`, 'trash', 'danger', req.admin.full_name || req.admin.username, req.admin.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
