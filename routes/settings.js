const express = require('express');
const router = express.Router();
const db = require('../db/database');

router.get('/', (req, res) => {
  const rows = db.prepare('SELECT * FROM settings').all();
  const obj = {};
  rows.forEach(r => obj[r.key] = r.value);
  res.json(obj);
});

router.put('/', (req, res) => {
  const update = db.prepare('UPDATE settings SET value = ? WHERE key = ?');
  const insert = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  const txn = db.transaction((settings) => {
    for (const [k, v] of Object.entries(settings)) {
      update.run(String(v), k);
      insert.run(k, String(v));
    }
  });
  txn(req.body);
  res.json({ message: 'Settings updated' });
});

module.exports = router;
