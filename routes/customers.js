const express = require('express');
const router = express.Router();
const db = require('../db/database');

router.get('/', (req, res) => {
  const { search } = req.query;
  let sql = 'SELECT * FROM customers';
  const params = [];
  if (search) { sql += ' WHERE name LIKE ? OR phone LIKE ?'; params.push(`%${search}%`, `%${search}%`); }
  sql += ' ORDER BY name';
  res.json(db.prepare(sql).all(...params));
});

router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  res.json(row);
});

router.post('/', (req, res) => {
  const { name, phone, email } = req.body;
  if (!name) return res.status(400).json({ error: 'Name required' });
  const info = db.prepare('INSERT INTO customers (name, phone, email) VALUES (?, ?, ?)')
    .run(name, phone || '', email || '');
  res.json({ id: info.lastInsertRowid });
});

router.put('/:id', (req, res) => {
  const { name, phone, email } = req.body;
  db.prepare('UPDATE customers SET name = ?, phone = ?, email = ? WHERE id = ?')
    .run(name, phone || '', email || '', req.params.id);
  res.json({ message: 'Updated' });
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM customers WHERE id = ?').run(req.params.id);
  res.json({ message: 'Deleted' });
});

module.exports = router;
