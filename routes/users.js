const express = require('express');
const router = express.Router();
const db = require('../db/database');

router.get('/', (req, res) => {
  const { role } = req.query;
  let sql = 'SELECT id, username, full_name, role, active, created_at FROM users';
  const params = [];
  if (role) { sql += ' WHERE role = ?'; params.push(role); }
  sql += ' ORDER BY full_name';
  res.json(db.prepare(sql).all(...params));
});

router.post('/login', (req, res) => {
  const { username, password } = req.body;
  const user = db.prepare('SELECT id, username, full_name, role FROM users WHERE username = ? AND password = ? AND active = 1')
    .get(username, password);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  res.json(user);
});

router.post('/', (req, res) => {
  const { username, password, full_name, role } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username and password required' });
  try {
    const info = db.prepare('INSERT INTO users (username, password, full_name, role) VALUES (?, ?, ?, ?)')
      .run(username, password, full_name || '', role || 'cashier');
    res.json({ id: info.lastInsertRowid });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.put('/:id', (req, res) => {
  const { username, password, full_name, role, active } = req.body;
  if (password) {
    db.prepare('UPDATE users SET username = ?, password = ?, full_name = ?, role = ?, active = ? WHERE id = ?')
      .run(username, password, full_name, role, active, req.params.id);
  } else {
    db.prepare('UPDATE users SET username = ?, full_name = ?, role = ?, active = ? WHERE id = ?')
      .run(username, full_name, role, active, req.params.id);
  }
  res.json({ message: 'Updated' });
});

router.delete('/:id', (req, res) => {
  db.prepare('UPDATE users SET active = 0 WHERE id = ?').run(req.params.id);
  res.json({ message: 'Deactivated' });
});

module.exports = router;
