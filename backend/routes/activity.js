const express = require('express');
const router = express.Router();
const { run, get, all } = require('../database/db');
const { authenticate } = require('../middleware/auth');

async function logActivity(action, description, icon = 'info-circle', color = 'primary', adminName = '', adminId = null) {
  try {
    await run(
      'INSERT INTO activity_log (action, description, icon, color, admin_name, admin_id) VALUES (?, ?, ?, ?, ?, ?)',
      [action, description, icon, color, adminName, adminId]
    );

    // Auto-create notifications for important actions
    const notifyTypes = {
      'create_notice': { type: 'notice', icon: 'bullhorn' },
      'broadcast_voice': { type: 'voice', icon: 'mic' },
      'trigger_emergency': { type: 'emergency', icon: 'exclamation-triangle' },
      'dismiss_emergency': { type: 'info', icon: 'check-circle' },
      'add_display': { type: 'display', icon: 'tv' },
      'remove_display': { type: 'display', icon: 'tv' },
      'create_schedule': { type: 'schedule', icon: 'clock' },
      'branding_update': { type: 'branding', icon: 'paint-brush' },
      'login': { type: 'auth', icon: 'sign-in-alt' },
    };

    if (notifyTypes[action]) {
      await run(
        'INSERT INTO notifications (title, message, type, icon) VALUES (?, ?, ?, ?)',
        [description.length > 50 ? description.substring(0, 50) + '...' : description, description, notifyTypes[action].type, notifyTypes[action].icon]
      );
    }
  } catch (e) {
    console.error('Failed to log activity:', e.message);
  }
}

router.get('/', authenticate, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const offset = parseInt(req.query.offset) || 0;
    const rows = await all(
      'SELECT * FROM activity_log ORDER BY created_at DESC LIMIT ? OFFSET ?',
      [limit, offset]
    );
    res.json({ activities: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = { router, logActivity };
