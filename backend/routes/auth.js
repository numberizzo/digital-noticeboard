const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { run, get } = require('../database/db');
const { authenticate, JWT_SECRET } = require('../middleware/auth');
const { logActivity } = require('./activity');

router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Username and password required' });

    const user = await get('SELECT * FROM users WHERE username = ? AND is_active = 1', [username]);
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

    await run('UPDATE users SET last_login = datetime("now") WHERE id = ?', [user.id]);

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role, full_name: user.full_name },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    logActivity('login', `${user.full_name || user.username} logged in`, 'sign-in-alt', 'success', user.full_name || user.username, user.id);

    res.json({
      token,
      user: { id: user.id, username: user.username, role: user.role, full_name: user.full_name, avatar: user.avatar, email: user.email }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/profile', authenticate, async (req, res) => {
  try {
    const user = await get('SELECT id, username, full_name, email, avatar, role, is_active, created_at, last_login FROM users WHERE id = ?', [req.admin.id]);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/profile', authenticate, async (req, res) => {
  try {
    const { full_name, email } = req.body;
    await run('UPDATE users SET full_name = ?, email = ? WHERE id = ?', [full_name || '', email || '', req.admin.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/password', authenticate, async (req, res) => {
  try {
    const { current_password, new_password } = req.body;
    const user = await get('SELECT password FROM users WHERE id = ?', [req.admin.id]);
    const valid = await bcrypt.compare(current_password, user.password);
    if (!valid) return res.status(401).json({ error: 'Current password is incorrect' });
    const hash = await bcrypt.hash(new_password, 10);
    await run('UPDATE users SET password = ? WHERE id = ?', [hash, req.admin.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
