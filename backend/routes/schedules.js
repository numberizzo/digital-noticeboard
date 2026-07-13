const express = require('express');
const router = express.Router();
const { run, get, all } = require('../database/db');
const { authenticate } = require('../middleware/auth');
const { logActivity } = require('./activity');

function addSchedAliases(row) {
  if (!row) return row;
  row.message = row.description;
  row.alert_time = row.time;
  return row;
}

router.get('/', async (req, res) => {
  try {
    const rows = await all('SELECT * FROM schedules ORDER BY time ASC');
    res.json({ schedules: rows.map(addSchedAliases) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/all', async (req, res) => {
  try {
    const rows = await all('SELECT * FROM schedules ORDER BY time ASC');
    res.json({ schedules: rows.map(addSchedAliases) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/active', async (req, res) => {
  try {
    const rows = await all('SELECT * FROM schedules WHERE is_active = 1 ORDER BY time ASC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authenticate, async (req, res) => {
  try {
    // Map frontend field names to backend
    const { title, message, alert_time, repeat_days, color, time, date, end_date, description } = req.body;
    const finalTime = time || alert_time;
    const finalDesc = description || message || '';
    const result = await run(
      'INSERT INTO schedules (title, time, alert_time, date, end_date, repeat_days, description, color, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [title, finalTime, finalTime, date || null, end_date || null, repeat_days || 'Everyday', finalDesc, color || '#3b82f6', req.admin.id]
    );
    logActivity('create_schedule', `Created schedule: ${title} at ${finalTime}`, 'clock', 'info', req.admin.full_name || req.admin.username, req.admin.id);
    const schedule = await get('SELECT * FROM schedules WHERE id = ?', [result.lastID]);
    // Add frontend-friendly aliases
    if (schedule) { schedule.message = schedule.description; schedule.alert_time = schedule.time; }
    try { const b = req.app.get('broadcast'); if (b) b({ type: 'NEW_SCHEDULE', data: schedule }); } catch(e) {}
    res.json(schedule);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', authenticate, async (req, res) => {
  try {
    const { title, time, alert_time, date, end_date, repeat_days, is_active, description } = req.body;
    const fields = [];
    const values = [];
    if (title !== undefined) { fields.push('title = ?'); values.push(title); }
    if (time !== undefined) { fields.push('time = ?'); values.push(time); }
    if (alert_time !== undefined) { fields.push('alert_time = ?'); values.push(alert_time); }
    if (date !== undefined) { fields.push('date = ?'); values.push(date); }
    if (end_date !== undefined) { fields.push('end_date = ?'); values.push(end_date); }
    if (repeat_days !== undefined) { fields.push('repeat_days = ?'); values.push(repeat_days); }
    if (is_active !== undefined) { fields.push('is_active = ?'); values.push(is_active); }
    if (description !== undefined) { fields.push('description = ?'); values.push(description); }
    if (fields.length === 0) return res.status(400).json({ error: 'No fields to update' });
    values.push(req.params.id);
    await run(`UPDATE schedules SET ${fields.join(', ')} WHERE id = ?`, values);
    try { const b = req.app.get('broadcast'); if (b) b({ type: 'UPDATE_SCHEDULE', data: await get('SELECT * FROM schedules WHERE id = ?', [req.params.id]) }); } catch(e) {}
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', authenticate, async (req, res) => {
  try {
    await run('DELETE FROM schedules WHERE id = ?', [req.params.id]);
    try { const b = req.app.get('broadcast'); if (b) b({ type: 'DELETE_SCHEDULE', data: { id: parseInt(req.params.id) } }); } catch(e) {}
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
